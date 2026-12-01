import { useState, useEffect, useRef, useCallback } from 'react';
import {
  createNotificationResponseRouter,
  createNotificationSubscriptionGuard,
  resolveAuthTransitionState
} from '../navigation/navigationState';

const NOOP_UNSUBSCRIBE = () => {};

/**
 * Điều phối thông báo đẩy (Cold Start + Foreground/Background Listener + Pending Destination).
 * Đăng ký listener đúng 1 lần theo vòng đời mount và dọn sạch trạng thái khi đăng xuất / đổi tài khoản.
 */
export function useNotificationCoordinator({
  isAuthenticated,
  userId = null,
  onNavigate,
  setupListeners = () => NOOP_UNSUBSCRIBE,
  getInitialResponse = async () => null
}) {
  const [pendingDestination, setPendingDestination] = useState(null);
  const handledNotificationIdsRef = useRef(new Set());
  const isAuthenticatedRef = useRef(isAuthenticated);
  const onNavigateRef = useRef(onNavigate);
  const prevAuthRef = useRef(isAuthenticated);
  const prevUserIdRef = useRef(userId);
  const routerRef = useRef(null);

  const ensureRouter = useCallback(() => {
    if (!routerRef.current) {
      routerRef.current = createNotificationResponseRouter({
        handledIds: handledNotificationIdsRef.current,
        isAuthenticated: () => Boolean(isAuthenticatedRef.current),
        onNavigate: (screen, data) => onNavigateRef.current?.(screen, data),
        onSetPending: (pending) => setPendingDestination(pending)
      });
    }
    return routerRef.current;
  }, []);

  useEffect(() => {
    isAuthenticatedRef.current = isAuthenticated;
    onNavigateRef.current = onNavigate;
  }, [isAuthenticated, onNavigate]);

  const clearPendingAndHistory = useCallback(() => {
    ensureRouter().clearAll();
    setPendingDestination(null);
  }, [ensureRouter]);

  // 1. Kiểm tra Cold Start đúng 1 lần khi app khởi chạy
  useEffect(() => {
    let ignore = false;
    async function checkColdStart() {
      const response = await getInitialResponse();
      if (!ignore && response && response.notification) {
        const notifId = response.notification.request.identifier;
        const data = response.notification.request.content?.data || {};
        const targetScreen = data.screen || 'Alerts';
        ensureRouter().handleIncomingNotification({ notifId, targetScreen, data });
      }
    }
    checkColdStart();
    return () => {
      ignore = true;
    };
  }, [getInitialResponse, ensureRouter]);

  // 2. Đăng ký Notification Listener 1 lần duy nhất; không đăng ký lại khi auth thay đổi
  useEffect(() => {
    const subscriptionGuard = createNotificationSubscriptionGuard();
    subscriptionGuard.attach(setupListeners, (targetScreen, data) => {
      const notifId = data?.incidentId || `${targetScreen}_${Date.now()}`;
      ensureRouter().handleIncomingNotification({ notifId, targetScreen, data });
    });
    return () => {
      subscriptionGuard.detach();
    };
  }, [setupListeners, ensureRouter]);

  // 3. Khi đăng nhập thành công, tiêu thụ pending destination nếu có
  useEffect(() => {
    if (isAuthenticated && pendingDestination) {
      const consumed = ensureRouter().consumePending(pendingDestination);
      if (consumed) {
        Promise.resolve().then(() => setPendingDestination(null));
      }
    }
  }, [isAuthenticated, pendingDestination, ensureRouter]);

  // 4. Dọn sạch hàng đợi và history khi đăng xuất hoặc đổi sang tài khoản khác
  useEffect(() => {
    const transition = resolveAuthTransitionState({
      prevAuthenticated: prevAuthRef.current,
      nextAuthenticated: isAuthenticated,
      prevUserId: prevUserIdRef.current,
      nextUserId: userId
    });
    prevAuthRef.current = isAuthenticated;
    prevUserIdRef.current = userId;

    if (transition.clearPendingNotification) {
      handledNotificationIdsRef.current.clear();
      Promise.resolve().then(() => setPendingDestination(null));
    }
  }, [isAuthenticated, userId]);

  return {
    pendingDestination,
    clearPendingAndHistory
  };
}
