import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import {
  getMeApi,
  loginApi,
  registerApi,
  logoutApi,
  verifyEmailApi,
  resendVerificationApi,
  cancelRegistrationApi,
  verifyLoginApi,
  recordActivityApi
} from '../api/authApi';
import { setOnUnauthorized } from '../api/client';
import { getServerUrl, setServerUrl, getUserInfo, DEFAULT_SERVER_URL } from '../utils/storage';
import { registerPushNotificationWithServer, unregisterPushOnLogout } from '../services/pushNotificationService';
import { discoverAndSaveServerUrl } from '../services/serverDiscoveryService';

const AuthContext = createContext(null);

// Báo máy chủ người dùng còn thao tác tối đa 1 lần/phút (máy chủ hủy phiên sau 30 phút không dùng).
const ACTIVITY_THROTTLE_MS = 60000;

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [serverUrl, setServerUrlState] = useState(DEFAULT_SERVER_URL);
  const [serverDiscovery, setServerDiscovery] = useState({ status: 'idle', source: null });

  const authSeqRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const seqAtMount = ++authSeqRef.current;

    async function init() {
      try {
        setServerDiscovery({ status: 'searching', source: null });
        const discovery = await discoverAndSaveServerUrl();
        if (!isMountedRef.current || seqAtMount !== authSeqRef.current) return;

        const url = discovery.serverUrl || await getServerUrl();
        if (!isMountedRef.current || seqAtMount !== authSeqRef.current) return;

        setServerUrlState(url);
        setServerDiscovery({
          status: discovery.success ? 'connected' : 'not-found',
          source: discovery.source || null
        });

        const cachedUser = await getUserInfo();
        if (!isMountedRef.current || seqAtMount !== authSeqRef.current) return;
        if (cachedUser) {
          setCurrentUser(cachedUser);
        }

        const res = await getMeApi();
        if (!isMountedRef.current || seqAtMount !== authSeqRef.current) return;

        if (res.success && res.data?.user) {
          setCurrentUser(res.data.user);
          registerPushNotificationWithServer().catch(() => {});
        } else {
          setCurrentUser(null);
        }
      } catch (err) {
        console.warn('Lỗi kiểm tra phiên:', err);
      } finally {
        if (isMountedRef.current && seqAtMount === authSeqRef.current) {
          setIsLoading(false);
        }
      }
    }

    setOnUnauthorized(() => {
      authSeqRef.current += 1;
      if (isMountedRef.current) {
        setCurrentUser(null);
        // Tăng authSeqRef khiến init/login đang chạy bỏ qua setIsLoading(false);
        // không tắt ở đây thì máy mới cài (chưa có phiên, /api/auth/me trả 401) kẹt mãi ở màn hình khởi động.
        setIsLoading(false);
      }
    });

    init();

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const lastActivityRef = useRef(0);
  const markActivity = useCallback(() => {
    const now = Date.now();
    if (now - lastActivityRef.current < ACTIVITY_THROTTLE_MS) return;
    lastActivityRef.current = now;
    recordActivityApi().catch(() => {});
  }, []);

  useEffect(() => {
    if (!currentUser) return undefined;
    markActivity();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') markActivity();
    });
    return () => sub.remove();
  }, [currentUser, markActivity]);

  // Bước 2 của đăng nhập 2 bước: nhập mã 6 số gửi qua email.
  const verifyLogin = useCallback(async ({ challengeId, code }) => {
    const seq = ++authSeqRef.current;
    const res = await verifyLoginApi({ challengeId, code });
    if (seq === authSeqRef.current && isMountedRef.current && res.success && res.data?.user) {
      lastActivityRef.current = Date.now();
      setCurrentUser(res.data.user);
      registerPushNotificationWithServer().catch(() => {});
    }
    return res;
  }, []);

  const login = useCallback(async (credentials) => {
    const seq = ++authSeqRef.current;
    setIsLoading(true);
    try {
      const res = await loginApi(credentials);
      if (seq === authSeqRef.current && res.success && res.data?.user) {
        lastActivityRef.current = Date.now();
        setCurrentUser(res.data.user);
        registerPushNotificationWithServer().catch(() => {});
      }
      return res;
    } finally {
      if (seq === authSeqRef.current && isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const register = useCallback(async (data) => {
    setIsLoading(true);
    try {
      return await registerApi(data);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    authSeqRef.current += 1;
    try {
      await unregisterPushOnLogout().catch(() => {});
      await logoutApi();
    } finally {
      if (isMountedRef.current) {
        setCurrentUser(null);
      }
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const seq = ++authSeqRef.current;
    const response = await getMeApi();
    if (seq === authSeqRef.current && isMountedRef.current && response.success && response.data?.user) {
      setCurrentUser(response.data.user);
    }
    return response;
  }, []);

  const updateServerUrl = useCallback(async (newUrl) => {
    const saved = await setServerUrl(newUrl);
    if (saved && isMountedRef.current) {
      setServerUrlState(saved);
    }
    return saved;
  }, []);

  const currentUserId = currentUser?.id || currentUser?._id || null;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentUserId,
        isAuthenticated: Boolean(currentUser),
        isLoading,
        serverUrl,
        serverDiscovery,
        updateServerUrl,
        login,
        verifyLogin,
        markActivity,
        register,
        verifyEmail: verifyEmailApi,
        resendVerification: resendVerificationApi,
        cancelRegistration: cancelRegistrationApi,
        logout,
        refreshMe
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
