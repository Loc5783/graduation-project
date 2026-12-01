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

function currentEpochOf(device) {
  return typeof device?.ownershipEpoch === 'number' ? device.ownershipEpoch : 0;
}

/**
 * Phiếu bảo trì chỉ còn hiệu lực khi thiết bị vẫn thuộc đúng chủ đã tạo phiếu và cùng ownershipEpoch.
 * Phiếu cũ (không có epoch) hoặc phiếu của lần sở hữu trước bị coi là hết hiệu lực (fail-closed).
 */
export function isMaintenanceRecordCurrent(record, device) {
  if (!record || !device || !device.ownerUserId) return false;
  if (String(record.ownerUserId) !== String(device.ownerUserId)) return false;
  return typeof record.ownershipEpoch === 'number' && record.ownershipEpoch === currentEpochOf(device);
}

/** Bộ lọc MongoDB tương ứng với isMaintenanceRecordCurrent cho một thiết bị đã có chủ. */
export function currentMaintenanceFilter(device) {
  return {
    deviceId: device.deviceId,
    ownerUserId: device.ownerUserId,
    ownershipEpoch: currentEpochOf(device)
  };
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

  // Kiểm tra quyền thợ bảo trì trong thời hạn — chỉ với phiếu thuộc lần sở hữu hiện tại
  if (userId && device?.ownerUserId) {
    const currentTime = now instanceof Date ? now : new Date(now);
    const activeMaintenance = await MaintenanceRecord.findOne({
      ...currentMaintenanceFilter(device),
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
  }).select('deviceId ownerUserId ownershipEpoch').lean();

  if (maintenanceDocs.length > 0) {
    const devices = await RegisteredDevice.find({
      deviceId: { $in: [...new Set(maintenanceDocs.map((m) => m.deviceId))] }
    }).select('deviceId ownerUserId ownershipEpoch').lean();
    const byId = new Map(devices.map((d) => [d.deviceId, d]));
    for (const m of maintenanceDocs) {
      if (isMaintenanceRecordCurrent(m, byId.get(m.deviceId))) ids.add(m.deviceId);
    }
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
  const device = await RegisteredDevice.findOne({ deviceId }).select('deviceId ownerUserId ownershipEpoch').lean();
  if (!device?.ownerUserId) return false;
  const count = await MaintenanceRecord.countDocuments({
    ...currentMaintenanceFilter(device),
    status: 'IN_PROGRESS',
    scheduledStart: { $lte: currentTime },
    expiresAt: { $gt: currentTime }
  });
  return count > 0;
}
