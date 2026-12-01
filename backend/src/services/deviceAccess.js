import RegisteredDevice from '../models/RegisteredDevice.js';
import MaintenanceRecord from '../models/MaintenanceRecord.js';

export function hasDeviceView(device, userId) {
  const id = String(userId || '');
  return Boolean(device && (String(device.ownerUserId || '') === id ||
    device.viewerUserIds?.some((viewerId) => String(viewerId) === id)));
}

export function hasDeviceControl(device, userId) {
  return Boolean(device && device.ownerUserId && String(device.ownerUserId) === String(userId || ''));
}

/**
 * Kiểm tra quyền truy cập thiết bị với phạm vi dữ liệu (scope-based)
 * @param {string|ObjectId} userId
 * @param {string} deviceId
 * @param {string} [requiredScope=null] - Ví dụ: 'liveTelemetry', 'history', 'privacySummary'
 * @param {Date} [now=new Date()]
 */
export async function getDeviceAccess(userId, deviceId, requiredScope = null, now = new Date()) {
  const device = await RegisteredDevice.findOne({ deviceId });
  const isOwner = hasDeviceControl(device, userId);
  const isViewer = hasDeviceView(device, userId);

  if (isOwner) {
    return {
      device,
      canView: true,
      canControl: true,
      role: 'owner',
      allowedScopes: ['*']
    };
  }

  if (isViewer) {
    const viewerScopes = ['liveTelemetry', 'history', 'privacySummary'];
    const scopeAllowed = !requiredScope || viewerScopes.includes(requiredScope);
    return {
      device,
      canView: scopeAllowed,
      canControl: false,
      role: 'viewer',
      allowedScopes: viewerScopes
    };
  }

  // Kiểm tra quyền thợ bảo trì trong thời hạn
  if (userId) {
    const currentTime = now instanceof Date ? now : new Date(now);
    const activeMaintenance = await MaintenanceRecord.findOne({
      deviceId,
      technicianUserId: userId,
      status: 'IN_PROGRESS',
      scheduledStart: { $lte: currentTime },
      expiresAt: { $gt: currentTime }
    }).lean();

    if (activeMaintenance) {
      const allowedScopes = Array.isArray(activeMaintenance.allowedScopes) && activeMaintenance.allowedScopes.length > 0
        ? activeMaintenance.allowedScopes
        : ['liveTelemetry', 'history', 'privacySummary'];

      const scopeAllowed = !requiredScope || allowedScopes.includes(requiredScope);
      return {
        device,
        canView: scopeAllowed,
        canControl: false, // Thợ kỹ thuật TUYỆT ĐỐI không có quyền điều khiển thiết bị
        role: 'technician',
        allowedScopes,
        maintenanceRecordId: activeMaintenance._id
      };
    }
  }

  return {
    device,
    canView: false,
    canControl: false,
    role: null,
    allowedScopes: []
  };
}

export async function getAccessibleDeviceIds(userId, now = new Date()) {
  if (!userId) return new Set();
  const docs = await RegisteredDevice.find({
    $or: [{ ownerUserId: userId }, { viewerUserIds: userId }]
  }).select('deviceId').lean();
  const ids = new Set(docs.map((d) => d.deviceId));

  // Bổ sung các thiết bị đang trong lượt bảo trì còn hạn của thợ
  const currentTime = now instanceof Date ? now : new Date(now);
  const maintenanceDocs = await MaintenanceRecord.find({
    technicianUserId: userId,
    status: 'IN_PROGRESS',
    scheduledStart: { $lte: currentTime },
    expiresAt: { $gt: currentTime }
  }).select('deviceId').lean();

  for (const m of maintenanceDocs) {
    ids.add(m.deviceId);
  }

  return ids;
}

/**
 * Kiểm tra xem thiết bị có đang trong đợt bảo trì active và chưa hết hạn hay không
 * @param {string} deviceId
 * @param {Date} [now=new Date()]
 */
export async function isDeviceUnderMaintenance(deviceId, now = new Date()) {
  const currentTime = now instanceof Date ? now : new Date(now);
  const count = await MaintenanceRecord.countDocuments({
    deviceId,
    status: 'IN_PROGRESS',
    scheduledStart: { $lte: currentTime },
    expiresAt: { $gt: currentTime }
  });
  return count > 0;
}
