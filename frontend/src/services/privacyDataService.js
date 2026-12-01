import { apiRequest } from './authService.js';

export const getPrivacyReport = (signal) => apiRequest('/api/privacy-data/report', { signal });

export const deleteOwnNotifications = () => apiRequest('/api/privacy-data/notifications', {
  method: 'DELETE',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ confirmation: 'DELETE_NOTIFICATIONS' })
});

/**
 * Xem trước dữ liệu xuất an toàn (POST /api/privacy-data/preview)
 * Trả về số bản ghi, danh sách trường và 3-5 dòng mẫu đã được loại bỏ thông tin nhạy cảm.
 */
export async function getPrivacyExportPreview(payload, signal) {
  return apiRequest('/api/privacy-data/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal
  });
}

/**
 * Tải file dữ liệu quyền riêng tư thật từ server (POST /api/privacy-data/export)
 * Hỗ trợ định dạng 'csv' hoặc 'json'.
 */
export async function downloadPrivacyExportFile({ groups, days, startDate, endDate, deviceIds, format = 'csv' } = {}, signal) {
  try {
    const response = await fetch('/api/privacy-data/export', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: format === 'json' ? 'application/json' : 'text/csv'
      },
      body: JSON.stringify({ groups, days, startDate, endDate, deviceIds, format }),
      signal
    });

    if (!response.ok) {
      let errBody = null;
      try {
        errBody = await response.json();
      } catch {
        // Ignored
      }
      return {
        success: false,
        status: response.status,
        code: errBody?.code || 'EXPORT_FAILED',
        message: errBody?.message || 'Không thể tạo file xuất dữ liệu.'
      };
    }

    const blob = await response.blob();
    if (signal?.aborted) return { success: false, status: 0 };
    if (blob.size === 0) return { success: false, status: 413, message: 'Dữ liệu trả về rỗng.' };

    const ext = format === 'json' ? 'json' : 'csv';
    const filename = `privacy-export-${new Date().toISOString().slice(0, 10)}.${ext}`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return { success: true, filename, size: blob.size };
  } catch (err) {
    if (signal?.aborted) return { success: false, status: 0 };
    return { success: false, status: 0, message: err?.message || 'Lỗi mạng khi tải tệp.' };
  }
}

/**
 * Tải file CSV truyền thống (GET /api/privacy-data/export.csv)
 */
export async function downloadPrivacyCsv(signal) {
  const response = await fetch('/api/privacy-data/export.csv', { credentials: 'include', headers: { Accept: 'text/csv' }, signal });
  if (!response.ok) return { success: false, status: response.status };
  const blob = await response.blob();
  if (signal?.aborted) return { success: false, status: 0 };
  if (blob.size === 0 || blob.size > 20 * 1024 * 1024) return { success: false, status: 413 };
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'my-privacy-data.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { success: true };
}
