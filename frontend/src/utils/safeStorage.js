/**
 * Truy cập an toàn localStorage / sessionStorage trong trình duyệt,
 * bảo vệ trước SecurityError, QuotaExceededError hoặc môi trường SSR.
 */
export function getStorage(type = 'local') {
  try {
    if (typeof window === 'undefined') return null;
    if (type === 'local') {
      return window.localStorage || null;
    }
    if (type === 'session') {
      return window.sessionStorage || null;
    }
  } catch (err) {
    console.warn(`Không thể truy cập window.${type === 'local' ? 'localStorage' : 'sessionStorage'}:`, err);
  }
  return null;
}

export function safeGetItem(type, key) {
  try {
    const storage = getStorage(type);
    if (!storage) return null;
    return storage.getItem(key);
  } catch (err) {
    console.warn(`Lỗi khi đọc ${key} từ ${type}Storage:`, err);
    return null;
  }
}

export function safeSetItem(type, key, value) {
  try {
    const storage = getStorage(type);
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch (err) {
    console.warn(`Lỗi khi ghi ${key} vào ${type}Storage:`, err);
    return false;
  }
}

export function safeRemoveItem(type, key) {
  try {
    const storage = getStorage(type);
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch (err) {
    console.warn(`Lỗi khi xóa ${key} khỏi ${type}Storage:`, err);
    return false;
  }
}
