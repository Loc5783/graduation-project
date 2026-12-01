import { apiRequest } from './client';

/**
 * Gửi yêu cầu hỗ trợ kỹ thuật tới máy chủ (POST /api/support/requests)
 * Máy chủ sẽ chuyển tiếp email thật tới locaz5783@gmail.com
 */
export async function sendSupportRequestApi({ topic, message, fullName, diagnostics, includeDiagnostics }) {
  return await apiRequest('/api/support/requests', {
    method: 'POST',
    body: JSON.stringify({
      topic,
      message,
      fullName,
      diagnostics,
      includeDiagnostics: Boolean(includeDiagnostics)
    })
  });
}
