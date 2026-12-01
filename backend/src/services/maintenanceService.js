import mongoose from 'mongoose';
import MaintenanceRecord, {
  MAINTENANCE_STATUSES,
  MAINTENANCE_SCOPES,
  MAINTENANCE_MAX_DURATION_HOURS
} from '../models/MaintenanceRecord.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import User from '../models/User.js';
import {
  hasDeviceControl,
  hasDeviceView,
  isMaintenanceRecordCurrent,
  currentMaintenanceFilter
} from './deviceAccess.js';
import { recordActivity } from './activityLog.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_DURATION_MS = MAINTENANCE_MAX_DURATION_HOURS * 3600 * 1000;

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
  const isViewer = hasDeviceView(device, userId);

  // Chỉ hiển thị phiếu của lần sở hữu hiện tại: chủ mới không thấy phiếu (email thợ, mô tả sự cố)
  // của chủ cũ, và thợ của chủ cũ không thấy gì sau khi thiết bị đổi chủ.
  const filter = currentMaintenanceFilter(device);
  if (!isOwner) {
    filter.technicianUserId = userId;
  }

  if (!isOwner && !isViewer) {
    const hasAssigned = await MaintenanceRecord.countDocuments(filter);
    if (hasAssigned === 0) return forbidden;
  }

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
    technicianName,
    technicianEmail,
    issueDescription,
    scheduledStart,
    scheduledEnd,
    durationHours,
    allowedScopes
  } = body || {};

  if (!technicianName || typeof technicianName !== 'string' || technicianName.trim().length < 2 || technicianName.trim().length > 100) {
    return { ok: false, statusCode: 400, code: 'INVALID_TECHNICIAN_NAME', message: 'Tên thợ/kỹ thuật viên phải từ 2 đến 100 ký tự.' };
  }
  if (!issueDescription || typeof issueDescription !== 'string' || issueDescription.trim().length < 5 || issueDescription.trim().length > 500) {
    return { ok: false, statusCode: 400, code: 'INVALID_ISSUE_DESC', message: 'Vui lòng mô tả lý do bảo trì (từ 5 đến 500 ký tự).' };
  }

  let techUser = null;
  if (technicianEmail) {
    if (typeof technicianEmail !== 'string' || !EMAIL_REGEX.test(technicianEmail.trim())) {
      return { ok: false, statusCode: 400, code: 'INVALID_EMAIL', message: 'Email kỹ thuật viên không đúng định dạng.' };
    }
    techUser = await User.findOne({ email: technicianEmail.trim().toLowerCase() }).select('_id email');
  }

  const start = scheduledStart ? new Date(scheduledStart) : new Date();
  if (isNaN(start.getTime())) {
    return { ok: false, statusCode: 400, code: 'INVALID_START_DATE', message: 'Thời gian bắt đầu không hợp lệ.' };
  }

  let expires = null;
  if (durationHours !== undefined && durationHours !== null) {
    const hoursNum = Number(durationHours);
    if (isNaN(hoursNum) || hoursNum < 1 || hoursNum > MAINTENANCE_MAX_DURATION_HOURS) {
      return { ok: false, statusCode: 400, code: 'INVALID_DURATION', message: 'Thời lượng cấp quyền bảo trì phải từ 1 đến 168 giờ (tối đa 7 ngày).' };
    }
    expires = new Date(start.getTime() + hoursNum * 3600 * 1000);
  } else if (scheduledEnd) {
    expires = new Date(scheduledEnd);
    if (isNaN(expires.getTime()) || expires.getTime() <= start.getTime()) {
      return { ok: false, statusCode: 400, code: 'INVALID_END_DATE', message: 'Thời gian kết thúc phải sau thời gian bắt đầu.' };
    }
    if (expires.getTime() - start.getTime() > MAX_DURATION_MS) {
      return { ok: false, statusCode: 400, code: 'INVALID_DURATION', message: 'Thời lượng cấp quyền bảo trì phải từ 1 đến 168 giờ (tối đa 7 ngày).' };
    }
  } else {
    expires = new Date(start.getTime() + 24 * 3600 * 1000);
  }

  let finalScopes = ['liveTelemetry', 'history', 'privacySummary'];
  if (Array.isArray(allowedScopes) && allowedScopes.length > 0) {
    const validScopes = allowedScopes.filter((s) => MAINTENANCE_SCOPES.includes(s));
    if (validScopes.length > 0) finalScopes = validScopes;
  }

  const record = await MaintenanceRecord.create({
    deviceId,
    ownerUserId: userId,
    ownershipEpoch: typeof device.ownershipEpoch === 'number' ? device.ownershipEpoch : 0,
    technicianUserId: techUser ? techUser._id : null,
    technicianEmail: technicianEmail ? technicianEmail.trim().toLowerCase() : null,
    technicianName: technicianName.trim(),
    issueDescription: issueDescription.trim(),
    allowedScopes: finalScopes,
    status: 'SCHEDULED',
    scheduledStart: start,
    scheduledEnd: scheduledEnd ? new Date(scheduledEnd) : null,
    expiresAt: expires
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
  const isTech = record.technicianUserId && String(record.technicianUserId) === String(userId);
  if (!isOwner && !isTech) {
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

  if (isTech && !isOwner) {
    if (record.status === 'SCHEDULED' && status !== 'IN_PROGRESS') {
      return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Kỹ thuật viên chỉ có thể bắt đầu xử lý phiếu bảo trì (IN_PROGRESS).' };
    }
    if (record.status === 'IN_PROGRESS' && status !== 'COMPLETED') {
      return { ok: false, statusCode: 403, code: 'FORBIDDEN', message: 'Kỹ thuật viên chỉ có thể đánh dấu hoàn thành (COMPLETED).' };
    }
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

  record.ownerResolved = ownerResolved;
  record.ownerResolutionNotes = typeof ownerResolutionNotes === 'string' ? ownerResolutionNotes.trim().slice(0, 500) : null;
  record.resolvedAt = new Date();
  if (ownerResolved && record.status !== 'COMPLETED') {
    record.status = 'COMPLETED';
  }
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
