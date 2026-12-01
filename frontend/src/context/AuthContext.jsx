import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { ROLES, findDemoAccount } from '../shared/roles.js';
import {
  loginService,
  registerService,
  getMeService,
  logoutService,
  isValidUserData
} from '../services/authService.js';
import {
  getStorage,
  safeGetItem,
  safeSetItem,
  safeRemoveItem
} from '../utils/safeStorage.js';
import {
  STORAGE_KEY_AUTH,
  clearAllAuthStorages,
  calculatePasswordStrength,
  normalizeAuthSession,
  restoreAuthSession
} from '../utils/demoAuthStorage.js';

export {
  STORAGE_KEY_AUTH,
  getStorage,
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
  clearAllAuthStorages,
  calculatePasswordStrength,
  normalizeAuthSession,
  restoreAuthSession
};

export const AuthContext = createContext(null);

export function AuthProvider({ children, enableDemoAuth = false }) {
  const [currentUser, setCurrentUser] = useState(() => {
    if (enableDemoAuth) {
      return restoreAuthSession();
    }
    return null;
  });

  const [isCheckingSession, setIsCheckingSession] = useState(!enableDemoAuth);
  const [sessionError, setSessionError] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [storageNotice, setStorageNotice] = useState('');
  const [isStorageAvailable, setIsStorageAvailable] = useState(true);

  const activeSeqRef = useRef(0);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const checkSession = useCallback(async () => {
    if (enableDemoAuth) {
      const demoUser = restoreAuthSession();
      setCurrentUser(demoUser);
      setIsCheckingSession(false);
      return demoUser;
    }

    const currentSeq = ++activeSeqRef.current;
    setIsCheckingSession(true);
    setSessionError(null);

    try {
      const res = await getMeService();
      if (currentSeq !== activeSeqRef.current) return null;

      if (res.success && res.data?.user && isValidUserData(res.data.user)) {
        setCurrentUser(res.data.user);
        setSessionError(null);
        return res.data.user;
      }

      if (res.status === 401) {
        setCurrentUser(null);
        setSessionError(null);
        return null;
      }

      setCurrentUser(null);
      setSessionError(res.message || 'Không thể xác thực phiên làm việc với máy chủ.');
      return null;
    } catch {
      if (currentSeq !== activeSeqRef.current) return null;
      setCurrentUser(null);
      setSessionError('Không thể kết nối đến máy chủ để kiểm tra phiên làm việc.');
      return null;
    } finally {
      if (currentSeq === activeSeqRef.current) {
        setIsCheckingSession(false);
      }
    }
  }, [enableDemoAuth]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async ({ email, username, usernameOrEmail, password, remember = false } = {}) => {
    setAuthError(null);
    setStorageNotice('');

    if (enableDemoAuth) {
      const targetUsername = username || email || usernameOrEmail;
      if (!targetUsername || !targetUsername.trim()) {
        const err = 'Vui lòng nhập tên tài khoản hoặc email.';
        setAuthError(err);
        throw new Error(err);
      }

      if (!password || !password.trim()) {
        const err = 'Vui lòng nhập mật khẩu đăng nhập.';
        setAuthError(err);
        throw new Error(err);
      }

      const demoAccount = findDemoAccount(targetUsername);
      if (!demoAccount) {
        const err = `Tài khoản "${targetUsername}" không tồn tại trong danh sách 7 tài khoản demo. Hãy dùng các tài khoản: admin, thanh, loc, minh, nhatanh, quynh, guest.`;
        setAuthError(err);
        throw new Error(err);
      }

      const sessionUser = {
        username: demoAccount.username,
        name: demoAccount.name,
        role: demoAccount.role,
        owned: [...demoAccount.owned],
        remember: Boolean(remember),
        isDemoRegistered: false
      };

      clearAllAuthStorages();
      const targetType = remember ? 'local' : 'session';
      const saveSuccess = safeSetItem(targetType, STORAGE_KEY_AUTH, JSON.stringify(sessionUser));

      if (!saveSuccess) {
        setIsStorageAvailable(false);
        setStorageNotice('Không thể lưu phiên đăng nhập vào bộ nhớ trình duyệt do quyền truy cập bị chặn. Phiên đang được duy trì trong bộ nhớ tạm.');
      } else {
        setIsStorageAvailable(true);
        setStorageNotice('');
      }

      setCurrentUser(sessionUser);
      return sessionUser;
    }

    const targetEmail = (email || usernameOrEmail || '').trim();
    const res = await loginService({
      email: targetEmail,
      password,
      remember: Boolean(remember)
    });

    if (res.success && res.code === 'TWO_FACTOR_REQUIRED') return res;
    if (!res.success || !res.data?.user || !isValidUserData(res.data.user)) {
      const errMsg = res.message || 'Phản hồi đăng nhập từ máy chủ không hợp lệ.';
      setAuthError(errMsg);
      return {
        ...res,
        success: false,
        code: res.code || 'INVALID_RESPONSE',
        message: errMsg
      };
    }

    activeSeqRef.current++;
    setCurrentUser(res.data.user);
    setIsCheckingSession(false);
    setSessionError(null);
    setAuthError(null);
    return res;
  }, [enableDemoAuth]);

  const register = useCallback(async ({ fullName, email, password, confirmPassword, agreed = true }) => {
    setAuthError(null);
    setStorageNotice('');

    if (enableDemoAuth) {
      if (!fullName || !fullName.trim()) {
        const err = 'Vui lòng nhập họ và tên.';
        setAuthError(err);
        throw new Error(err);
      }

      if (!email || !email.trim()) {
        const err = 'Vui lòng nhập địa chỉ email.';
        setAuthError(err);
        throw new Error(err);
      }

      const cleanEmail = email.trim().toLowerCase();
      if (findDemoAccount(cleanEmail)) {
        const err = 'Tên tài khoản này đã được sử dụng cho tài khoản demo hệ thống. Vui lòng chọn tên khác.';
        setAuthError(err);
        throw new Error(err);
      }

      if (!password || password.length < 8) {
        const err = 'Mật khẩu phải có độ dài tối thiểu 8 ký tự.';
        setAuthError(err);
        throw new Error(err);
      }

      if (password !== confirmPassword) {
        const err = 'Mật khẩu xác nhận không khớp.';
        setAuthError(err);
        throw new Error(err);
      }

      if (!agreed) {
        const err = 'Bạn cần đồng ý với điều khoản mô phỏng demo để tiếp tục.';
        setAuthError(err);
        throw new Error(err);
      }

      const sessionUser = {
        username: cleanEmail,
        name: fullName.trim(),
        role: ROLES.VIEWER,
        owned: [],
        remember: false,
        isDemoRegistered: true
      };

      clearAllAuthStorages();
      safeSetItem('session', STORAGE_KEY_AUTH, JSON.stringify(sessionUser));
      setCurrentUser(sessionUser);
      return sessionUser;
    }

    const res = await registerService({
      fullName: (fullName || '').trim(),
      email: (email || '').trim().toLowerCase(),
      password
    });

    if (!res.success || !res.data?.user || !isValidUserData(res.data.user)) {
      const errMsg = res.message || 'Phản hồi đăng ký từ máy chủ không hợp lệ.';
      setAuthError(errMsg);
      return {
        ...res,
        success: false,
        code: res.code || 'INVALID_RESPONSE',
        message: errMsg
      };
    }

    return res;
  }, [enableDemoAuth]);

  const logout = useCallback(async () => {
    setAuthError(null);

    if (enableDemoAuth) {
      const { localRemoved, sessionRemoved } = clearAllAuthStorages();
      setCurrentUser(null);
      if (!localRemoved && !sessionRemoved) {
        setStorageNotice('Trình duyệt từ chối quyền truy cập bộ nhớ lưu trữ; không thể bảo đảm đã xóa phiên bền vững trên thiết bị.');
      } else if (!localRemoved) {
        setStorageNotice('Đã kết thúc phiên, nhưng không thể xóa dữ liệu trên localStorage do quyền truy cập bị chặn.');
      } else if (!sessionRemoved) {
        setStorageNotice('Đã kết thúc phiên, nhưng không thể xóa dữ liệu trên sessionStorage do quyền truy cập bị chặn.');
      } else {
        setStorageNotice('');
      }
      return { success: true };
    }

    const res = await logoutService();

    if (res.success) {
      activeSeqRef.current++;
      if (safeGetItem('local', STORAGE_KEY_AUTH) !== null) {
        safeRemoveItem('local', STORAGE_KEY_AUTH);
      }
      if (safeGetItem('session', STORAGE_KEY_AUTH) !== null) {
        safeRemoveItem('session', STORAGE_KEY_AUTH);
      }
      setCurrentUser(null);
      setIsCheckingSession(false);
      setSessionError(null);
      return { success: true };
    }

    const errMsg = res.message || 'Không thể xác nhận hủy phiên với máy chủ. Vui lòng thử lại.';
    setAuthError(errMsg);
    return { success: false, message: errMsg };
  }, [enableDemoAuth]);

  const handleUnauthorized = useCallback((targetUserId = null) => {
    const cur = currentUserRef.current;
    if (targetUserId && cur && cur.id !== targetUserId) {
      return;
    }
    activeSeqRef.current++;
    clearAllAuthStorages();
    setCurrentUser(null);
    setIsCheckingSession(false);
    setSessionError(null);
  }, []);

  const updateProfileUser = useCallback((updatedUserData, targetUserId) => {
    if (!updatedUserData || !targetUserId) return;
    setCurrentUser((prev) => {
      if (!prev || prev.id !== targetUserId) {
        return prev;
      }
      return {
        ...prev,
        name: typeof updatedUserData.name === 'string' && updatedUserData.name.trim()
          ? updatedUserData.name.trim()
          : prev.name
      };
    });
  }, []);

  const dismissStorageNotice = useCallback(() => {
    setStorageNotice('');
  }, []);

  const value = {
    currentUser,
    isAuthenticated: Boolean(currentUser),
    isCheckingSession,
    sessionError,
    retryCheckSession: checkSession,
    authError,
    storageNotice,
    isStorageAvailable,
    dismissStorageNotice,
    login,
    register,
    logout,
    checkSession,
    handleUnauthorized,
    updateProfileUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext phải được sử dụng bên trong AuthProvider');
  }
  return context;
}
