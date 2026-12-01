export const TOPIC_LABELS = {
  account: 'Tài khoản',
  device: 'Thiết bị',
  alerts: 'Cảnh báo',
  privacy: 'Quyền riêng tư/dữ liệu',
  sharing: 'Chia sẻ thiết bị',
  bug: 'Lỗi ứng dụng',
  other: 'Khác'
};

export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function sanitizeHeader(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[\r\n\t]+/g, ' ').trim();
}

export function validateSupportPayload(body = {}, user = {}) {
  const { topic: rawTopic, title: rawTitle, priority: rawPriority, message, fullName, diagnostics, includeDiagnostics } = body || {};

  if (rawTopic && (!TOPIC_LABELS[rawTopic] || typeof rawTopic !== 'string')) {
    return {
      valid: false,
      statusCode: 400,
      code: 'INVALID_TOPIC',
      message: 'Vui lòng chọn một chủ đề hỗ trợ hợp lệ.'
    };
  }

  if (!message || typeof message !== 'string' || message.trim().length < 20) {
    return {
      valid: false,
      statusCode: 400,
      code: 'MESSAGE_TOO_SHORT',
      message: 'Nội dung yêu cầu hỗ trợ phải có ít nhất 20 ký tự.'
    };
  }

  if (message.length > 3000) {
    return {
      valid: false,
      statusCode: 400,
      code: 'MESSAGE_TOO_LONG',
      message: 'Nội dung yêu cầu hỗ trợ tối đa 3000 ký tự.'
    };
  }

  const topic = (rawTopic && typeof rawTopic === 'string' && TOPIC_LABELS[rawTopic]) ? rawTopic : 'other';
  const cleanTitle = (rawTitle && typeof rawTitle === 'string') ? sanitizeHeader(rawTitle.slice(0, 150)) : '';
  const priority = ['low', 'medium', 'urgent', 'high'].includes(rawPriority) ? rawPriority : 'medium';
  const priorityLabel = priority === 'urgent' || priority === 'high' ? 'Khẩn cấp' : priority === 'low' ? 'Thấp' : 'Vừa';
  const cleanName = sanitizeHeader(
    typeof fullName === 'string' && fullName.trim()
      ? fullName.trim().slice(0, 100)
      : (user?.name || 'Người dùng')
  );

  const cleanDiagnostics = (includeDiagnostics && diagnostics && typeof diagnostics === 'object') ? {
    appVersion: typeof diagnostics.appVersion === 'string' ? diagnostics.appVersion.slice(0, 50) : null,
    platform: typeof diagnostics.platform === 'string' ? diagnostics.platform.slice(0, 50) : null,
    serverUrlMasked: typeof diagnostics.serverUrlMasked === 'string' ? diagnostics.serverUrlMasked.slice(0, 100) : null,
    errorType: typeof diagnostics.errorType === 'string' ? diagnostics.errorType.slice(0, 100) : null
  } : null;

  return {
    valid: true,
    data: {
      topic,
      topicLabel: TOPIC_LABELS[topic],
      cleanTitle,
      priority,
      priorityLabel,
      cleanName,
      trimmedMessage: message.trim(),
      cleanDiagnostics
    }
  };
}
