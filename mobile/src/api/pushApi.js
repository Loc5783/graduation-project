import { getApiClient } from './client';

/**
 * Đăng ký Push Token của thiết bị lên máy chủ
 */
export async function registerPushTokenApi({
  installationId,
  pushToken,
  tokenType = 'expo',
  platform = 'android',
  appVersion = 'unknown',
  deviceName = 'Android Device'
}) {
  const client = await getApiClient();
  const response = await client.post('/api/push/installations', {
    installationId,
    pushToken,
    tokenType,
    platform,
    appVersion,
    deviceName
  });
  return response.data;
}

/**
 * Hủy đăng ký Push Token khi đăng xuất
 */
export async function unregisterPushTokenApi(installationId) {
  if (!installationId) return { success: true };
  const client = await getApiClient();
  const response = await client.delete(`/api/push/installations/${installationId}`);
  return response.data;
}

/**
 * Lấy trạng thái Push của tài khoản (không lộ token thô)
 */
export async function getPushStatusApi() {
  const client = await getApiClient();
  const response = await client.get('/api/push/status');
  return response.data;
}

/**
 * Gửi thông báo thử nghiệm tới thiết bị của tài khoản hiện tại
 */
export async function sendTestPushApi() {
  const client = await getApiClient();
  const response = await client.post('/api/push/test');
  return response.data;
}

/**
 * Lấy danh sách sự cố cảnh báo đồng bộ (Incidents)
 */
export async function getIncidentsApi() {
  const client = await getApiClient();
  const response = await client.get('/api/push/incidents');
  return response.data;
}
