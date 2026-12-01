import { apiRequest } from './authService.js';

/**
 * Gửi yêu cầu hỗ trợ người dùng tới backend (POST /api/support/requests)
 * Máy chủ sẽ xử lý và chuyển tiếp email tới locaz5783@gmail.com
 *
 * @param {{ topic?: string, title?: string, priority?: string, message: string, fullName?: string, diagnostics?: object, includeDiagnostics?: boolean }} data
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ success: boolean, status: number, code: string, message: string, data?: any }>}
 */
export async function submitSupportRequest(data, signal) {
  return apiRequest('/api/support/requests', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal
  });
}
