import Notification from '../models/Notification.js';
import UserSession from '../models/UserSession.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import ActivityLog from '../models/ActivityLog.js';
import DeviceObservation from '../models/DeviceObservation.js';
import { normalizePrivacy } from '../constants/privacyDefaults.js';
import { DEVICE_DATA_FIELDS } from '../constants/deviceDataCatalog.js';
import { csvCell, maskEmail, maskName } from '../utils/privacyMasking.js';
import { ALLOWED_GROUPS, REDACTED_FIELDS, validateExportRequest } from '../validators/privacyDataValidator.js';

function currentTenureFilter(device) {
  return {
    deviceId: device.deviceId,
    ownerId: device.ownerUserId,
    ownershipEpoch: device.ownershipEpoch || 0
  };
}

function dailySharing(grouped, days = 14, now = new Date()) {
  const counts = new Map(grouped.map(row => [row._id, row.count]));
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(now.getTime() - (days - index - 1) * 86400000).toISOString().slice(0, 10);
    return { date, count: counts.get(date) || 0 };
  });
}

function resolveTargetOwnedDevices(ownedDocs, deviceIds) {
  if (Array.isArray(deviceIds) && deviceIds.length > 0) {
    const allowedSet = new Set(deviceIds);
    return ownedDocs.filter(d => allowedSet.has(d.deviceId));
  }
  return ownedDocs;
}

function mapDeviceSummary(doc, role) {
  return {
    id: doc.deviceId,
    code: doc.code,
    name: doc.customName || doc.deviceId,
    role,
    collectionEnabled: doc.collectionEnabled !== false,
    claimedAt: doc.claimedAt
  };
}

async function resolveExportScope(userId, params) {
  const { groups: requestedGroups, days, startDate, endDate, deviceIds, format } = params || {};

  const [ownedDocs, sharedDocs] = await Promise.all([
    RegisteredDevice.find({ ownerUserId: userId }).lean(),
    RegisteredDevice.find({ viewerUserIds: userId }).lean()
  ]);

  const ownedDeviceIds = ownedDocs.map(d => d.deviceId);
  const validation = validateExportRequest({
    groups: requestedGroups,
    days,
    startDate,
    endDate,
    format,
    deviceIds,
    ownedDeviceIds
  });

  if (!validation.valid) {
    return {
      ok: false,
      statusCode: validation.statusCode || 400,
      code: validation.code,
      message: validation.message
    };
  }

  const selectedGroups = Array.isArray(requestedGroups) && requestedGroups.length > 0
    ? requestedGroups.filter(g => ALLOWED_GROUPS.includes(g))
    : ALLOWED_GROUPS;

  const targetOwnedDevices = resolveTargetOwnedDevices(ownedDocs, deviceIds);

  const hasRestrictedRequest = (selectedGroups.includes('telemetry') || selectedGroups.includes('sharing'));
  if (hasRestrictedRequest && ownedDocs.length === 0) {
    return {
      ok: false,
      statusCode: 403,
      code: 'FORBIDDEN_VIEWER_EXPORT',
      message: params?.viewerRestrictionMessage || 'Tài khoản Người xem không được phép xem trước hoặc xuất dữ liệu cảm biến và nhật ký chia sẻ của chủ sở hữu.'
    };
  }

  return {
    ok: true,
    since: validation.since,
    until: validation.until,
    selectedGroups,
    ownedDocs,
    sharedDocs,
    targetOwnedDevices
  };
}

export async function buildPrivacyReport(user, { now = new Date() } = {}) {
  const userId = user._id;
  const [notificationCount, activeSessionCount, devices] = await Promise.all([
    Notification.countDocuments({ userId }),
    UserSession.countDocuments({ userId, isRevoked: false, expiresAt: { $gt: now } }),
    RegisteredDevice.find({ ownerUserId: userId }).select('deviceId code customName viewerUserIds collectionEnabled ownershipEpoch ownerUserId').lean()
  ]);

  const filters = devices.map(currentTenureFilter);
  const accesses = filters.length ? await ActivityLog.find({
    $or: filters,
    action: { $in: ['DEVICE_DATA_READ', 'UNUSUAL_DATA_ACCESS', 'DEVICE_SHARED', 'DEVICE_SHARE_REVOKED'] }
  })
    .sort({ createdAt: -1, _id: -1 }).limit(50).populate('actorId', 'name email').lean() : [];

  const sharingByDay = filters.length ? await ActivityLog.aggregate([
    {
      $match: {
        $or: filters,
        action: 'DEVICE_DATA_READ',
        createdAt: { $gte: new Date(now.getTime() - 13 * 86400000) },
        $expr: { $ne: ['$actorId', '$ownerId'] }
      }
    },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, count: { $sum: 1 } } }
  ]) : [];

  return {
    generatedAt: now.toISOString(),
    profile: { name: user.name, email: user.email, role: user.role, owned: user.owned || [] },
    retentionDays: normalizePrivacy(user.settings?.privacy).retentionDays,
    notificationCount,
    activeSessionCount,
    devices: devices.map(d => ({
      id: d.deviceId,
      name: d.customName || d.deviceId,
      collectedFields: DEVICE_DATA_FIELDS[d.deviceId] || [],
      collectionEnabled: d.collectionEnabled !== false,
      viewerCount: d.viewerUserIds?.length || 0
    })),
    sharingTimeline: dailySharing(sharingByDay, 14, now),
    recentAccess: accesses.map(row => ({
      action: row.action,
      deviceId: row.deviceId,
      actor: row.actorId?.name || row.actorId?.email || 'Unknown',
      at: row.createdAt
    }))
  };
}

export async function buildLegacyCsvExport(user) {
  const userId = user._id;
  const [notifications, sessions, devices] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: 1, _id: 1 }).lean(),
    UserSession.find({ userId }).sort({ lastActiveAt: 1, _id: 1 }).lean(),
    RegisteredDevice.find({ ownerUserId: userId }).lean()
  ]);

  const filters = devices.map(currentTenureFilter);
  const accesses = filters.length ? await ActivityLog.find({ $or: filters }).sort({ createdAt: 1, _id: 1 }).lean() : [];
  const rows = [
    ['section', 'id', 'field', 'value', 'timestamp'],
    ['account', String(userId), 'name', maskName(user.name), user.createdAt],
    ['account', String(userId), 'email', maskEmail(user.email), user.createdAt],
    ['account', String(userId), 'role', user.role, user.createdAt],
    ['settings', String(userId), 'retentionDays', normalizePrivacy(user.settings?.privacy).retentionDays, '']
  ];

  for (const notification of notifications) {
    const id = String(notification._id);
    for (const field of ['eventCode', 'type', 'severity', 'isRead', 'readAt']) {
      rows.push(['notification', id, field, notification[field], notification.createdAt]);
    }
  }
  for (const session of sessions) {
    const id = String(session._id);
    for (const field of ['deviceLabel', 'browserLabel', 'lastActiveAt', 'expiresAt', 'isRevoked']) {
      rows.push(['session', id, field, session[field], session.createdAt]);
    }
  }
  for (const device of devices) {
    for (const field of ['deviceId', 'code', 'customName', 'collectionEnabled']) {
      rows.push(['device', device.deviceId, field, device[field], device.claimedAt]);
    }
    rows.push(['device', device.deviceId, 'collectedFields', (DEVICE_DATA_FIELDS[device.deviceId] || []).join('; '), device.claimedAt]);
  }
  for (const access of accesses) {
    rows.push(['access', String(access._id), access.action, `${access.deviceId} by ${access.actorId}`, access.createdAt]);
  }

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export async function deleteUserNotifications(userId) {
  const result = await Notification.deleteMany({ userId });
  return { deletedCount: result.deletedCount || 0 };
}

export async function generateExportPreview(user, params) {
  const scope = await resolveExportScope(user._id, {
    ...params,
    viewerRestrictionMessage: 'Tài khoản Người xem không được phép xem trước hoặc xuất dữ liệu cảm biến và nhật ký chia sẻ của chủ sở hữu.'
  });
  if (!scope.ok) return scope;

  const { since, until, selectedGroups, ownedDocs, sharedDocs, targetOwnedDevices } = scope;
  const counts = {};
  const samples = {};
  const warnings = [];

  if (selectedGroups.includes('profile')) {
    counts.profile = 1;
    samples.profile = [{
      name: maskName(user.name),
      email: maskEmail(user.email),
      role: user.role,
      createdAt: user.createdAt,
      retentionDays: normalizePrivacy(user.settings?.privacy).retentionDays
    }];
  }

  if (selectedGroups.includes('devices')) {
    const devList = [
      ...ownedDocs.map(d => mapDeviceSummary(d, 'owner')),
      ...sharedDocs.map(d => mapDeviceSummary(d, 'viewer'))
    ];
    counts.devices = devList.length;
    samples.devices = devList.slice(0, 6);
    if (devList.length === 0) {
      warnings.push('Chưa có thiết bị nào liên kết với tài khoản này.');
    }
  }

  if (selectedGroups.includes('telemetry')) {
    if (targetOwnedDevices.length === 0) {
      counts.telemetry = 0;
      samples.telemetry = [];
      warnings.push('Không có thiết bị thuộc quyền sở hữu để xuất dữ liệu cảm biến.');
    } else {
      const telemetryQueries = targetOwnedDevices.map(d => ({
        deviceId: d.deviceId,
        ownershipEpoch: d.ownershipEpoch || 0,
        observedAt: { $gte: since, $lte: until }
      }));

      const [telemetryCount, sampleDocs] = await Promise.all([
        DeviceObservation.countDocuments({ $or: telemetryQueries }),
        DeviceObservation.find({ $or: telemetryQueries })
          .sort({ observedAt: -1 })
          .limit(8)
          .select('deviceId observedAt fresh brokerConnected data')
          .lean()
      ]);

      counts.telemetry = telemetryCount;
      samples.telemetry = sampleDocs.map(s => {
        const allowedCatalog = DEVICE_DATA_FIELDS[s.deviceId] || [];
        const sanitizedData = {};
        if (s.data && typeof s.data === 'object') {
          for (const [k, v] of Object.entries(s.data)) {
            if (allowedCatalog.length === 0 || allowedCatalog.includes(k)) {
              sanitizedData[k] = typeof v === 'string' && v.length > 100 ? `${v.slice(0, 97)}...` : v;
            }
          }
        }
        return {
          deviceId: s.deviceId,
          observedAt: s.observedAt,
          fresh: s.fresh,
          data: sanitizedData
        };
      });

      if (telemetryCount === 0) {
        warnings.push('Không có bản ghi dữ liệu cảm biến trong khoảng thời gian đã chọn.');
      }
    }
  }

  if (selectedGroups.includes('alerts')) {
    const alertFilter = { userId: user._id, createdAt: { $gte: since, $lte: until } };
    const [alertCount, sampleAlerts] = await Promise.all([
      Notification.countDocuments(alertFilter),
      Notification.find(alertFilter)
        .sort({ createdAt: -1 })
        .limit(8)
        .select('eventCode type severity title message isRead createdAt readAt')
        .lean()
    ]);
    counts.alerts = alertCount;
    samples.alerts = sampleAlerts;
    if (alertCount === 0) {
      warnings.push('Không có thông báo hoặc cảnh báo nào trong khoảng thời gian đã chọn.');
    }
  }

  if (selectedGroups.includes('security')) {
    const secFilter = { actorId: user._id, createdAt: { $gte: since, $lte: until } };
    const [secCount, sampleSec] = await Promise.all([
      ActivityLog.countDocuments(secFilter),
      ActivityLog.find(secFilter)
        .sort({ createdAt: -1 })
        .limit(8)
        .select('action deviceId createdAt deviceLabel browserLabel ipMasked')
        .lean()
    ]);
    counts.security = secCount;
    samples.security = sampleSec.map(s => ({
      action: s.action,
      deviceId: s.deviceId || 'N/A',
      deviceLabel: s.deviceLabel || 'Trình duyệt Web',
      ipMasked: s.ipMasked || '192.168.1.***',
      createdAt: s.createdAt
    }));
    if (secCount === 0) {
      warnings.push('Không có bản ghi nhật ký hoạt động trong khoảng thời gian đã chọn.');
    }
  }

  if (selectedGroups.includes('sharing')) {
    if (targetOwnedDevices.length === 0) {
      counts.sharing = 0;
      samples.sharing = [];
    } else {
      const sharingFilters = targetOwnedDevices.map(currentTenureFilter);
      const sharingFilter = {
        $or: sharingFilters,
        action: { $in: ['DEVICE_DATA_READ', 'DEVICE_SHARED', 'DEVICE_SHARE_REVOKED'] },
        createdAt: { $gte: since, $lte: until }
      };
      const [shareCount, sampleShare] = await Promise.all([
        ActivityLog.countDocuments(sharingFilter),
        ActivityLog.find(sharingFilter)
          .sort({ createdAt: -1 })
          .limit(8)
          .populate('actorId', 'name email')
          .lean()
      ]);
      counts.sharing = shareCount;
      samples.sharing = sampleShare.map(s => ({
        action: s.action,
        deviceId: s.deviceId,
        actor: s.actorId?.name ? maskName(s.actorId.name) : s.actorId?.email ? maskEmail(s.actorId.email) : 'Người xem',
        createdAt: s.createdAt
      }));
      if (shareCount === 0) {
        warnings.push('Không có lượt truy cập từ người được chia sẻ trong khoảng thời gian đã chọn.');
      }
    }
  }

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

  return {
    ok: true,
    data: {
      timeRange: {
        since: since.toISOString(),
        until: until.toISOString(),
        days: params?.days || 30
      },
      groups: selectedGroups,
      counts,
      totalRecords,
      samples,
      warnings,
      redactedFields: REDACTED_FIELDS,
      estimate: {
        totalRecords,
        estimatedFileSizeKb: Math.max(1, Math.round(totalRecords * 0.25))
      }
    }
  };
}

export function buildPrivacyExportCsv(userId, exportData) {
  const rows = [
    ['Nhom_Du_Lieu', 'Dinh_Danh', 'Truong', 'Gia_Tri', 'Thoi_Gian']
  ];

  if (exportData.profile) {
    const p = exportData.profile;
    rows.push(['Ho_So', String(userId), 'Ho_Ten', p.name, p.createdAt]);
    rows.push(['Ho_So', String(userId), 'Email', p.email, p.createdAt]);
    rows.push(['Ho_So', String(userId), 'Vai_Tro', p.role, p.createdAt]);
    rows.push(['Ho_So', String(userId), 'Thoi_Gian_Luu_Giu_Uu_Tien_Ngay', p.retentionDays, '']);
  }

  if (Array.isArray(exportData.devices)) {
    for (const d of exportData.devices) {
      rows.push(['Thiet_Bi', d.id, 'Ma_Hien_Thi', d.code, d.claimedAt]);
      rows.push(['Thiet_Bi', d.id, 'Ten_Goi_Nho', d.name, d.claimedAt]);
      rows.push(['Thiet_Bi', d.id, 'Vai_Tro_So_Huu', d.role, d.claimedAt]);
      rows.push(['Thiet_Bi', d.id, 'Thu_Thap_Bat', d.collectionEnabled ? 'Co' : 'Khong', d.claimedAt]);
    }
  }

  if (Array.isArray(exportData.telemetry)) {
    for (const t of exportData.telemetry) {
      const id = String(t._id || '');
      const dataStr = t.data ? JSON.stringify(t.data) : 'null';
      rows.push(['Du_Lieu_Cam_Bien', id, t.deviceId, dataStr, t.observedAt]);
    }
  }

  if (Array.isArray(exportData.alerts)) {
    for (const a of exportData.alerts) {
      const id = String(a._id || '');
      rows.push(['Canh_Bao', id, a.severity, `${a.title || ''}: ${a.message || ''}`, a.createdAt]);
    }
  }

  if (Array.isArray(exportData.security)) {
    for (const s of exportData.security) {
      const id = String(s._id || '');
      rows.push(['Nhat_Ky_Bao_Mat', id, s.action, s.deviceId || 'HeThong', s.createdAt]);
    }
  }

  if (Array.isArray(exportData.sharing)) {
    for (const sh of exportData.sharing) {
      const id = String(sh._id || '');
      const actorStr = sh.actorId?.name || sh.actorId?.email || 'NguoiXem';
      rows.push(['Truy_Cap_Chia_Se', id, sh.action, `${sh.deviceId} boi ${actorStr}`, sh.createdAt]);
    }
  }

  return `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export async function generateFullExport(user, params, { now = new Date() } = {}) {
  const format = params?.format || 'csv';
  const scope = await resolveExportScope(user._id, {
    ...params,
    format,
    viewerRestrictionMessage: 'Tài khoản Người xem không được phép xuất dữ liệu telemetry hoặc lịch sử truy cập của chủ sở hữu.'
  });
  if (!scope.ok) return scope;

  const { since, until, selectedGroups, ownedDocs, sharedDocs, targetOwnedDevices } = scope;
  const userId = user._id;
  const MAX_EXPORT_LIMIT = 5000;

  const exportData = {
    meta: {
      exportedAt: now.toISOString(),
      requestedBy: user.name || user.email,
      userRole: user.role,
      timeRange: { since: since.toISOString(), until: until.toISOString() },
      format
    }
  };

  if (selectedGroups.includes('profile')) {
    exportData.profile = {
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      retentionDays: normalizePrivacy(user.settings?.privacy).retentionDays
    };
  }

  if (selectedGroups.includes('devices')) {
    exportData.devices = [
      ...ownedDocs.map(d => mapDeviceSummary(d, 'owner')),
      ...sharedDocs.map(d => mapDeviceSummary(d, 'viewer'))
    ];
  }

  if (selectedGroups.includes('telemetry') && targetOwnedDevices.length > 0) {
    const telemetryQueries = targetOwnedDevices.map(d => ({
      deviceId: d.deviceId,
      ownershipEpoch: d.ownershipEpoch || 0,
      observedAt: { $gte: since, $lte: until }
    }));
    exportData.telemetry = await DeviceObservation.find({ $or: telemetryQueries })
      .sort({ observedAt: -1 })
      .limit(MAX_EXPORT_LIMIT)
      .select('deviceId observedAt fresh brokerConnected data')
      .lean();
  }

  if (selectedGroups.includes('alerts')) {
    exportData.alerts = await Notification.find({ userId, createdAt: { $gte: since, $lte: until } })
      .sort({ createdAt: -1 })
      .limit(MAX_EXPORT_LIMIT)
      .select('eventCode type severity title message isRead createdAt readAt')
      .lean();
  }

  if (selectedGroups.includes('security')) {
    exportData.security = await ActivityLog.find({ actorId: userId, createdAt: { $gte: since, $lte: until } })
      .sort({ createdAt: -1 })
      .limit(MAX_EXPORT_LIMIT)
      .select('action deviceId createdAt')
      .lean();
  }

  if (selectedGroups.includes('sharing') && targetOwnedDevices.length > 0) {
    const sharingFilters = targetOwnedDevices.map(currentTenureFilter);
    exportData.sharing = await ActivityLog.find({
      $or: sharingFilters,
      action: { $in: ['DEVICE_DATA_READ', 'DEVICE_SHARED', 'DEVICE_SHARE_REVOKED'] },
      createdAt: { $gte: since, $lte: until }
    })
      .sort({ createdAt: -1 })
      .limit(MAX_EXPORT_LIMIT)
      .populate('actorId', 'name email')
      .lean();
  }

  return {
    ok: true,
    format,
    dateStr: now.toISOString().slice(0, 10),
    safeUserTag: String(userId).slice(-6),
    since,
    until,
    exportData
  };
}
