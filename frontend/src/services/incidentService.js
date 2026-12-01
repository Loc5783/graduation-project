import { apiRequest } from './authService.js';

/**
 * Service đồng bộ Sự cố Hệ thống (Incidents) dùng chung cho Web và Mobile
 *
 * Đảm bảo:
 * 1. Web và mobile dùng chung API GET /api/push/incidents.
 * 2. Cùng incidentId, state ('OPEN' | 'RESOLVED'), severity, openedAt, resolvedAt.
 * 3. Chống IDOR: Chỉ lấy sự cố của các thiết bị thuộc quyền sở hữu hoặc được chia sẻ.
 */
export async function getIncidentsApi() {
  try {
    const res = await apiRequest('/api/push/incidents', { method: 'GET' });
    if (res && res.success && Array.isArray(res.data)) {
      return { success: true, data: res.data };
    }
    return { success: false, data: [], message: res?.message || 'Không thể tải sự cố.' };
  } catch (err) {
    return { success: false, data: [], message: err?.message || 'Lỗi mạng khi tải sự cố.' };
  }
}

/**
 * Đánh dấu sự cố đã được xử lý (POST /api/push/incidents/:incidentId/resolve)
 */
export async function resolveIncidentApi(incidentId) {
  try {
    const res = await apiRequest(`/api/push/incidents/${incidentId}/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    return res;
  } catch (err) {
    return { success: false, message: err?.message || 'Lỗi mạng khi gửi yêu cầu xử lý sự cố.' };
  }
}
