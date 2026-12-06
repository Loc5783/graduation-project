import mongoose from 'mongoose';
import MaintenanceRecord, {
  MAINTENANCE_STATUSES
} from '../models/MaintenanceRecord.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import {
  hasDeviceControl,
  isMaintenanceRecordCurrent,
  currentMaintenanceFilter
} from './deviceAccess.js';
import { recordActivity } from './activityLog.js';


const OWNERSHIP_EXPIRED = Object.freeze({
  ok: false,
  statusCode: 403,
  code: 'MAINTENANCE_OWNERSHIP_EXPIRED',
  message: 'Lượt bảo trì này thuộc lần sở hữu trước của thiết bị và không còn hiệu lực.'
});

export async function listDeviceMaintenance(userId, deviceId) {
  const forbidden = { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền xem sổ bảo trì thiết bị này.' };
  const device = await RegisteredDevice.findOne({ deviceId });
  // Thiết bị chưa có chủ => không còn phiếu nào hiệu lực để hiển thị.
  if (!device?.ownerUserId) return forbidden;

  const isOwner = hasDeviceControl(device, userId);
  if (!isOwner) return forbidden;

  // Chỉ hiển thị phiếu của lần sở hữu hiện tại: chủ mới không thấy phiếu (email thợ, mô tả sự cố)
  // của chủ cũ, và thợ của chủ cũ không thấy gì sau khi thiết bị đổi chủ.
  const filter = currentMaintenanceFilter(device);
  const records = await MaintenanceRecord.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .lean();

  return {
    ok: true,
    statusCode: 200,
    data: {
      deviceId,
      isOwner,
      records: records.map((r) => ({
        id: String(r._id),
        technicianName: r.technicianName,
        technicianEmail: isOwner ? r.technicianEmail : undefined,
        issueDescription: r.issueDescription,
        status: r.status,
        allowedScopes: r.allowedScopes,
        scheduledStart: r.scheduledStart,
        scheduledEnd: r.scheduledEnd,
        expiresAt: r.expiresAt,
        technicianNotes: r.technicianNotes,
        ownerResolved: r.ownerResolved,
        ownerResolutionNotes: r.ownerResolutionNotes,
        resolvedAt: r.resolvedAt,
        createdAt: r.createdAt
      }))
    }
  };
}

export async function createDeviceMaintenance(userId, deviceId, body) {
  const device = await RegisteredDevice.findOne({ deviceId });
  if (!device) {
    return { ok: false, statusCode: 404, code: 'DEVICE_NOT_FOUND', message: 'Thiết bị không tồn tại.' };
  }
  if (!hasDeviceControl(device, userId)) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Chỉ chủ sở hữu mới có quyền tạo lượt bảo trì.' };
  }

  const {
    technicianName = 'Chủ nhà',
    issueDescription,
    scheduledStart,
    scheduledEnd,
  } = body || {};

  if (!technicianName || typeof technicianName !== 'string' || technicianName.trim().length < 2 || technicianName.trim().length > 100) {
    return { ok: false, statusCode: 400, code: 'INVALID_TECHNICIAN_NAME', message: 'Tên người thực hiện phải từ 2 đến 100 ký tự.' };
  }
  if (!issueDescription || typeof issueDescription !== 'string' || issueDescription.trim().length < 5 || issueDescription.trim().length > 500) {
    return { ok: false, statusCode: 400, code: 'INVALID_ISSUE_DESC', message: 'Vui lòng mô tả lý do bảo trì (từ 5 đến 500 ký tự).' };
  }

  const start = scheduledStart ? new Date(scheduledStart) : new Date();
  if (isNaN(start.getTime())) {
    return { ok: false, statusCode: 400, code: 'INVALID_START_DATE', message: 'Thời gian bắt đầu không hợp lệ.' };
  }

  const end = scheduledEnd ? new Date(scheduledEnd) : null;
  if (!end || !Number.isFinite(end.getTime()) || end <= start) {
    return { ok: false, statusCode: 400, code: 'INVALID_END_DATE', message: 'Thời gian kết thúc dự kiến phải sau thời gian bắt đầu.' };
  }

  const record = await MaintenanceRecord.create({
    deviceId,
    ownerUserId: userId,
    ownershipEpoch: typeof device.ownershipEpoch === 'number' ? device.ownershipEpoch : 0,
    technicianUserId: null,
    technicianEmail: null,
    technicianName: technicianName.trim(),
    issueDescription: issueDescription.trim(),
    allowedScopes: [],
    status: 'SCHEDULED',
    scheduledStart: start,
    scheduledEnd: end,
    expiresAt: null
  });

  await recordActivity({
    action: 'DEVICE_MAINTENANCE_CREATED',
    actorId: userId,
    ownerId: userId,
    deviceId,
    ownershipEpoch: device.ownershipEpoch,
    detail: `Technician: ${technicianName.trim()}`
  });

  return {
    ok: true,
    statusCode: 201,
    data: {
      id: String(record._id),
      technicianName: record.technicianName,
      issueDescription: record.issueDescription,
      status: record.status,
      allowedScopes: record.allowedScopes,
      scheduledStart: record.scheduledStart,
      scheduledEnd: record.scheduledEnd,
      expiresAt: record.expiresAt,
      createdAt: record.createdAt
    }
  };
}

export async function updateMaintenanceStatus(userId, deviceId, id, body) {
  const { status, technicianNotes } = body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { ok: false, statusCode: 400, code: 'INVALID_ID', message: 'Mã lượt bảo trì không hợp lệ.' };
  }
  if (!status || !MAINTENANCE_STATUSES.includes(status)) {
    return { ok: false, statusCode: 400, code: 'INVALID_STATUS', message: 'Trạng thái không hợp lệ.' };
  }

  const record = await MaintenanceRecord.findOne({ _id: id, deviceId });
  if (!record) {
    return { ok: false, statusCode: 404, code: 'NOT_FOUND', message: 'Không tìm thấy lượt bảo trì.' };
  }

  const isOwner = String(record.ownerUserId) === String(userId);
  if (!isOwner) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Bạn không có quyền cập nhật lượt bảo trì này.' };
  }

  const device = await RegisteredDevice.findOne({ deviceId });
  if (!isMaintenanceRecordCurrent(record, device)) {
    return OWNERSHIP_EXPIRED;
  }

  if (record.status === 'COMPLETED' || record.status === 'CANCELLED') {
    return {
      ok: false,
      statusCode: 400,
      code: 'TERMINAL_STATE',
      message: `Không thể thay đổi trạng thái của phiếu bảo trì đã ${record.status === 'COMPLETED' ? 'hoàn tất' : 'hủy'}.`
    };
  }

  record.status = status;
  if (typeof technicianNotes === 'string') {
    record.technicianNotes = technicianNotes.trim().slice(0, 500);
  }
  await record.save();

  return {
    ok: true,
    statusCode: 200,
    data: {
      id: String(record._id),
      status: record.status,
      technicianNotes: record.technicianNotes,
      updatedAt: record.updatedAt
    }
  };
}

export async function resolveMaintenanceRecord(userId, deviceId, id, body) {
  const { ownerResolved, ownerResolutionNotes } = body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { ok: false, statusCode: 400, code: 'INVALID_ID', message: 'Mã lượt bảo trì không hợp lệ.' };
  }
  if (typeof ownerResolved !== 'boolean') {
    return { ok: false, statusCode: 400, code: 'INVALID_BODY', message: 'ownerResolved phải là true (Đã hết lỗi) hoặc false (Chưa hết lỗi).' };
  }

  const record = await MaintenanceRecord.findOne({ _id: id, deviceId });
  if (!record) {
    return { ok: false, statusCode: 404, code: 'NOT_FOUND', message: 'Không tìm thấy lượt bảo trì.' };
  }
  if (String(record.ownerUserId) !== String(userId)) {
    return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Chỉ chủ sở hữu mới có quyền đánh giá kết quả sửa chữa.' };
  }

  const device = await RegisteredDevice.findOne({ deviceId });
  if (!isMaintenanceRecordCurrent(record, device)) {
    return OWNERSHIP_EXPIRED;
  }

  if (record.status !== 'COMPLETED' || record.ownerResolved != null) {
    return { ok: false, statusCode: 400, code: 'INVALID_RESOLUTION_STATE', message: 'Chỉ xác nhận kết quả một lần sau khi kết thúc xử lý.' };
  }
  const notes = typeof ownerResolutionNotes === 'string' ? ownerResolutionNotes.trim().slice(0, 500) : '';
  if (!ownerResolved && !notes) {
    return { ok: false, statusCode: 400, code: 'RESOLUTION_NOTES_REQUIRED', message: 'Vui lòng ghi lý do sự cố chưa được khắc phục.' };
  }
  record.ownerResolved = ownerResolved ? true : null;
  record.ownerResolutionNotes = notes || null;
  record.resolvedAt = ownerResolved ? new Date() : null;
  if (!ownerResolved) record.status = 'IN_PROGRESS';
  await record.save();

  await recordActivity({
    action: 'DEVICE_MAINTENANCE_RESOLVED',
    actorId: userId,
    ownerId: userId,
    deviceId,
    ownershipEpoch: device?.ownershipEpoch,
    detail: ownerResolved ? 'Resolved: Đã hết lỗi' : 'Unresolved: Chưa hết lỗi'
  });

  return {
    ok: true,
    statusCode: 200,
    data: {
      id: String(record._id),
      status: record.status,
      ownerResolved: record.ownerResolved,
      ownerResolutionNotes: record.ownerResolutionNotes,
      resolvedAt: record.resolvedAt
    }
  };
}
