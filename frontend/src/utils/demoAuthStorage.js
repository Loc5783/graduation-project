import { ROLES, findDemoAccount } from '../shared/roles.js';
import { safeGetItem, safeRemoveItem } from './safeStorage.js';

export const STORAGE_KEY_AUTH = 'shp_auth_session';

/**
 * Xóa sạch phiên đăng nhập ở cả localStorage và sessionStorage một cách ĐỘC LẬP.
 */
export function clearAllAuthStorages() {
  const localRemoved = safeRemoveItem('local', STORAGE_KEY_AUTH);
  const sessionRemoved = safeRemoveItem('session', STORAGE_KEY_AUTH);

  return {
    localRemoved,
    sessionRemoved,
    isFullyCleared: localRemoved && sessionRemoved
  };
}

/**
 * Tính toán độ mạnh mật khẩu theo 4 mức (1: Yếu, 2: Trung bình, 3: Khá, 4: Mạnh).
 */
export function calculatePasswordStrength(password = '') {
  if (!password || password.length === 0) return 0;
  if (password.length < 8) return 1;

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  const diversity = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  if (password.length >= 12 && diversity >= 4) return 4;
  if (password.length >= 10 && diversity >= 3) return 3;
  if (password.length >= 8 && diversity >= 2) return 2;
  return 1;
}

/**
 * Chuẩn hóa và xác thực dữ liệu session đọc từ storage (chỉ dùng cho chế độ demo cũ).
 */
export function normalizeAuthSession(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const rawUsername = parsed.username;
  if (!rawUsername || typeof rawUsername !== 'string') {
    return null;
  }

  const cleanUsername = rawUsername.trim().toLowerCase();
  if (!cleanUsername) {
    return null;
  }

  const demoAccount = findDemoAccount(cleanUsername);
  if (demoAccount) {
    return {
      username: demoAccount.username,
      name: demoAccount.name,
      role: demoAccount.role,
      owned: [...demoAccount.owned],
      remember: Boolean(parsed.remember),
      isDemoRegistered: false
    };
  }

  if (!parsed.isDemoRegistered) {
    return null;
  }

  const displayName = typeof parsed.name === 'string' && parsed.name.trim()
    ? parsed.name.trim()
    : cleanUsername;

  return {
    username: cleanUsername,
    name: displayName,
    role: ROLES.VIEWER,
    owned: [],
    remember: Boolean(parsed.remember),
    isDemoRegistered: true
  };
}

/**
 * Khôi phục session từ storage (chỉ dùng cho chế độ demo cũ).
 */
export function restoreAuthSession() {
  if (typeof window === 'undefined') return null;

  let raw = null;
  let isRemembered = false;

  const localRaw = safeGetItem('local', STORAGE_KEY_AUTH);
  if (localRaw) {
    raw = localRaw;
    isRemembered = true;
  } else {
    const sessionRaw = safeGetItem('session', STORAGE_KEY_AUTH);
    if (sessionRaw) {
      raw = sessionRaw;
      isRemembered = false;
    }
  }

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    const normalized = normalizeAuthSession(parsed);
    if (normalized) {
      normalized.remember = isRemembered;
      return normalized;
    }
    console.warn('Session trong storage không hợp lệ hoặc không an toàn, tiến hành dọn dẹp.');
  } catch (err) {
    console.warn('Dữ liệu session trong storage bị hỏng JSON, tiến hành dọn dẹp:', err);
  }

  clearAllAuthStorages();
  return null;
}
