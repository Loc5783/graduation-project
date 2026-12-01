import mongoose from 'mongoose';
import RegisteredDevice from '../models/RegisteredDevice.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import MaintenanceRecord, { OPEN_MAINTENANCE_STATUSES } from '../models/MaintenanceRecord.js';
import { verifyPairingSecret } from './pairingSecret.js';
import { hasDeviceControl, hasDeviceView, getDeviceAccess } from './deviceAccess.js';
import { recordActivity, publicActivity } from './activityLog.js';
import { DEVICE_DATA_FIELDS } from '../constants/deviceDataCatalog.js';
import { recordDeniedDeviceRead } from './deviceDataAudit.js';
import { getDevicePrivacySummary } from './devicePrivacySummary.js';

const cleanEmail = (value) => (typeof value === 'string' && value.length <= 255 ? value.trim().toLowerCase() : null);

/**
 * Hủy mọi phiếu bảo trì còn mở khi thiết bị đổi chủ hoặc bị gỡ, để thợ của chủ cũ
 * không thể tiếp tục được cấp quyền đọc dữ liệu. (Lớp bảo vệ chính vẫn là kiểm tra epoch trong deviceAccess.)
 */
async function cancelOpenMaintenance(deviceId) {
  await MaintenanceRecord.updateMany(
    { deviceId, status: { $in: OPEN_MAINTENANCE_STATUSES } },
    { $set: { status: 'CANCELLED' } }
  );
}

export function publicDevice(doc, userId) {
  return {
    id: doc.deviceId,
    code: doc.code,
    access: hasDeviceControl(doc, userId) ? 'owner' : 'viewer',
    customName: doc.customName || null,
    claimedAt: doc.claimedAt || null,
    ownershipEpoch: doc.ownershipEpoch || 0,
    collectionEnabled: doc.collectionEnabled !== false,
    collectedFields: DEVICE_DATA_FIELDS[doc.deviceId] || []
  };
}

export async function listUserDevices(userId) {
  const docs = await RegisteredDevice.find({ $or: [{ ownerUserId: userId }, { viewerUserIds: userId }] }).lean();
  return docs.map((doc) => publicDevice(doc, userId));
}

export async function claimDeviceForUser(userId, body) {
  const { code, pairingSecret } = body || {};
  if (Object.keys(body || {}).length !== 2 || typeof code !== 'string' || !/^[A-Z0-9]{6,32}$/i.test(code) ||
      typeof pairingSecret !== 'string' || pairingSecret.length < 12 || pairingSecret.length > 128) {
    return { ok: false, statusCode: 400, code: 'INVALID_CLAIM' };
  }

  const doc = await RegisteredDevice.findOne({ code: code.toUpperCase() });
  if (!doc || !await verifyPairingSecret(pairingSecret, doc.claimSecretHash)) {
    return { ok: false, statusCode: 400, code: 'CLAIM_FAILED', message: 'Mã thiết bị hoặc mã ghép nối không đúng.' };
  }

  if (doc.ownerUserId && String(doc.ownerUserId) === String(userId)) {
    return { ok: true, statusCode: 200, data: publicDevice(doc, userId) };
  }

  const nextEpoch = (doc.ownershipEpoch || 0) + 1;
  const claimed = await RegisteredDevice.findOneAndUpdate(
    { _id: doc._id, ownerUserId: null },
    {
      $set: {
        ownerUserId: userId,
        claimedAt: new Date(),
        ownershipEpoch: nextEpoch,
        viewerUserIds: [],
        customName: null,
        collectionEnabled: true
      },
      $inc: { incidentResolutionVersion: 1 }
    },
    { returnDocument: 'after' }
  );

  if (!claimed) {
    return { ok: false, statusCode: 409, code: 'ALREADY_CLAIMED', message: 'Thiết bị đã có chủ sở hữu.' };
  }

  await cancelOpenMaintenance(claimed.deviceId);
  return { ok: true, statusCode: 200, data: publicDevice(claimed, userId) };
}

export async function getDeviceDetailsForUser(userId, deviceId) {
  const doc = await RegisteredDevice.findOne({ deviceId });
  if (!hasDeviceView(doc, userId)) {
    await recordDeniedDeviceRead({ device: doc, actorId: userId, source: 'device-page' });
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }

  if (!hasDeviceControl(doc, userId)) {
    await recordActivity({
      action: 'SHARED_DEVICE_VIEW',
      actorId: userId,
      ownerId: doc.ownerUserId,
      deviceId: doc.deviceId,
      ownershipEpoch: doc.ownershipEpoch,
      viewBucket: `${doc.deviceId}:${doc.ownershipEpoch}:${userId}:${Math.floor(Date.now() / 60000)}`
    });
  }

  return { ok: true, statusCode: 200, data: publicDevice(doc, userId) };
}

export async function getDevicePrivacySummaryForUser(userId, deviceId) {
  const access = await getDeviceAccess(userId, deviceId, 'privacySummary');
  if (!access.device || !access.canView) {
    await recordDeniedDeviceRead({ device: access.device, actorId: userId, source: 'privacy-summary' });
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }
  const summary = await getDevicePrivacySummary(access.device, userId);
  return { ok: true, statusCode: 200, data: summary };
}

export async function getDeviceActivityForOwner(userId, deviceId) {
  const doc = await RegisteredDevice.findOne({ deviceId });
  if (!hasDeviceControl(doc, userId)) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }
  const rows = await ActivityLog.find({
    ownerId: userId,
    deviceId: doc.deviceId,
    ownershipEpoch: doc.ownershipEpoch
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .populate('actorId', 'name email')
    .populate('subjectId', 'name email')
    .lean();

  return { ok: true, statusCode: 200, data: { items: rows.map(publicActivity) } };
}

export async function updateDeviceCollectionSetting(userId, deviceId, body) {
  if (!body || Object.keys(body).length !== 1 || typeof body.enabled !== 'boolean') {
    return { ok: false, statusCode: 400, code: 'INVALID_COLLECTION_SETTING' };
  }

  const doc = await RegisteredDevice.findOneAndUpdate(
    { deviceId, ownerUserId: userId },
    { $set: { collectionEnabled: body.enabled } },
    { returnDocument: 'after' }
  );
  if (!doc) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN' };
  }

  await recordActivity({
    action: 'DEVICE_COLLECTION_CHANGED',
    actorId: userId,
    ownerId: userId,
    deviceId: doc.deviceId,
    ownershipEpoch: doc.ownershipEpoch,
    detail: body.enabled ? 'enabled' : 'disabled'
  });

  return { ok: true, statusCode: 200, data: publicDevice(doc, userId) };
}

export async function listDeviceSharesForOwner(userId, deviceId) {
  const doc = await RegisteredDevice.findOne({ deviceId });
  if (!hasDeviceControl(doc, userId)) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }
  const users = await User.find({ _id: { $in: doc.viewerUserIds } }).select('name email').lean();
  return {
    ok: true,
    statusCode: 200,
    data: { users: users.map((u) => ({ id: String(u._id), name: u.name, email: u.email })) }
  };
}

export async function shareDeviceWithUser(userId, deviceId, body) {
  const email = cleanEmail(body?.email);
  if (Object.keys(body || {}).length !== 1 || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, statusCode: 400, code: 'INVALID_EMAIL' };
  }

  const recipient = await User.findOne({ email }).select('_id name email');
  if (!recipient) {
    return { ok: false, statusCode: 404, code: 'USER_NOT_FOUND' };
  }
  if (String(recipient._id) === String(userId)) {
    return { ok: false, statusCode: 400, code: 'CANNOT_SHARE_SELF' };
  }

  const doc = await RegisteredDevice.findOneAndUpdate(
    { deviceId, ownerUserId: userId },
    { $addToSet: { viewerUserIds: recipient._id } },
    { returnDocument: 'after' }
  );
  if (!doc) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }

  await recordActivity({
    action: 'DEVICE_SHARED',
    actorId: userId,
    ownerId: userId,
    subjectId: recipient._id,
    deviceId: doc.deviceId,
    ownershipEpoch: doc.ownershipEpoch
  });

  return {
    ok: true,
    statusCode: 200,
    data: { user: { id: String(recipient._id), name: recipient.name, email: recipient.email } }
  };
}

export async function revokeDeviceShareForUser(userId, deviceId, targetUserId) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    return { ok: false, statusCode: 400, code: 'INVALID_USER_ID' };
  }

  const doc = await RegisteredDevice.findOneAndUpdate(
    { deviceId, ownerUserId: userId },
    { $pull: { viewerUserIds: new mongoose.Types.ObjectId(targetUserId) } },
    { returnDocument: 'after' }
  );
  if (!doc) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND' };
  }

  await recordActivity({
    action: 'DEVICE_SHARE_REVOKED',
    actorId: userId,
    ownerId: userId,
    subjectId: targetUserId,
    deviceId: doc.deviceId,
    ownershipEpoch: doc.ownershipEpoch
  });

  return { ok: true, statusCode: 200, data: { removed: true } };
}

export async function renameDeviceForOwner(userId, deviceId, body) {
  const doc = await RegisteredDevice.findOne({ deviceId });
  if (!doc) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND', message: 'Thiết bị không tồn tại.' };
  }
  if (!hasDeviceControl(doc, userId)) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Chỉ chủ sở hữu mới có quyền đổi tên thiết bị.' };
  }

  const { customName } = body || {};
  if (customName !== null && customName !== undefined && typeof customName !== 'string') {
    return { ok: false, statusCode: 400, code: 'INVALID_NAME', message: 'Tên gợi nhớ không hợp lệ.' };
  }

  const trimmedName = typeof customName === 'string' ? customName.trim() : null;
  if (trimmedName && trimmedName.length > 50) {
    return { ok: false, statusCode: 400, code: 'NAME_TOO_LONG', message: 'Tên gợi nhớ tối đa 50 ký tự.' };
  }

  doc.customName = trimmedName || null;
  await doc.save();
  return { ok: true, statusCode: 200, data: publicDevice(doc, userId) };
}

export async function unclaimDeviceForOwner(userId, deviceId) {
  const doc = await RegisteredDevice.findOne({ deviceId });
  if (!doc) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND', message: 'Thiết bị không tồn tại.' };
  }
  if (!hasDeviceControl(doc, userId)) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Chỉ chủ sở hữu mới có quyền gỡ thiết bị khỏi tài khoản.' };
  }

  const unclaimed = await RegisteredDevice.findOneAndUpdate(
    { deviceId, ownerUserId: userId },
    {
      $set: {
        ownerUserId: null,
        claimedAt: null,
        viewerUserIds: [],
        customName: null
      },
      $inc: { incidentResolutionVersion: 1 }
    },
    { returnDocument: 'after' }
  );

  if (!unclaimed) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND', message: 'Thiết bị không còn thuộc quyền sở hữu của bạn.' };
  }

  await cancelOpenMaintenance(deviceId);
  return { ok: true, statusCode: 200, data: { unclaimed: true, deviceId } };
}
