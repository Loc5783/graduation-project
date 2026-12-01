export const ALLOWED_GROUPS = ['profile', 'devices', 'telemetry', 'alerts', 'security', 'sharing'];

export const REDACTED_FIELDS = [
  'email_plain',
  'name_plain',
  'pairingSecret',
  'claimSecretHash',
  'passwordHash',
  'sessionToken',
  'cookie',
  'csrfToken',
  'secretKey',
  'ipAddress_full'
];

export function validateExportRequest({ groups, days, startDate, endDate, format, deviceIds, ownedDeviceIds }) {
  if (format !== undefined && !['csv', 'json', 'pdf_data'].includes(format)) {
    return { valid: false, statusCode: 400, code: 'INVALID_FORMAT', message: 'Định dạng xuất file không hợp lệ (chỉ chấp nhận csv, json hoặc pdf_data).' };
  }

  if (groups !== undefined) {
    if (!Array.isArray(groups) || groups.length === 0 || !groups.every(g => ALLOWED_GROUPS.includes(g))) {
      return { valid: false, statusCode: 400, code: 'INVALID_GROUPS', message: 'Nhóm dữ liệu yêu cầu không hợp lệ.' };
    }
  }

  if (days !== undefined && startDate === undefined) {
    const numDays = Number(days);
    if (![7, 30, 90].includes(numDays) || isNaN(numDays)) {
      return { valid: false, statusCode: 400, code: 'INVALID_DAYS', message: 'Khoảng thời gian phải là 7, 30 hoặc 90 ngày.' };
    }
  }

  let since;
  const until = endDate ? new Date(endDate) : new Date();

  if (startDate) {
    since = new Date(startDate);
    if (isNaN(since.getTime())) {
      return { valid: false, statusCode: 400, code: 'INVALID_DATE_RANGE', message: 'Ngày bắt đầu (startDate) không hợp lệ.' };
    }
  } else {
    const numDays = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
    since = new Date(Date.now() - numDays * 86400000);
  }

  if (endDate) {
    if (isNaN(until.getTime())) {
      return { valid: false, statusCode: 400, code: 'INVALID_DATE_RANGE', message: 'Ngày kết thúc (endDate) không hợp lệ.' };
    }
  }

  if (since > until) {
    return { valid: false, statusCode: 400, code: 'INVALID_DATE_RANGE', message: 'Khoảng ngày không hợp lệ: Ngày bắt đầu phải trước ngày kết thúc.' };
  }

  if (deviceIds !== undefined) {
    if (!Array.isArray(deviceIds)) {
      return { valid: false, statusCode: 400, code: 'INVALID_DEVICE_IDS', message: 'Danh sách deviceIds phải là mảng.' };
    }
    const ownedSet = new Set(ownedDeviceIds || []);
    const unauthorized = deviceIds.filter(id => !ownedSet.has(id));
    if (unauthorized.length > 0) {
      return {
        valid: false,
        statusCode: 403,
        code: 'FORBIDDEN_DEVICE_ACCESS',
        message: `Bạn không có quyền xuất dữ liệu của thiết bị không thuộc sở hữu (${unauthorized.join(', ')}).`
      };
    }
  }

  return { valid: true, since, until };
}
