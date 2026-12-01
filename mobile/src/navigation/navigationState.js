/**
 * Ánh xạ đích thông báo đẩy thành màn hình điều hướng hợp lệ trên Mobile.
 */
export function normalizeNotificationTarget(targetScreen, data = {}) {
  const screenKey = String(targetScreen || '').toLowerCase();
  if (screenKey === 'alerts') return 'alerts';
  if (screenKey === 'notifications') return 'notifications';
  if (screenKey === 'settings') return 'settings';
  if (screenKey === 'devicedetail' || screenKey === 'device-detail') {
    return data?.deviceId ? 'alerts' : 'alerts';
  }
  return 'alerts';
}

/**
 * Quyết định xóa trạng thái phiên khi người dùng đăng xuất hoặc đổi tài khoản.
 * Khi đang chưa đăng nhập mà mới mở Register/Login thì giữ nguyên currentScreen và verificationEmail.
 */
export function resolveAuthTransitionState({
  prevAuthenticated,
  nextAuthenticated,
  prevUserId = null,
  nextUserId = null
}) {
  const didLogout = Boolean(prevAuthenticated) && !nextAuthenticated;
  const didSwitchAccount =
    Boolean(prevAuthenticated) &&
    Boolean(nextAuthenticated) &&
    Boolean(prevUserId) &&
    Boolean(nextUserId) &&
    String(prevUserId) !== String(nextUserId);

  if (didLogout || didSwitchAccount) {
    return {
      shouldReset: true,
      nextScreen: 'dashboard',
      nextSelectedDevice: null,
      nextVerificationEmail: '',
      clearPendingNotification: true
    };
  }

  return {
    shouldReset: false,
    clearPendingNotification: false
  };
}

/**
 * Tạo bộ xử lý điều phối notification response (cold start + listener + pending destination).
 */
export function createNotificationResponseRouter({
  handledIds = new Set(),
  isAuthenticated = () => false,
  onNavigate = () => {},
  onSetPending = () => {}
}) {
  return {
    handleIncomingNotification({ notifId, targetScreen, data = {} }) {
      const resolvedId = notifId || `${targetScreen}_${Date.now()}`;
      if (handledIds.has(resolvedId)) {
        return { handled: false, reason: 'DUPLICATE' };
      }
      handledIds.add(resolvedId);

      const destinationScreen = normalizeNotificationTarget(targetScreen, data);
      if (isAuthenticated()) {
        onNavigate(destinationScreen, data);
        return { handled: true, immediate: true, target: destinationScreen };
      }

      onSetPending({ target: destinationScreen, data });
      return { handled: true, immediate: false, target: destinationScreen };
    },
    consumePending(pendingDestination) {
      if (!isAuthenticated() || !pendingDestination) {
        return false;
      }
      const destinationScreen = normalizeNotificationTarget(pendingDestination.target, pendingDestination.data);
      onNavigate(destinationScreen, pendingDestination.data);
      return true;
    },
    clearAll() {
      handledIds.clear();
    }
  };
}

/**
 * Bảo đảm chỉ tồn tại một listener hoạt động tại một thời điểm và hủy đăng ký idempotent.
 */
export function createNotificationSubscriptionGuard() {
  let activeUnsubscribe = null;
  let active = false;

  return {
    attach(setupListeners, onEvent) {
      if (active) return false;
      active = true;
      const unsub = setupListeners(onEvent);
      activeUnsubscribe = typeof unsub === 'function' ? unsub : () => {};
      return true;
    },
    detach() {
      if (!active) return false;
      const unsub = activeUnsubscribe;
      activeUnsubscribe = null;
      active = false;
      if (typeof unsub === 'function') {
        unsub();
      }
      return true;
    },
    isActive() {
      return active;
    }
  };
}
