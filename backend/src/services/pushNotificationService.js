import PushInstallation from '../models/PushInstallation.js';
import PushOutbox from '../models/PushOutbox.js';
import Incident from '../models/Incident.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import { sendExpoPushMessages, fetchExpoPushReceipts } from '../adapters/expoPushAdapter.js';

/**
 * Biểu thức chính quy kiểm tra định dạng Expo Push Token
 * Token phải có dạng ExponentPushToken[...] hoặc ExpoPushToken[...]
 */
export const EXPO_PUSH_TOKEN_REGEX = /^(?:ExponentPushToken|ExpoPushToken)\[[a-zA-Z0-9_\-]+\]$/;

/**
 * Che giấu token để ghi log an toàn (không lộ token trong production)
 */
export function maskPushToken(token) {
  if (!token || typeof token !== 'string') return '[empty-token]';
  if (token.length <= 12) return '***';
  return `${token.slice(0, 8)}...${token.slice(-6)}`;
}

export const EAS_PROJECT_ID_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Kiểm tra mã Expo / EAS Project ID có đúng định dạng UUID hay không
 */
export function isValidExpoProjectId(projectId) {
  if (!projectId || typeof projectId !== 'string') return false;
  return EAS_PROJECT_ID_UUID_REGEX.test(projectId.trim());
}

/**
 * Kiểm tra định dạng push token hợp lệ (chỉ chấp nhận Expo Push Token)
 */
export function isValidPushToken(token) {
  if (!token || typeof token !== 'string') return false;
  return EXPO_PUSH_TOKEN_REGEX.test(token.trim());
}

/**
 * Đăng ký hoặc cập nhật thiết bị nhận Push Notification
 *
 * Nguyên tắc:
 * 1. Chốt một loại token duy nhất: 'expo'.
 * 2. Upsert nguyên tử theo installationId.
 * 3. Nếu cùng điện thoại đăng nhập tài khoản khác, token được chuyển ngay cho user mới.
 */
export async function registerPushInstallation({
  userId,
  installationId,
  pushToken,
  tokenType = 'expo',
  platform = 'android',
  appVersion = '1.0.0',
  deviceName = 'Android Device'
}) {
  if (!userId || !installationId || !pushToken) {
    throw new Error('MISSING_REQUIRED_PUSH_FIELDS');
  }

  if (tokenType !== 'expo') {
    throw new Error('UNSUPPORTED_TOKEN_TYPE');
  }

  const cleanToken = pushToken.trim();
  if (!isValidPushToken(cleanToken)) {
    throw new Error('INVALID_PUSH_TOKEN_FORMAT');
  }

  const cleanInstallationId = String(installationId).trim().slice(0, 128);
  const cleanDeviceName = String(deviceName || 'Device').replace(/[<>]/g, '').trim().slice(0, 64);
  const cleanVersion = String(appVersion || '1.0.0').trim().slice(0, 32);

  // 1. Thu hồi token khỏi bất kỳ installation nào khác đang giữ token này
  await PushInstallation.updateMany(
    { pushToken: cleanToken, installationId: { $ne: cleanInstallationId }, enabled: true },
    { $set: { enabled: false, invalidatedAt: new Date() } }
  );

  // 2. Cập nhật hoặc tạo mới bản ghi của installation này (Atomic Upsert)
  const installation = await PushInstallation.findOneAndUpdate(
    { installationId: cleanInstallationId },
    {
      $set: {
        userId,
        pushToken: cleanToken,
        tokenType: 'expo',
        platform: ['android', 'ios', 'web'].includes(platform) ? platform : 'android',
        appVersion: cleanVersion,
        deviceName: cleanDeviceName,
        enabled: true,
        lastSeenAt: new Date(),
        invalidatedAt: null
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  return installation;
}

/**
 * Thu hồi hoặc vô hiệu hóa thiết bị khi người dùng đăng xuất
 */
export async function unregisterPushInstallation({ userId, installationId }) {
  if (!installationId) return null;
  const cleanInstallationId = String(installationId).trim();
  const filter = { installationId: cleanInstallationId };
  if (userId) filter.userId = userId;

  return PushInstallation.findOneAndUpdate(
    filter,
    {
      $set: {
        enabled: false,
        invalidatedAt: new Date()
      }
    },
    { returnDocument: 'after' }
  );
}

/**
 * Tạo công việc trong Push Outbox (non-blocking)
 */
export async function enqueuePushOutboxJobs({
  userIds = [],
  incidentId = null,
  title,
  body,
  data = {},
  channelId = 'general',
  priority = 'high',
  sound = 'default'
}) {
  if (!Array.isArray(userIds) || userIds.length === 0 || !title || !body) {
    return [];
  }

  const installations = await PushInstallation.find({
    userId: { $in: userIds },
    enabled: true
  }).lean();

  if (!installations || installations.length === 0) {
    return [];
  }

  // Chống token trùng lặp: một pushToken chỉ nhận duy nhất 1 job cho cùng một sự cố
  const seenTokens = new Set();
  const uniqueInstallations = [];
  for (const inst of installations) {
    if (inst.pushToken && !seenTokens.has(inst.pushToken)) {
      seenTokens.add(inst.pushToken);
      uniqueInstallations.push(inst);
    }
  }

  const jobsToInsert = uniqueInstallations.map((inst) => ({
    incidentId,
    userId: inst.userId,
    installationId: inst.installationId,
    pushToken: inst.pushToken,
    payload: {
      title,
      body,
      data: {
        ...data,
        timestamp: new Date().toISOString()
      },
      channelId,
      priority,
      sound
    },
    status: 'queued',
    attempts: 0,
    maxAttempts: 3,
    nextAttemptAt: new Date(),
    ticketStatus: 'pending',
    receiptStatus: 'pending',
    receiptAttempts: 0
  }));

  const inserted = await PushOutbox.insertMany(jobsToInsert);
  return inserted;
}

/**
 * Xử lý các công việc trong Push Outbox (gửi tới Expo Push Service)
 */
export async function processPushOutboxJobs({
  fetchImpl = globalThis.fetch,
  batchSize = 100,
  pushAdapter = null
} = {}) {
  const pendingJobs = await PushOutbox.find({
    status: { $in: ['queued', 'retrying', 'pending'] },
    nextAttemptAt: { $lte: new Date() },
    isPermanentError: false
  })
    .limit(batchSize)
    .sort({ createdAt: 1 });

  if (pendingJobs.length === 0) {
    return { processedCount: 0, sentCount: 0 };
  }

  const expoMessages = [];
  const validJobs = [];

  for (const job of pendingJobs) {
    if (!job.pushToken || !EXPO_PUSH_TOKEN_REGEX.test(job.pushToken)) {
      job.status = 'permanent_failed';
      job.isPermanentError = true;
      job.lastError = 'INVALID_TOKEN_FORMAT';
      await job.save();
      continue;
    }

    // Kiểm tra quyền truy cập trước khi dispatch: nếu quyền chia sẻ đã bị thu hồi, hủy job
    if (job.incidentId) {
      try {
        const incident = await Incident.findOne({ incidentId: job.incidentId }).select('deviceId').lean();
        if (incident?.deviceId) {
          const reg = await RegisteredDevice.findOne({ deviceId: incident.deviceId }).select('ownerUserId viewerUserIds').lean();
          if (reg) {
            const isOwner = reg.ownerUserId && reg.ownerUserId.toString() === job.userId.toString();
            const isViewer = Array.isArray(reg.viewerUserIds) && reg.viewerUserIds.some(v => v.toString() === job.userId.toString());
            if (!isOwner && !isViewer) {
              job.status = 'permanent_failed';
              job.isPermanentError = true;
              job.lastError = 'ACCESS_REVOKED_PRIOR_TO_DISPATCH';
              await job.save();
              continue;
            }
          }
        }
      } catch (checkErr) {
        // Bỏ qua lỗi truy vấn quyền để không nghẽn job
      }
    }

    expoMessages.push({
      to: job.pushToken,
      title: job.payload.title,
      body: job.payload.body,
      data: job.payload.data,
      sound: job.payload.sound || 'default',
      priority: job.payload.priority === 'high' ? 'high' : 'default',
      channelId: job.payload.channelId || 'general',
      _displayInForeground: true
    });
    validJobs.push(job);
  }

  if (expoMessages.length === 0) {
    return { processedCount: pendingJobs.length, sentCount: 0 };
  }

  let responseData = null;
  let fetchFailed = false;

  const adapterRes = pushAdapter?.sendMessages
    ? await pushAdapter.sendMessages(expoMessages, { fetchImpl })
    : await sendExpoPushMessages(expoMessages, { fetchImpl });

  if (adapterRes?.ok) {
    responseData = adapterRes.data;
  } else {
    fetchFailed = true;
  }

  let sentCount = 0;
  if (responseData && Array.isArray(responseData.data)) {
    const invalidTokens = [];

    for (let i = 0; i < validJobs.length; i++) {
      const job = validJobs[i];
      const ticket = responseData.data[i];
      job.attempts += 1;

      if (ticket && ticket.status === 'ok') {
        job.status = 'ticket_ok';
        job.ticketStatus = 'ok';
        job.ticketId = ticket.id;
        job.ticketSentAt = new Date();
        job.receiptAttempts = 0;
        job.nextReceiptCheckAt = new Date(Date.now() + 15000); // Đợi 15s trước khi hỏi receipt
        sentCount++;
      } else if (ticket && ticket.status === 'error') {
        const errorType = ticket.details?.error;
        job.lastError = ticket.message || errorType || 'TICKET_ERROR';
        job.ticketStatus = 'error';

        if (errorType === 'DeviceNotRegistered') {
          job.status = 'permanent_failed';
          job.isPermanentError = true;
          invalidTokens.push(job.pushToken);
        } else if (errorType === 'MessageTooBig') {
          job.status = 'permanent_failed';
          job.isPermanentError = true;
        } else if (errorType === 'InvalidCredentials' || errorType === 'MismatchSenderId') {
          job.status = 'permanent_failed';
          job.isPermanentError = true;
          job.lastError = 'CREDENTIALS_CONFIG_ERROR';
        } else if (errorType === 'MessageRateExceeded') {
          job.status = 'retrying';
          job.nextAttemptAt = new Date(Date.now() + 30000); // Backoff 30s
        } else {
          if (job.attempts >= job.maxAttempts) {
            job.status = 'permanent_failed';
          } else {
            job.status = 'retrying';
            job.nextAttemptAt = new Date(Date.now() + Math.pow(2, job.attempts) * 2000);
          }
        }
      }
      await job.save();
    }

    if (invalidTokens.length > 0) {
      await PushInstallation.updateMany(
        { pushToken: { $in: invalidTokens } },
        { $set: { enabled: false, invalidatedAt: new Date() } }
      );
    }
  } else if (fetchFailed) {
    // Lỗi mạng hoặc provider không phản hồi: backoff cho các job
    for (const job of validJobs) {
      job.attempts += 1;
      job.lastError = 'PROVIDER_UNREACHABLE';
      if (job.attempts >= job.maxAttempts) {
        job.status = 'permanent_failed';
      } else {
        job.status = 'retrying';
        job.nextAttemptAt = new Date(Date.now() + Math.pow(2, job.attempts) * 2000);
      }
      await job.save();
    }
  }

  return {
    processedCount: pendingJobs.length,
    sentCount,
    tickets: responseData?.data || [],
    providerReached: !fetchFailed,
    reason: fetchFailed ? 'PROVIDER_UNREACHABLE' : undefined
  };
}

/**
 * Truy vấn biên nhận giao nhận thông báo (Receipts) từ Expo
 */
export async function processPushReceipts({
  fetchImpl = globalThis.fetch,
  batchSize = 100,
  pushAdapter = null
} = {}) {
  const now = new Date();
  const jobsToVerify = await PushOutbox.find({
    status: { $in: ['ticket_ok', 'sent'] },
    ticketStatus: 'ok',
    ticketId: { $ne: null },
    receiptStatus: 'pending',
    $or: [
      { nextReceiptCheckAt: { $lte: now } },
      { nextReceiptCheckAt: null, ticketSentAt: { $lte: new Date(now.getTime() - 15000) } },
      { nextReceiptCheckAt: null, updatedAt: { $lte: new Date(now.getTime() - 15000) } }
    ]
  })
    .limit(batchSize)
    .sort({ nextReceiptCheckAt: 1, updatedAt: 1 });

  if (jobsToVerify.length === 0) {
    return { verifiedCount: 0 };
  }

  const ticketIds = jobsToVerify.map(j => j.ticketId);
  const receiptsData = pushAdapter?.fetchReceipts
    ? await pushAdapter.fetchReceipts(ticketIds, { fetchImpl })
    : await fetchExpoPushReceipts(ticketIds, { fetchImpl });

  if (receiptsData && typeof receiptsData === 'object') {
    const invalidTokens = [];

    for (const job of jobsToVerify) {
      const receipt = receiptsData[job.ticketId];
      if (!receipt) {
        // Biên nhận chưa sẵn sàng trên server Expo: tăng lần thử và hẹn lại
        job.receiptAttempts = (job.receiptAttempts || 0) + 1;
        if (job.receiptAttempts >= (job.maxReceiptAttempts || 5)) {
          job.receiptStatus = 'skipped';
          job.lastError = 'RECEIPT_NOT_FOUND_AFTER_MAX_ATTEMPTS';
        } else {
          job.nextReceiptCheckAt = new Date(Date.now() + 20000);
        }
        await job.save();
        continue;
      }

      if (receipt.status === 'ok') {
        job.status = 'delivered';
        job.receiptStatus = 'ok';
        job.deliveredAt = new Date();
        job.receiptDetails = receipt;
      } else if (receipt.status === 'error') {
        job.receiptStatus = 'error';
        job.receiptDetails = receipt.details || null;
        const errType = receipt.details?.error;
        job.lastError = receipt.message || errType || 'RECEIPT_ERROR';

        if (errType === 'DeviceNotRegistered') {
          job.status = 'permanent_failed';
          job.isPermanentError = true;
          invalidTokens.push(job.pushToken);
        } else if (errType === 'MessageTooBig' || errType === 'InvalidCredentials' || errType === 'MismatchSenderId') {
          job.status = 'permanent_failed';
          job.isPermanentError = true;
        } else if (errType === 'MessageRateExceeded') {
          job.receiptAttempts = (job.receiptAttempts || 0) + 1;
          job.nextReceiptCheckAt = new Date(Date.now() + 30000);
        } else {
          job.receiptAttempts = (job.receiptAttempts || 0) + 1;
          if (job.receiptAttempts >= (job.maxReceiptAttempts || 5)) {
            job.status = 'permanent_failed';
          } else {
            job.nextReceiptCheckAt = new Date(Date.now() + Math.pow(2, job.receiptAttempts) * 10000);
          }
        }
      }
      await job.save();
    }

    if (invalidTokens.length > 0) {
      await PushInstallation.updateMany(
        { pushToken: { $in: invalidTokens } },
        { $set: { enabled: false, invalidatedAt: new Date() } }
      );
    }
  }

  return { verifiedCount: jobsToVerify.length, receipts: receiptsData || {} };
}

/**
 * Xếp hàng gửi Push bất đồng bộ (Non-blocking).
 * Chỉ tạo job trong cơ sở dữ liệu và trả về ngay, không chờ HTTP Expo.
 */
export async function sendPushToUsers({
  userIds = [],
  incidentId = null,
  title,
  body,
  data = {},
  channelId = 'general',
  priority = 'high',
  sound = 'default'
}) {
  const jobs = await enqueuePushOutboxJobs({
    userIds,
    incidentId,
    title,
    body,
    data,
    channelId,
    priority,
    sound
  });

  return {
    accepted: true,
    queuedCount: jobs.length,
    pushQueued: jobs.length > 0,
    jobIds: jobs.map(j => j._id)
  };
}

let pushWorkerTimer = null;

/**
 * Bắt đầu worker nền xử lý Push Outbox và Receipts đúng chu kỳ
 */
export function startPushWorker({ intervalMs = 3000, fetchImpl = globalThis.fetch, pushAdapter = null } = {}) {
  if (pushWorkerTimer) {
    clearInterval(pushWorkerTimer);
    pushWorkerTimer = null;
  }

  let inFlight = false;
  pushWorkerTimer = setInterval(async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      await processPushOutboxJobs({ fetchImpl, pushAdapter });
      await processPushReceipts({ fetchImpl, pushAdapter });
    } catch {
      // safe catch
    } finally {
      inFlight = false;
    }
  }, intervalMs);

  if (pushWorkerTimer && pushWorkerTimer.unref) {
    pushWorkerTimer.unref();
  }

  return () => stopPushWorker();
}

/**
 * Dừng worker nền Push
 */
export function stopPushWorker() {
  if (pushWorkerTimer) {
    clearInterval(pushWorkerTimer);
    pushWorkerTimer = null;
  }
}
