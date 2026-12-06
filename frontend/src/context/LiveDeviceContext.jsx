import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuthContext } from './AuthContext.jsx';
import { apiRequest, isPreviewMode } from '../services/authService.js';

const EMPTY = { devices: [], loading: false, error: false, receivedAt: null };
const POLL_MS = 1500;
const MAX_TRANSIENT_FAILURES = 3;
function sameReading(a,b) { return a && a.sampleAt === b.sampleAt && JSON.stringify(a.data) === JSON.stringify(b.data); }
export const LiveDeviceContext = createContext({ ...EMPTY, refresh: () => {} });
export const useLiveDevices = () => useContext(LiveDeviceContext);

export function LiveDeviceProvider({ children }) {
  const { currentUser, handleUnauthorized } = useAuthContext();
  const userId = currentUser?.id;
  const [snapshot, setSnapshot] = useState({ ...EMPTY, userId: null });
  const [now, setNow] = useState(Date.now());
  // Cho phép tải lại ngay (ví dụ vừa gửi lệnh) thay vì chờ vòng hỏi kế tiếp.
  const pollNowRef = useRef(() => {});

  useEffect(() => {
    if (!userId || isPreviewMode()) return;
    let active = true;
    let timer;
    let inFlight = false;
    let again = false;
    let consecutiveFailures = 0;
    const controller = new AbortController();
    setSnapshot({ ...EMPTY, userId, loading: true });
    const poll = async () => {
      if (inFlight) { again = true; return; }
      inFlight = true;
      clearTimeout(timer);
      try {
        const res = await apiRequest('/api/live-devices', { signal: controller.signal });
        if (!active) return;
        if (res.status === 401) { handleUnauthorized(userId); return; }
        const devices = res.data?.devices;
        if (!res.success || !Array.isArray(devices) || !devices.every(d => d && typeof d.id === 'string' &&
          typeof d.fresh === 'boolean' && typeof d.brokerConnected === 'boolean' &&
          (d.ageSeconds === null || (typeof d.ageSeconds === 'number' && Number.isFinite(d.ageSeconds) && d.ageSeconds >= 0)) &&
          (d.data === null || (typeof d.data === 'object' && !Array.isArray(d.data))))) {
          consecutiveFailures += 1;
          if (consecutiveFailures >= MAX_TRANSIENT_FAILURES) {
            setSnapshot(prev => ({ ...prev, loading: false, error: true }));
          }
        } else {
          consecutiveFailures = 0;
          setSnapshot(prev => ({ userId, devices: devices.map(d => {const old=prev.userId===userId ? prev.devices.find(x=>x.id===d.id) : null; return sameReading(old,d) ? {...d,data:old.data} : d;}), receivedAt: Date.now(), loading: false, error: false }));
        }
      } catch {
        if (active) {
          consecutiveFailures += 1;
          if (consecutiveFailures >= MAX_TRANSIENT_FAILURES) {
            setSnapshot(prev => ({ ...prev, loading: false, error: true }));
          }
        }
      } finally {
        inFlight = false;
      }
      if (!active) return;
      if (again) { again = false; void poll(); return; }
      // Tab ẩn thì hỏi thưa hơn; quay lại tab sẽ tải ngay.
      timer = setTimeout(poll, document.visibilityState === 'hidden' ? POLL_MS * 5 : POLL_MS);
    };
    pollNowRef.current = () => { if (active) void poll(); };
    const onVisible = () => { if (document.visibilityState === 'visible') void poll(); };
    document.addEventListener('visibilitychange', onVisible);
    void poll();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      pollNowRef.current = () => {};
      controller.abort();
      clearTimeout(timer);
      clearInterval(clock);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, handleUnauthorized]);

  const refresh = useCallback(() => pollNowRef.current(), []);
  const current = snapshot.userId === userId && userId && !isPreviewMode() ? snapshot : EMPTY;
  const elapsed = current.receivedAt ? Math.max(0, (now - current.receivedAt) / 1000) : 0;
  const devices = current.devices.map(d => ({ ...d,
    brokerConnected: !current.error && elapsed < 15 && d.brokerConnected,
    ageSeconds: d.ageSeconds === null ? null : Number((d.ageSeconds + elapsed).toFixed(2)),
    fresh: !current.error && d.fresh && d.ageSeconds !== null && d.ageSeconds + elapsed < 15
  }));
  return <LiveDeviceContext.Provider value={{ ...current, devices, refresh }}>{children}</LiveDeviceContext.Provider>;
}
