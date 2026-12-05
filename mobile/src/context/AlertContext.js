import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { Vibration, Platform } from 'react-native';
import { getLiveDevicesApi } from '../api/devicesApi';
import { getNotificationsApi } from '../api/notificationsApi';
import { useAuth } from './AuthContext';
import { getEnvironmentStatus } from '../utils/environmentStatus';

const AlertContext = createContext(null);

const EMPTY_ALERT_STATE = {
  ownerKey: null,
  activeAlerts: [],
  latestGasLevel: 'UNKNOWN',
  unreadNotificationsCount: 0,
  notifications: [],
  notificationsError: null,
  isLiveConnected: false
};

export function AlertProvider({ children }) {
  const { isAuthenticated, currentUser } = useAuth();
  const userKey = isAuthenticated ? (currentUser?.id || currentUser?._id || '__authenticated__') : null;

  const [alertState, setAlertState] = useState(EMPTY_ALERT_STATE);
  const [isVibrationEnabled, setIsVibrationEnabled] = useState(true);

  const prevCriticalAlertIdsRef = useRef(new Set());
  const pollingRef = useRef(null);
  const authGenRef = useRef(0);
  const userKeyRef = useRef(userKey);

  const analyzeLiveTelemetry = useCallback((devicesList) => {
    if (!Array.isArray(devicesList)) return { alerts: [], gasLevel: 'UNKNOWN' };
    const alerts = [];
    let gasLevel = 'UNKNOWN';

    for (const dev of devicesList) {
      const data = dev.data || {};
      const devId = dev.id;

      if (devId === 'environment-sensor') {
        gasLevel = getEnvironmentStatus(dev).code;

        if (gasLevel === 'DANGER') {
          alerts.push({
            id: `gas-danger-${devId}`,
            type: 'gas',
            severity: 'CRITICAL',
            title: '🚨 Cảm biến gas vượt ngưỡng nguy hiểm',
            message: `Giá trị cảm biến: ${data.gasRaw ?? 'không rõ'} ADC thô. Kiểm tra khu vực và cảm biến.`,
            deviceId: devId,
            timestamp: new Date()
          });
        } else if (gasLevel === 'WARNING') {
          alerts.push({
            id: `gas-warning-${devId}`,
            type: 'gas',
            severity: 'WARNING',
            title: '⚠️ Cảm biến gas vượt ngưỡng cảnh báo',
            message: `Giá trị cảm biến: ${data.gasRaw ?? 'không rõ'} ADC thô. Hãy kiểm tra khu vực.`,
            deviceId: devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'smart-door-lock') {
        if (data.forcedOpen || data.alarm) {
          alerts.push({
            id: `door-alarm-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: '🚨 CẢNH BÁO AN NINH: PHÁT HIỆN CẠY CỬA!',
            message: 'Khóa cửa thông minh phát hiện lực tác động bất thường hoặc bị cạy mở!',
            deviceId: devId,
            timestamp: new Date()
          });
        } else if (data.heldOpen) {
          alerts.push({
            id: `door-held-${devId}`,
            type: 'security',
            severity: 'WARNING',
            title: '⚠️ Cửa chính đang mở quá lâu',
            message: 'Cửa nhà đã mở liên tục vượt quá thời gian an toàn cho phép.',
            deviceId: devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'window-sensor') {
        if (data.alarm) {
          alerts.push({
            id: `window-alarm-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: '🚨 BÁO ĐỘNG CỬA SỔ BỊ CẠY MỞ!',
            message: 'Cửa sổ thông minh phát hiện mở cửa hoặc rung chấn bất thường.',
            deviceId: devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'smart-plug') {
        if (data.isOverloaded) {
          alerts.push({
            id: `plug-overload-${devId}`,
            type: 'power',
            severity: 'CRITICAL',
            title: '🔥 NGUY HIỂM: QUÁ TẢI ĐIỆN Ổ CẮM!',
            message: 'Dòng điện vượt ngưỡng an toàn. Rơ-le đã tự động ngắt nguồn để chống cháy nổ.',
            deviceId: devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'smart-bin') {
        if (typeof data.fillPercent === 'number' && data.fillPercent >= 90) {
          alerts.push({
            id: `bin-full-${devId}`,
            type: 'bin',
            severity: 'WARNING',
            title: '🗑️ Thùng rác đã đầy (>90%)',
            message: `Mức đầy hiện tại là ${data.fillPercent}%. Hãy thu gom rác để giữ vệ sinh.`,
            deviceId: devId,
            timestamp: new Date()
          });
        }
      }
    }

    return { alerts, gasLevel };
  }, []);

  const pollAlerts = useCallback(async () => {
    const activeKey = userKeyRef.current;
    if (!activeKey) return;
    const gen = authGenRef.current;

    try {
      const liveRes = await getLiveDevicesApi();
      if (gen !== authGenRef.current || userKeyRef.current !== activeKey) return;

      if (liveRes.success && Array.isArray(liveRes.data?.devices)) {
        const { alerts: newAlerts, gasLevel } = analyzeLiveTelemetry(liveRes.data.devices);
        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          isLiveConnected: true,
          latestGasLevel: gasLevel,
          activeAlerts: newAlerts
        }));

        const criticalAlerts = newAlerts.filter((a) => a.severity === 'CRITICAL');
        if (criticalAlerts.length > 0 && isVibrationEnabled) {
          const newCriticalKey = criticalAlerts.map((a) => a.type).join('-');
          if (!prevCriticalAlertIdsRef.current.has(newCriticalKey)) {
            prevCriticalAlertIdsRef.current.add(newCriticalKey);
            if (Platform.OS !== 'web') {
              Vibration.vibrate([0, 500, 200, 500]);
            }
          }
        } else if (criticalAlerts.length === 0) {
          prevCriticalAlertIdsRef.current.clear();
        }
      } else {
        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          isLiveConnected: false,
          latestGasLevel: 'UNKNOWN'
        }));
      }

      const notifRes = await getNotificationsApi({ limit: 50 });
      if (gen !== authGenRef.current || userKeyRef.current !== activeKey) return;

      if (notifRes.success && Array.isArray(notifRes.data?.items) && typeof notifRes.data?.unreadCount === 'number') {
        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          notifications: notifRes.data.items,
          unreadNotificationsCount: notifRes.data.unreadCount,
          notificationsError: null
        }));
      } else {
        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          notificationsError: notifRes.message || 'Không tải được thông báo.'
        }));
      }
    } catch {
      if (gen === authGenRef.current && userKeyRef.current === activeKey) {
        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          isLiveConnected: false,
          latestGasLevel: 'UNKNOWN'
        }));
      }
    }
  }, [isVibrationEnabled, analyzeLiveTelemetry]);

  useEffect(() => {
    authGenRef.current += 1;
    userKeyRef.current = userKey;
    const criticalIds = prevCriticalAlertIdsRef.current;
    criticalIds.clear();

    if (!userKey) {
      return () => {
        authGenRef.current += 1;
      };
    }

    let isMounted = true;
    async function startPolling() {
      await pollAlerts();
    }
    startPolling();

    pollingRef.current = setInterval(() => {
      if (isMounted) {
        pollAlerts();
      }
    }, 2500);

    return () => {
      isMounted = false;
      authGenRef.current += 1;
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      criticalIds.clear();
      setAlertState(EMPTY_ALERT_STATE);
    };
  }, [userKey, pollAlerts]);

  const dismissAlert = (alertId) => {
    setAlertState((prev) => ({
      ...prev,
      activeAlerts: prev.activeAlerts.filter((a) => a.id !== alertId)
    }));
  };

  const isScopedToCurrentUser = Boolean(userKey && alertState.ownerKey === userKey);
  const activeAlerts = isScopedToCurrentUser ? alertState.activeAlerts : [];
  const criticalCount = activeAlerts.filter((a) => a.severity === 'CRITICAL').length;
  const warningCount = activeAlerts.filter((a) => a.severity === 'WARNING').length;

  const refreshNotifications = useCallback(async () => {
    const activeKey = userKeyRef.current;
    if (!activeKey) return { success: false, code: 'NOT_AUTHENTICATED' };
    const gen = authGenRef.current;

    const result = await getNotificationsApi({ limit: 50 });
    if (gen !== authGenRef.current || userKeyRef.current !== activeKey) {
      return result;
    }

    if (result.success && Array.isArray(result.data?.items) && typeof result.data?.unreadCount === 'number') {
      setAlertState((prev) => ({
        ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
        ownerKey: activeKey,
        notifications: result.data.items,
        unreadNotificationsCount: result.data.unreadCount,
        notificationsError: null
      }));
    } else {
      setAlertState((prev) => ({
        ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
        ownerKey: activeKey,
        notificationsError: result.message || 'Không tải được thông báo.'
      }));
    }
    return result;
  }, []);

  return (
    <AlertContext.Provider
      value={{
        activeAlerts,
        criticalCount,
        warningCount,
        latestGasLevel: isScopedToCurrentUser ? alertState.latestGasLevel : 'UNKNOWN',
        unreadNotificationsCount: isScopedToCurrentUser ? alertState.unreadNotificationsCount : 0,
        notifications: isScopedToCurrentUser ? alertState.notifications : [],
        notificationsError: isScopedToCurrentUser ? alertState.notificationsError : null,
        refreshNotifications,
        isLiveConnected: isScopedToCurrentUser ? alertState.isLiveConnected : false,
        isVibrationEnabled,
        setIsVibrationEnabled,
        dismissAlert,
        refreshAlerts: pollAlerts
      }}
    >
      {children}
    </AlertContext.Provider>
  );
}

export function useAlerts() {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAlerts must be used within an AlertProvider');
  return ctx;
}
