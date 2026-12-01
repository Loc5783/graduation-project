import { useEffect } from 'react';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { apiRequest } from '../../services/authService.js';

export default function IdleSession() {
  const { currentUser, handleUnauthorized } = useAuthContext();
  const userId = currentUser?.id;
  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let timeout = 30 * 60000;
    let lastActivity = Date.now();
    let lastSent = 0;
    let inFlight = false;
    const key = `shp_activity_${userId}`;
    apiRequest('/api/account/security').then(r => {
      if (stopped) return;
      if (r.status === 401) handleUnauthorized(userId);
      if (r.success) { timeout = r.data.idleTimeoutMs; lastActivity = r.data.lastActivityAt || lastActivity; }
    });
    const expire = () => {
      if (Date.now() - lastActivity < timeout) return false;
      void apiRequest('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      handleUnauthorized(userId);
      return true;
    };
    const activity = () => {
      if (stopped || document.visibilityState === 'hidden' || expire()) return;
      lastActivity = Date.now();
      if (inFlight || Date.now() - lastSent < 30000) return;
      inFlight = true; lastSent = Date.now();
      void apiRequest('/api/auth/activity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(r => {
        if (!stopped && r.status === 401) handleUnauthorized(userId);
        if (!stopped && r.success) { try { localStorage.setItem(key, String(r.data.lastActivityAt)); } catch { /* Server still enforces timeout without storage. */ } }
      }).finally(() => { inFlight = false; });
    };
    const sync = e => { if (e.key === key && Number(e.newValue) > lastActivity && Number(e.newValue) <= Date.now()) lastActivity = Number(e.newValue); };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach(name => window.addEventListener(name, activity, { passive: true }));
    window.addEventListener('storage', sync);
    const timer = setInterval(expire, 5000);
    return () => { stopped = true; clearInterval(timer); events.forEach(name => window.removeEventListener(name, activity)); window.removeEventListener('storage', sync); };
  }, [userId, handleUnauthorized]);
  return null;
}
