import { apiRequest } from './client';
import { setSessionCookie, setUserInfo } from '../utils/storage';

export async function loginApi({ email, password, remember = true }) {
  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, remember })
  });

  if (res.success && res.data?.user) {
    await setUserInfo(res.data.user);
  }
  return res;
}

export async function registerApi({ fullName, email, password }) {
  return await apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ fullName, email, password })
  });
}

export function verifyEmailApi({ email, code }) {
  return apiRequest('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email, code })
  });
}

export function resendVerificationApi({ email }) {
  return apiRequest('/api/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
}

export function cancelRegistrationApi({ email, cancellationToken }) {
  return apiRequest('/api/auth/cancel-registration', {
    method: 'POST',
    body: JSON.stringify({ email, cancellationToken })
  });
}

export async function getMeApi() {
  const res = await apiRequest('/api/auth/me');
  if (res.success && res.data?.user) {
    await setUserInfo(res.data.user);
  }
  return res;
}

export async function logoutApi() {
  const res = await apiRequest('/api/auth/logout', {
    method: 'POST'
  });
  await setSessionCookie(null);
  await setUserInfo(null);
  return res;
}

export async function testConnectionApi(candidateUrl = null) {
  const options = { timeoutMs: 4000 };
  if (candidateUrl) options.baseUrl = candidateUrl;
  return await apiRequest('/api/health', options);
}

// Đăng nhập 2 bước: máy chủ trả 202 + challengeId, mã gửi qua email.
export async function verifyLoginApi({ challengeId, code }) {
  const res = await apiRequest('/api/auth/verify-login', {
    method: 'POST',
    body: JSON.stringify({ challengeId, code })
  });
  if (res.success && res.data?.user) {
    await setUserInfo(res.data.user);
  }
  return res;
}

// Máy chủ hủy phiên sau một thời gian không thao tác; việc tải dữ liệu nền không tính.
export function recordActivityApi() {
  return apiRequest('/api/auth/activity', { method: 'POST', body: '{}' });
}
