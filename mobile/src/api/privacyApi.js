import { apiRequest } from './client';

/**
 * Xem trước dữ liệu xuất an toàn (POST /api/privacy-data/preview)
 */
export async function previewPrivacyDataApi({ groups, days = 30, startDate, endDate, deviceIds } = {}) {
  return await apiRequest('/api/privacy-data/preview', {
    method: 'POST',
    body: JSON.stringify({
      groups,
      days,
      startDate,
      endDate,
      deviceIds
    })
  });
}

/**
 * Xuất tệp dữ liệu thật (POST /api/privacy-data/export)
 * Hỗ trợ format: 'csv' | 'json' | 'pdf_data'
 */
export async function exportPrivacyDataApi({ groups, days = 30, startDate, endDate, deviceIds, format = 'csv' } = {}) {
  return await apiRequest('/api/privacy-data/export', {
    method: 'POST',
    timeoutMs: 30000,
    body: JSON.stringify({
      groups,
      days,
      startDate,
      endDate,
      deviceIds,
      format
    })
  });
}
