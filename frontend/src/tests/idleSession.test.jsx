import { it, expect, vi, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
const { apiRequest, handleUnauthorized } = vi.hoisted(() => ({ apiRequest: vi.fn(), handleUnauthorized: vi.fn() }));
vi.mock('../services/authService.js', () => ({ apiRequest }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuthContext: () => ({ currentUser: { id: 'user-1' }, handleUnauthorized }) }));
import IdleSession from '../shared/components/IdleSession.jsx';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, host;
afterEach(async () => { if (root) await act(async () => root.unmount()); host?.remove(); vi.useRealTimers(); vi.resetAllMocks(); });
it('background time does not renew activity and idle expiry clears authentication', async () => {
  vi.useFakeTimers();
  apiRequest.mockImplementation(async url => url === '/api/account/security'
    ? { success: true, data: { idleTimeoutMs: 300000, lastActivityAt: Date.now() } }
    : { success: true });
  host = document.createElement('div'); root = createRoot(host);
  await act(async () => root.render(<IdleSession />));
  await act(async () => vi.advanceTimersByTimeAsync(300000));
  expect(apiRequest.mock.calls.some(([url]) => url === '/api/auth/activity')).toBe(false);
  expect(apiRequest.mock.calls.some(([url]) => url === '/api/auth/logout')).toBe(true);
  expect(handleUnauthorized).toHaveBeenCalledWith('user-1');
});
