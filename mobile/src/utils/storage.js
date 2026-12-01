import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  SERVER_URL: 'shp_server_url',
  SESSION_COOKIE: 'shp_session_cookie',
  USER_INFO: 'shp_user_info',
  ALERT_SETTINGS: 'shp_alert_settings'
};

// Kết nối ưu tiên khi kiểm thử trực tiếp bằng cáp USB.
// Chạy `adb reverse tcp:5000 tcp:5000` để điện thoại truy cập backend
// của laptop mà không phụ thuộc địa chỉ IP của mạng Wi-Fi.
export const USB_SERVER_URL = 'http://127.0.0.1:5000';
export const DEFAULT_SERVER_URL = USB_SERVER_URL;

export function normalizeServerUrl(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim().replace(/\/+$/, '');
  if (!candidate || candidate.length > 200) return null;

  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export async function getServerUrl() {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.SERVER_URL);
    const normalized = normalizeServerUrl(saved);
    // Repair values that are not valid server URLs. Loopback is intentionally
    // valid because the release app supports direct USB via adb reverse.
    if (saved && !normalized) {
      await AsyncStorage.setItem(STORAGE_KEYS.SERVER_URL, DEFAULT_SERVER_URL);
      return DEFAULT_SERVER_URL;
    }
    return normalized || DEFAULT_SERVER_URL;
  } catch {
    return DEFAULT_SERVER_URL;
  }
}

export async function setServerUrl(url) {
  try {
    const cleanUrl = normalizeServerUrl(url);
    if (!cleanUrl) return null;
    await AsyncStorage.setItem(STORAGE_KEYS.SERVER_URL, cleanUrl);
    return cleanUrl;
  } catch (err) {
    console.error('Lỗi lưu server URL:', err);
    return null;
  }
}

export async function getSessionCookie() {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.SESSION_COOKIE);
  } catch {
    return null;
  }
}

export async function setSessionCookie(cookie) {
  try {
    if (cookie) {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSION_COOKIE, cookie);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.SESSION_COOKIE);
    }
  } catch (err) {
    console.error('Lỗi lưu session cookie:', err);
  }
}

export async function getUserInfo() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER_INFO);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setUserInfo(user) {
  try {
    if (user) {
      await AsyncStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user));
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.USER_INFO);
    }
  } catch (err) {
    console.error('Lỗi lưu thông tin user:', err);
  }
}
