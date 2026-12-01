import mongoose from 'mongoose';
import Incident from '../models/Incident.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import User from '../models/User.js';
import { sendPushToUsers } from './pushNotificationService.js';
import { sendEmail, isEmailConfigured } from './emailService.js';
import { normalizeNotifications } from '../constants/notificationDefaults.js';
import { normalizeAppearance } from '../constants/settingsDefaults.js';
import { isInQuietHours, isSeverityAllowed } from './notificationService.js';
import { buildEmergencyIncidentEmail } from './incidentEmailTemplates.js';

/**
 * Cấu hình thời gian Cooldown chống spam cảnh báo liên tục (giây)
 */
const INCIDENT_COOLDOWNS = Object.freeze({
  critical: 60 * 1000,   // 1 phút đối với sự cố nguy hiểm
  urgent: 90 * 1000,     // 1.5 phút
  warning: 300 * 1000,   // 5 phút
  info: 600 * 1000       // 10 phút
});

/**
 * Lọc danh sách người dùng đủ điều kiện nhận thông báo Push và Email theo quyền sở hữu,
 * danh sách chia sẻ hiện tại, loại cảnh báo, mức nghiêm trọng tối thiểu và giờ yên lặng (DND).
 */
export async function filterEligibleNotificationRecipients({
  registeredDevice,
  type,
  severity,
  now = new Date()
}) {
  if (!registeredDevice) return { pushUserIds: [], emailUsers: [] };

  const ownerId = registeredDevice.ownerUserId || registeredDevice.owner;
  const viewerIds = (registeredDevice.viewerUserIds || []).map(v => v?._id || v?.userId || v).filter(Boolean);

  const candidateIds = [ownerId, ...viewerIds].filter(Boolean);
  if (candidateIds.length === 0) return { pushUserIds: [], emailUsers: [] };

  const users = await User.find({ _id: { $in: candidateIds } }).select('_id email settings role');

  let typeCategory = 'unusualAccess';
  if (type === 'DEVICE_OFFLINE' || type === 'DEVICE_ONLINE') {
    typeCategory = 'deviceDisconnected';
  } else if (type === 'PERMISSION_REVOKED') {
    typeCategory = 'permissionChanges';
  }

  const pushUserIds = [];
  const emailUsers = [];

  for (const user of users) {
    const isOwner = ownerId && ownerId.toString() === user._id.toString();
    const isViewer = viewerIds.some(v => v.toString() === user._id.toString());
    if (!isOwner && !isViewer) continue; // Quyền đã bị thu hồi hoặc không hợp lệ

    const notifSettings = normalizeNotifications(user.settings?.notifications);
    const appearance = normalizeAppearance(user.settings?.appearance);

    // 1. Kiểm tra loại thông báo có được người dùng bật không
    if (notifSettings.types && notifSettings.types[typeCategory] === false) {
      continue;
    }

    // 2. Kiểm tra ngưỡng mức độ nghiêm trọng tối thiểu (minSeverity)
    if (!isSeverityAllowed(severity, notifSettings.minSeverity)) {
      continue;
    }

    // 3. Kiểm tra giờ yên lặng (DND)
    const inQuiet = isInQuietHours(now, notifSettings.quietHours, appearance.timeZone);
    const isCriticalOrUrgent = severity === 'critical' || severity === 'urgent';
    if (inQuiet) {
      const allowBypass = notifSettings.quietHours?.allowUrgentBypass !== false;
      if (!isCriticalOrUrgent || !allowBypass) {
        continue; // Bị chặn bởi giờ yên lặng
      }
    }

    // 4. Kênh Push
    if (notifSettings.channels?.push !== false) {
      pushUserIds.push(user._id);
    }

    // 5. Kênh Email: Owner và Viewer (nếu có email hợp lệ và bật kênh)
    if (notifSettings.channels?.email === true && user.email) {
      emailUsers.push(user);
    }
  }

  return { pushUserIds, emailUsers };
}

/**
 * Khởi tạo hoặc cập nhật sự cố cảnh báo trong hệ thống
 */
export async function raiseIncident({
  deviceId,
  type,
  severity = 'warning',
  title,
  message,
  messageCode,
  metadata = {},
  now = new Date(),
  fetchImpl,
  pushAdapter = { sendPushToUsers },
  emailAdapter = { sendEmail, isConfigured: isEmailConfigured }
}) {
  if (!deviceId || !type || !title || !message) {
    throw new Error('MISSING_INCIDENT_PARAMS');
  }

  // 1. Tự đọc RegisteredDevice trước khi tìm/tạo Incident để xác định đúng ownershipEpoch hiện tại
  const registeredDevice = await RegisteredDevice.findOne({ deviceId });
  const currentEpoch = (registeredDevice && typeof registeredDevice.ownershipEpoch === 'number')
    ? registeredDevice.ownershipEpoch
    : 0;

  // 2. Tìm sự cố đang MỞ (OPEN) của thiết bị này trong ĐÚNG ownershipEpoch hiện tại
  // Không tái sử dụng hoặc cập nhật sự cố OPEN của đời chủ cũ
  let incident = await Incident.findOne({ deviceId, type, state: 'OPEN', ownershipEpoch: currentEpoch });
  const cooldownPeriod = INCIDENT_COOLDOWNS[severity] || INCIDENT_COOLDOWNS.warning;

  if (incident) {
    const elapsed = now.getTime() - (incident.lastPushSentAt ? incident.lastPushSentAt.getTime() : 0);
    incident.updatedAt = now;
    incident.metadata = { ...incident.metadata, ...metadata, ownershipEpoch: currentEpoch };
    incident.ownershipEpoch = currentEpoch;

    // Nếu vẫn trong khoảng thời gian cooldown, không spam push
    if (incident.lastPushSentAt && elapsed < cooldownPeriod) {
      await incident.save();
      return { incident, pushSent: false, pushQueued: false, reason: 'COOLDOWN_ACTIVE' };
    }
  } else {
    // Tạo mã sự cố chuẩn hóa
    const cleanId = `INC-${Date.now().toString(36).toUpperCase()}-${deviceId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase()}-${type.slice(0, 4).toUpperCase()}`;
    incident = new Incident({
      incidentId: cleanId,
      deviceId,
      type,
      severity,
      state: 'OPEN',
      openedAt: now,
      updatedAt: now,
      messageCode: messageCode || `INCIDENT_${type}`,
      title,
      message,
      metadata: { ...metadata, ownershipEpoch: currentEpoch },
      ownershipEpoch: currentEpoch
    });
  }

  // 3. Lọc danh sách người nhận theo quyền thực tế, preferences và DND
  const { pushUserIds, emailUsers } = await filterEligibleNotificationRecipients({
    registeredDevice,
    type,
    severity,
    now
  });

  // 3. Phân kênh thông báo Push trên Android
  let channelId = 'general';
  if (type === 'GAS_LEAK' || type === 'GAS_DANGER' || type === 'BURGLARY' || severity === 'critical' || severity === 'urgent') {
    channelId = 'critical-alerts';
  } else if (type === 'DEVICE_OFFLINE' || type === 'DEVICE_ONLINE') {
    channelId = 'device-status';
  }

  // 4. Xếp hàng thông báo Push (Bất đồng bộ - Không nghẽn luồng chính)
  let pushResult = { accepted: false, queuedCount: 0, pushQueued: false };
  if (pushUserIds.length > 0) {
    try {
      pushResult = await pushAdapter.sendPushToUsers({
        userIds: pushUserIds,
        incidentId: incident.incidentId,
        title,
        body: message,
        data: {
          incidentId: incident.incidentId,
          deviceId: incident.deviceId,
          type: incident.type,
          severity: incident.severity,
          screen: 'Alerts'
        },
        channelId,
        priority: (severity === 'critical' || severity === 'urgent') ? 'high' : 'default'
      });

      incident.lastPushSentAt = now;
      incident.pushCount = (incident.pushCount || 0) + pushResult.queuedCount;
    } catch (pushErr) {
      console.warn('[Incident Push] Lỗi xếp hàng push:', pushErr?.message);
    }
  }

  // 5. Gửi email cảnh báo khẩn cấp tới các người dùng đủ điều kiện (tôn trọng ownerUserId và viewer bật email)
  const isEmergency = severity === 'critical' || severity === 'urgent';
  const emailElapsed = incident.lastEmailSentAt ? now.getTime() - incident.lastEmailSentAt.getTime() : Infinity;
  const canSendEmail = typeof emailAdapter.isConfigured === 'function' ? emailAdapter.isConfigured() : isEmailConfigured();
  if (isEmergency && emailUsers.length > 0 && canSendEmail && emailElapsed >= cooldownPeriod) {
    const emailTemplate = buildEmergencyIncidentEmail({
      title,
      message,
      deviceId,
      incidentId: incident.incidentId,
      now
    });
    for (const recipient of emailUsers) {
      try {
        const mailRes = await emailAdapter.sendEmail({
          to: recipient.email,
          ...emailTemplate
        });
        incident.lastEmailSentAt = now;
        if (mailRes?.messageId) {
          incident.emailMessageId = mailRes.messageId;
        }
      } catch (emailErr) {
        console.warn('[Incident Email] Lỗi gửi email cảnh báo:', emailErr?.message);
      }
    }
  }

  await incident.save();
  return {
    incident,
    pushQueued: pushResult.pushQueued,
    pushSent: pushResult.pushQueued, // Backwards compatibility for existing tests
    queuedCount: pushResult.queuedCount,
    pushResult
  };
}

/**
 * Đánh dấu sự cố đã được khắc phục/trở lại bình thường (Fail-Closed & Atomic Update chống TOCTOU)
 */
export async function resolveIncident({
  incidentId,
  deviceId,
  type,
  actorUserId,
  expectedOwnershipEpoch,
  resolveTitle = 'Sự cố đã được giải quyết',
  resolveMessage = 'Hệ thống đã ghi nhận thiết bị trở lại trạng thái an toàn bình thường.',
  now = new Date(),
  fetchImpl,
  pushAdapter = { sendPushToUsers }
}) {
  let updatedIncident = null;
  let targetDeviceId = deviceId;
  let registeredDevice = null;

  // A. Trường hợp 1: Resolve theo incidentId cụ thể (thao tác người dùng hoặc API)
  if (incidentId) {
    const incident = await Incident.findOne({ incidentId });
    if (!incident) {
      return { resolved: false, code: 'INCIDENT_NOT_FOUND', reason: 'Không tìm thấy sự cố này.' };
    }

    // 1. Idempotency: nếu đã RESOLVED trước đó, không resolve lại
    if (incident.state === 'RESOLVED') {
      return { resolved: false, code: 'ALREADY_RESOLVED', incident, reason: 'Sự cố này đã được giải quyết trước đó.' };
    }

    if (incident.state !== 'OPEN') {
      return { resolved: false, code: 'NOT_OPEN', incident, reason: 'Sự cố không ở trạng thái mở.' };
    }

    targetDeviceId = incident.deviceId;

    // 2. Yêu cầu incident.ownershipEpoch hợp lệ (fail-closed, không bỏ qua kiểm tra kể cả legacy incident)
    const incidentEpoch = incident.ownershipEpoch;
    if (incidentEpoch === undefined || incidentEpoch === null || typeof incidentEpoch !== 'number' || Number.isNaN(incidentEpoch)) {
      return {
        resolved: false,
        code: 'FORBIDDEN_INVALID_EPOCH',
        reason: 'Sự cố thiếu thông tin epoch hợp lệ (fail-closed).'
      };
    }

    // 3. Đọc RegisteredDevice hiện tại
    registeredDevice = await RegisteredDevice.findOne({ deviceId: targetDeviceId });
    if (!registeredDevice) {
      return { resolved: false, code: 'DEVICE_NOT_FOUND', reason: 'Không tìm thấy thiết bị liên kết với sự cố.' };
    }

    const currentDeviceEpoch = typeof registeredDevice.ownershipEpoch === 'number' ? registeredDevice.ownershipEpoch : 0;

    // 4. Yêu cầu incident.ownershipEpoch === device.ownershipEpoch
    if (Number(incidentEpoch) !== Number(currentDeviceEpoch)) {
      return {
        resolved: false,
        code: 'FORBIDDEN_OWNERSHIP_EXPIRED',
        reason: 'Quyền sở hữu thiết bị đã thay đổi kể từ khi sự cố phát sinh (epoch mismatch).'
      };
    }

    // 5. Nếu caller truyền expectedOwnershipEpoch, kiểm tra xem có khớp currentDeviceEpoch không
    if (expectedOwnershipEpoch !== undefined && expectedOwnershipEpoch !== null) {
      if (Number(expectedOwnershipEpoch) !== Number(currentDeviceEpoch)) {
        return {
          resolved: false,
          code: 'FORBIDDEN_OWNERSHIP_EXPIRED',
          reason: 'Quyền sở hữu thiết bị đã thay đổi so với thời điểm gửi yêu cầu.'
        };
      }
    }

    // 6. Nếu thao tác do người dùng thực hiện (actorUserId), yêu cầu actorUserId === ownerUserId hiện tại
    if (actorUserId) {
      const currentOwnerId = registeredDevice.ownerUserId ? String(registeredDevice.ownerUserId) : null;
      if (!currentOwnerId || currentOwnerId !== String(actorUserId)) {
        return {
          resolved: false,
          code: 'FORBIDDEN_OWNER_REQUIRED',
          reason: 'Chỉ chủ sở hữu hiện tại của thiết bị mới có quyền đánh dấu xử lý sự cố.'
        };
      }
    }

    // 7. Mở MongoDB session/transaction để thực hiện tuyến tính hóa nguyên tử trên cả 2 collections
    const maxTxAttempts = 5;
    let txSuccess = false;

    for (let attempt = 1; attempt <= maxTxAttempts && !txSuccess; attempt++) {
      let session = null;
      let useTransaction = false;
      try {
        session = await mongoose.startSession();
        session.startTransaction();
        useTransaction = true;
      } catch (_) {
        if (session) {
          try { await session.endSession(); } catch (_) {}
          session = null;
        }
      }

      try {
        // 8. Điểm tuyến tính hóa trên RegisteredDevice:
        // Conditional update RegisteredDevice với deviceId, ownershipEpoch, ownerUserId, đồng thời tăng incidentResolutionVersion
        const deviceFilter = {
          deviceId: targetDeviceId,
          ownershipEpoch: currentDeviceEpoch,
          ...(actorUserId ? { ownerUserId: actorUserId } : {})
        };

        const lockedDevice = await RegisteredDevice.findOneAndUpdate(
          deviceFilter,
          { $inc: { incidentResolutionVersion: 1 } },
          { returnDocument: 'after', ...(useTransaction ? { session } : {}) }
        );

        if (!lockedDevice) {
          if (useTransaction) {
            await session.abortTransaction();
            await session.endSession();
          }
          return {
            resolved: false,
            code: 'FORBIDDEN_OWNERSHIP_EXPIRED',
            reason: 'Quyền sở hữu thiết bị hoặc epoch đã thay đổi ngay trước khi cập nhật (linearization check failed).'
          };
        }

        // 9. Cập nhật trạng thái sự cố OPEN trong cùng transaction/session
        updatedIncident = await Incident.findOneAndUpdate(
          {
            incidentId: incident.incidentId,
            state: 'OPEN',
            ownershipEpoch: currentDeviceEpoch
          },
          {
            $set: {
              state: 'RESOLVED',
              resolvedAt: now,
              updatedAt: now
            }
          },
          { returnDocument: 'after', ...(useTransaction ? { session } : {}) }
        );

        if (!updatedIncident) {
          if (useTransaction) {
            await session.abortTransaction();
            await session.endSession();
          }
          const existing = await Incident.findOne({ incidentId: incident.incidentId });
          if (existing?.state === 'RESOLVED') {
            return {
              resolved: false,
              code: 'ALREADY_RESOLVED',
              incident: existing,
              reason: 'Sự cố này đã được giải quyết trước đó.'
            };
          }
          return {
            resolved: false,
            code: 'RESOLVE_CONFLICT',
            reason: 'Không thể cập nhật trạng thái sự cố (xung đột điều kiện nguyên tử).'
          };
        }

        if (useTransaction) {
          await session.commitTransaction();
          await session.endSession();
        }
        txSuccess = true;
      } catch (err) {
        if (useTransaction && session) {
          try { await session.abortTransaction(); } catch (_) {}
          try { await session.endSession(); } catch (_) {}
        }
        const isTransient = err?.hasErrorLabel?.('TransientTransactionError') ||
                            err?.code === 112 ||
                            err?.message?.includes('Write conflict');
        if (isTransient && attempt < maxTxAttempts) {
          // Re-check if another concurrent transaction resolved the incident
          const existing = await Incident.findOne({ incidentId: incident.incidentId });
          if (existing?.state === 'RESOLVED') {
            return {
              resolved: false,
              code: 'ALREADY_RESOLVED',
              incident: existing,
              reason: 'Sự cố này đã được giải quyết trước đó.'
            };
          }
          await new Promise(r => setTimeout(r, attempt * 15));
          continue;
        }
        throw err;
      }
    }
  }
  // B. Trường hợp 2: Luồng tự động resolve theo deviceId + type (cảm biến trở lại bình thường, online lại)
  else if (deviceId && type) {
    registeredDevice = await RegisteredDevice.findOne({ deviceId });
    if (!registeredDevice) {
      return { resolved: false, code: 'DEVICE_NOT_FOUND', reason: 'Không tìm thấy thiết bị.' };
    }

    const currentEpoch = typeof registeredDevice.ownershipEpoch === 'number' ? registeredDevice.ownershipEpoch : 0;

    const maxTxAttempts = 5;
    let txSuccess = false;

    for (let attempt = 1; attempt <= maxTxAttempts && !txSuccess; attempt++) {
      let session = null;
      let useTransaction = false;
      try {
        session = await mongoose.startSession();
        session.startTransaction();
        useTransaction = true;
      } catch (_) {
        if (session) {
          try { await session.endSession(); } catch (_) {}
          session = null;
        }
      }

      try {
        const lockedDevice = await RegisteredDevice.findOneAndUpdate(
          { deviceId, ownershipEpoch: currentEpoch },
          { $inc: { incidentResolutionVersion: 1 } },
          { returnDocument: 'after', ...(useTransaction ? { session } : {}) }
        );

        if (!lockedDevice) {
          if (useTransaction) {
            await session.abortTransaction();
            await session.endSession();
          }
          return {
            resolved: false,
            code: 'FORBIDDEN_OWNERSHIP_EXPIRED',
            reason: 'Quyền sở hữu thiết bị hoặc epoch đã thay đổi.'
          };
        }

        // Giới hạn cập nhật nguyên tử sự cố OPEN thuộc đúng epoch hiện tại
        updatedIncident = await Incident.findOneAndUpdate(
          {
            deviceId,
            type,
            state: 'OPEN',
            ownershipEpoch: currentEpoch
          },
          {
            $set: {
              state: 'RESOLVED',
              resolvedAt: now,
              updatedAt: now
            }
          },
          { returnDocument: 'after', ...(useTransaction ? { session } : {}) }
        );

        if (!updatedIncident) {
          if (useTransaction) {
            await session.abortTransaction();
            await session.endSession();
          }
          return { resolved: false, code: 'NO_OPEN_INCIDENT', reason: 'Không có sự cố mở phù hợp với epoch hiện tại.' };
        }

        if (useTransaction) {
          await session.commitTransaction();
          await session.endSession();
        }
        txSuccess = true;
      } catch (err) {
        if (useTransaction && session) {
          try { await session.abortTransaction(); } catch (_) {}
          try { await session.endSession(); } catch (_) {}
        }
        const isTransient = err?.hasErrorLabel?.('TransientTransactionError') ||
                            err?.code === 112 ||
                            err?.message?.includes('Write conflict');
        if (isTransient && attempt < maxTxAttempts) {
          const existing = await Incident.findOne({ deviceId, type, state: 'OPEN', ownershipEpoch: currentEpoch });
          if (!existing) {
            return { resolved: false, code: 'NO_OPEN_INCIDENT', reason: 'Không có sự cố mở phù hợp với epoch hiện tại.' };
          }
          await new Promise(r => setTimeout(r, attempt * 15));
          continue;
        }
        throw err;
      }
    }
  } else {
    return { resolved: false, code: 'INVALID_PARAMETERS', reason: 'Yêu cầu incidentId hoặc cặp (deviceId, type).' };
  }

  // C. Gửi thông báo đẩy khi sự cố đã khắc phục thành công (tôn trọng preferences và quyền truy cập hiện tại)
  const { pushUserIds } = await filterEligibleNotificationRecipients({
    registeredDevice,
    type: updatedIncident.type,
    severity: 'info',
    now
  });

  if (pushUserIds.length > 0) {
    try {
      await pushAdapter.sendPushToUsers({
        userIds: pushUserIds,
        title: `✅ [Bình thường] ${updatedIncident.title}`,
        body: resolveMessage,
        data: {
          incidentId: updatedIncident.incidentId,
          deviceId: updatedIncident.deviceId,
          type: updatedIncident.type,
          state: 'RESOLVED',
          screen: 'Alerts'
        },
        channelId: 'device-status',
        priority: 'default'
      });
    } catch (err) {
      console.warn('[Resolve Push] Lỗi gửi push resolved:', err?.message);
    }
  }

  return { resolved: true, incident: updatedIncident };
}

/**
 * Lấy danh sách sự cố có phân quyền chống IDOR (chỉ lấy sự cố của thiết bị user sở hữu hoặc được chia sẻ trong phiên sở hữu hiện tại)
 */
export async function getIncidentsForUser(userId) {
  if (!userId) return [];

  // Tìm danh sách thiết bị mà user có quyền truy cập
  const devices = await RegisteredDevice.find({
    $or: [
      { ownerUserId: userId },
      { viewerUserIds: userId },
      { owner: userId },
      { 'sharedWith.userId': userId }
    ]
  }).select('deviceId ownershipEpoch').lean();

  if (devices.length === 0) return [];

  // Cách ly dữ liệu theo ownershipEpoch hiện tại của thiết bị
  const queryConditions = devices.map(d => ({
    deviceId: d.deviceId,
    ownershipEpoch: typeof d.ownershipEpoch === 'number' ? d.ownershipEpoch : 0
  }));

  return Incident.find({ $or: queryConditions })
    .sort({ openedAt: -1 })
    .limit(50)
    .lean();
}
