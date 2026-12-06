import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { getLiveDevicesApi } from '../api/devicesApi';
import { getNotificationsApi } from '../api/notificationsApi';
import { getHouseModeApi } from '../api/humanCentricApi';
import { useAuth } from './AuthContext';
import { getEnvironmentStatus } from '../utils/environmentStatus';
import { cancelAlarmVibration } from '../utils/alarmVibration';

const DEVICE_LABELS = {
  'environment-sensor': 'Bếp thông minh',
  'smart-door-lock': 'Khóa cửa thông minh',
  'window-sensor': 'Cửa sổ thông minh',
  'smart-bin': 'Thùng rác thông minh'
};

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
  const [testAlert, setTestAlert] = useState(null);
  const [houseMode, setHouseMode] = useState('HOME');
  const [isVibrationEnabled, setIsVibrationEnabled] = useState(true);

  const prevCriticalAlertIdsRef = useRef(new Set());
  const dismissedAlertIdsRef = useRef(new Set());
  const houseModeRef = useRef('HOME');
  const pollingRef = useRef(null);
  const authGenRef = useRef(0);
  const userKeyRef = useRef(userKey);

  const analyzeLiveTelemetry = useCallback((devicesList, activeHouseMode = 'HOME') => {
    if (!Array.isArray(devicesList)) return { alerts: [], gasLevel: 'UNKNOWN' };
    const alerts = [];
    let gasLevel = 'UNKNOWN';
    const isSleep = activeHouseMode === 'SLEEP';
    const isAway = activeHouseMode === 'AWAY';
    const isHome = activeHouseMode === 'HOME';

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
            title: '🚨 Bếp thông minh: Khí gas vượt ngưỡng nguy hiểm!',
            message: `Giá trị cảm biến: ${data.gasRaw ?? 'không rõ'} ADC thô. Kiểm tra khu vực bếp ngay.`,
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        } else if (gasLevel === 'WARNING' && !isSleep) {
          alerts.push({
            id: `gas-warning-${devId}`,
            type: 'gas',
            severity: 'WARNING',
            title: '⚠️ Bếp thông minh: Khí gas vượt ngưỡng cảnh báo',
            message: `Giá trị cảm biến: ${data.gasRaw ?? 'không rõ'} ADC thô. Hãy kiểm tra khu vực bếp.`,
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'smart-door-lock') {
        if (data.forcedOpen || data.tamper || data.vibration || data.alarm) {
          const isVibration = Boolean(data.tamper || data.vibration) && !data.forcedOpen;
          alerts.push({
            id: `door-alarm-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: isVibration
              ? '🚨 CẢNH BÁO RUNG: KHÓA CỬA THÔNG MINH ĐANG RUNG MẠNH!'
              : '🚨 CẢNH BÁO AN NINH: PHÁT HIỆN CẠY CỬA!',
            message: isVibration
              ? 'Khóa cửa thông minh phát hiện rung chấn mạnh hoặc tác động bất thường lên cửa!'
              : 'Khóa cửa thông minh phát hiện lực tác động bất thường hoặc bị cạy mở!',
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        } else if (isAway && data.doorOpen) {
          alerts.push({
            id: `door-away-open-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: '🚨 CHẾ ĐỘ ĐI VẮNG: PHÁT HIỆN CỬA CHÍNH MỞ!',
            message: 'Nhà đang ở chế độ Đi vắng và cửa chính vừa được mở.',
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        } else if (data.heldOpen && !isHome && !isSleep) {
          alerts.push({
            id: `door-held-${devId}`,
            type: 'security',
            severity: isAway ? 'CRITICAL' : 'WARNING',
            title: '⚠️ Cửa chính đang mở quá lâu',
            message: 'Cửa nhà đã mở liên tục vượt quá thời gian an toàn cho phép.',
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'window-sensor') {
        if (data.alarm || data.tamper || data.vibration) {
          const isVibration = Boolean(data.tamper || data.vibration);
          alerts.push({
            id: `window-alarm-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: isVibration
              ? '🚨 CẢNH BÁO RUNG: CỬA SỔ THÔNG MINH ĐANG RUNG!'
              : '🚨 BÁO ĐỘNG CỬA SỔ BỊ CẠY MỞ!',
            message: 'Cửa sổ thông minh phát hiện mở cửa hoặc rung chấn bất thường.',
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        } else if (isAway && (data.doorOpen || data.windowOpen)) {
          alerts.push({
            id: `window-away-open-${devId}`,
            type: 'security',
            severity: 'CRITICAL',
            title: '🚨 CHẾ ĐỘ ĐI VẮNG: CỬA SỔ ĐANG MỞ!',
            message: 'Nhà đang ở chế độ Đi vắng và cảm biến MC-38 phát hiện cửa sổ mở.',
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
            timestamp: new Date()
          });
        }
      }

      if (devId === 'smart-bin') {
        if (typeof data.fillPercent === 'number' && data.fillPercent >= 85 && !isHome && !isSleep) {
          alerts.push({
            id: `bin-full-${devId}`,
            type: 'bin',
            severity: 'WARNING',
            title: '🗑️ Thùng rác đã đầy (>=85%)',
            message: `Mức đầy hiện tại là ${Number(data.fillPercent.toFixed(2))}%. Hãy thu gom rác để giữ vệ sinh.`,
            deviceId: devId,
            deviceName: DEVICE_LABELS[devId] || devId,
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
      const [liveRes, modeRes] = await Promise.all([
        getLiveDevicesApi(),
        getHouseModeApi().catch(() => null)
      ]);
      if (gen !== authGenRef.current || userKeyRef.current !== activeKey) return;

      if (modeRes?.success && modeRes?.data?.currentMode) {
        houseModeRef.current = modeRes.data.currentMode;
        setHouseMode(modeRes.data.currentMode);
      }

      if (liveRes.success && Array.isArray(liveRes.data?.devices)) {
        const { alerts: newAlerts, gasLevel } = analyzeLiveTelemetry(liveRes.data.devices, houseModeRef.current);
        const activeIds = new Set(newAlerts.map((a) => a.id));
        for (const dismissedId of Array.from(dismissedAlertIdsRef.current)) {
          if (!activeIds.has(dismissedId)) {
            dismissedAlertIdsRef.current.delete(dismissedId);
          }
        }
        const visibleAlerts = newAlerts.filter((a) => !dismissedAlertIdsRef.current.has(a.id));

        setAlertState((prev) => ({
          ...(prev.ownerKey === activeKey ? prev : EMPTY_ALERT_STATE),
          ownerKey: activeKey,
          isLiveConnected: true,
          latestGasLevel: gasLevel,
          activeAlerts: visibleAlerts
        }));

        const criticalAlerts = visibleAlerts.filter((a) => a.severity === 'CRITICAL');
        if (criticalAlerts.length > 0 && isVibrationEnabled) {
          const newCriticalKey = criticalAlerts.map((a) => a.type).join('-');
          if (!prevCriticalAlertIdsRef.current.has(newCriticalKey)) {
            prevCriticalAlertIdsRef.current.add(newCriticalKey);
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
    const dismissedIds = dismissedAlertIdsRef.current;
    criticalIds.clear();
    dismissedIds.clear();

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
      dismissedIds.clear();
      setTestAlert(null);
      setAlertState(EMPTY_ALERT_STATE);
    };
  }, [userKey, pollAlerts]);

  const triggerTestAlarm = useCallback(() => {
    setTestAlert({
      id: `test-alarm-${Date.now()}`,
      type: 'security',
      severity: 'CRITICAL',
      isTest: true,
      title: '🚨 THỬ NGHIỆM: KHÓA CỬA THÔNG MINH ĐANG RUNG!',
      message: 'Chế độ thử nghiệm cảnh báo khẩn cấp đang chạy. Máy sẽ rung liên tục cho đến khi bạn bấm tắt.',
      deviceId: 'smart-door-lock',
      deviceName: 'Khóa cửa thông minh (Thử nghiệm)',
      timestamp: new Date()
    });
  }, []);

  const dismissAlert = (alertId) => {
    cancelAlarmVibration();
    if (testAlert && testAlert.id === alertId) {
      setTestAlert(null);
      return;
    }
    dismissedAlertIdsRef.current.add(alertId);
    setAlertState((prev) => ({
      ...prev,
      activeAlerts: prev.activeAlerts.filter((a) => a.id !== alertId)
    }));
  };

  const isScopedToCurrentUser = Boolean(userKey && alertState.ownerKey === userKey);
  const scopedActiveAlerts = isScopedToCurrentUser ? alertState.activeAlerts : [];
  const activeAlerts = testAlert ? [testAlert, ...scopedActiveAlerts] : scopedActiveAlerts;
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
        houseMode,
        isVibrationEnabled,
        setIsVibrationEnabled,
        dismissAlert,
        triggerTestAlarm,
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
