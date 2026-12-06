import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  getMyDevicesApi,
  getLiveDevicesApi,
  togglePlugRelayApi,
  resetPlugOverloadApi,
  claimDeviceApi,
  updateDeviceApi,
  unclaimDeviceApi,
  sendDeviceCommandApi
} from '../api/devicesApi';
import { useAuth } from './AuthContext';

const DevicesContext = createContext(null);

export function DevicesProvider({ children }) {
  const { isAuthenticated, currentUser } = useAuth();
  const userKey = isAuthenticated ? (currentUser?.id || currentUser?._id || '__authenticated__') : null;

  const [store, setStore] = useState({ ownerKey: null, devices: [], liveData: {} });
  const [refreshing, setRefreshing] = useState(false);
  const [liveError, setLiveError] = useState(false);

  const authGenRef = useRef(0);
  const userKeyRef = useRef(userKey);

  const refreshDevices = useCallback(async () => {
    const activeKey = userKeyRef.current;
    if (!activeKey) return;
    const gen = authGenRef.current;
    try {
      const res = await getMyDevicesApi();
      if (gen !== authGenRef.current || userKeyRef.current !== activeKey) return;
      if (res.success && Array.isArray(res.data?.devices)) {
        const rawDevices = res.data.devices.filter((d) => d.id !== 'smart-plug');
        const ids = new Set(rawDevices.map((d) => d.id));
        const normalizedDevices = rawDevices.filter((d) => {
          if (d.id === 'fan' && ids.has('environment-sensor')) return false;
          if (d.id === 'smart-speaker' && ids.has('ai-nha')) return false;
          return true;
        });
        setStore((prev) => ({
          ownerKey: activeKey,
          devices: normalizedDevices,
          liveData: prev.ownerKey === activeKey ? prev.liveData : {}
        }));
      }
    } catch (err) {
      console.warn('Lỗi tải danh sách thiết bị:', err);
    }
  }, []);

  const refreshLiveData = useCallback(async () => {
    const activeKey = userKeyRef.current;
    if (!activeKey) return;
    const gen = authGenRef.current;
    try {
      const res = await getLiveDevicesApi();
      if (gen !== authGenRef.current || userKeyRef.current !== activeKey) return;
      setLiveError(!res.success);
      if (res.success && Array.isArray(res.data?.devices)) {
        const map = {};
        res.data.devices.forEach((d) => {
          map[d.id] = {
            brokerConnected: d.brokerConnected,
            fresh: d.fresh,
            sampleAt: d.sampleAt ?? null,
            telemetryAgeSeconds: d.telemetryAgeSeconds ?? d.ageSeconds,
            ageSeconds: d.ageSeconds,
            homeCheckSource: d.homeCheckSource,
            awaitingNewReading: d.awaitingNewReading === true,
            collectionEnabled: d.collectionEnabled,
            hasData: Boolean(d.data),
            data: d.data || {}
          };
        });
        setStore((prev) => ({
          ownerKey: activeKey,
          devices: prev.ownerKey === activeKey ? prev.devices : [],
          liveData: map
        }));
      }
    } catch (err) {
      setLiveError(true);
      console.warn('Lỗi tải telemetry:', err);
    }
  }, []);

  const reloadAll = useCallback(async () => {
    if (!userKeyRef.current) return;
    setRefreshing(true);
    try {
      await Promise.all([refreshDevices(), refreshLiveData()]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshDevices, refreshLiveData]);

  useEffect(() => {
    authGenRef.current += 1;
    userKeyRef.current = userKey;

    if (!userKey) {
      return () => {
        authGenRef.current += 1;
      };
    }

    let isMounted = true;
    const gen = authGenRef.current;

    async function initLoad() {
      setRefreshing(true);
      await Promise.all([refreshDevices(), refreshLiveData()]);
      if (isMounted && gen === authGenRef.current) {
        setRefreshing(false);
      }
    }
    initLoad();

    const liveInterval = setInterval(refreshLiveData, 1500);
    const devInterval = setInterval(refreshDevices, 5000);
    return () => {
      isMounted = false;
      authGenRef.current += 1;
      clearInterval(liveInterval);
      clearInterval(devInterval);
      setRefreshing(false);
      setStore({ ownerKey: null, devices: [], liveData: {} });
    };
  }, [userKey, refreshDevices, refreshLiveData]);

  const togglePlug = async (state) => {
    const res = await togglePlugRelayApi(state);
    if (res.success) {
      await refreshLiveData();
    }
    return res;
  };

  const resetPlugOverload = async () => {
    const res = await resetPlugOverloadApi();
    if (res.success) {
      await refreshLiveData();
    }
    return res;
  };

  const sendDeviceCommand = async (deviceId, command) => {
    const res = await sendDeviceCommandApi(deviceId, command);
    if (res.success) {
      // ESP gửi telemetry ngay sau khi chạy lệnh; đợi một nhịp rồi tải lại trạng thái.
      setTimeout(refreshLiveData, 600);
    }
    return res;
  };

  const claimDevice = async ({ code, pairingSecret }) => {
    const res = await claimDeviceApi({ code, pairingSecret });
    if (res.success) {
      await reloadAll();
    }
    return res;
  };

  const updateDeviceName = async (deviceId, customName) => {
    const res = await updateDeviceApi(deviceId, { customName });
    if (res.success) {
      await refreshDevices();
    }
    return res;
  };

  const unclaimDevice = async (deviceId) => {
    const res = await unclaimDeviceApi(deviceId);
    if (res.success) {
      await reloadAll();
    }
    return res;
  };

  const isScopedToCurrentUser = Boolean(userKey && store.ownerKey === userKey);
  const scopedDevices = isScopedToCurrentUser ? store.devices : [];
  const scopedLiveData = isScopedToCurrentUser ? store.liveData : {};

  return (
    <DevicesContext.Provider
      value={{
        devices: scopedDevices,
        liveData: scopedLiveData,
        liveError: isScopedToCurrentUser && liveError,
        loading: Boolean(userKey) && refreshing && scopedDevices.length === 0,
        refreshing: Boolean(userKey) && refreshing,
        reloadAll,
        togglePlug,
        resetPlugOverload,
        sendDeviceCommand,
        claimDevice,
        updateDeviceName,
        unclaimDevice
      }}
    >
      {children}
    </DevicesContext.Provider>
  );
}

export function useDevices() {
  const ctx = useContext(DevicesContext);
  if (!ctx) throw new Error('useDevices must be used within a DevicesProvider');
  return ctx;
}
