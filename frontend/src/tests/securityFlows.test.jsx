import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
const { apiRequest, checkSession } = vi.hoisted(() => ({ apiRequest: vi.fn(), checkSession: vi.fn() }));
vi.mock('../context/LanguageContext.jsx', () => ({ useLanguage: () => ({ lang: 'vi' }) }));
vi.mock('../services/authService.js', () => ({ apiRequest }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuthContext: () => ({ checkSession }) }));
import SecurityCode from '../pages/SecurityCode.jsx';
import AdditionalSecurity from '../pages/Settings/AdditionalSecurity.jsx';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root, host;
async function render(element, entry) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => root.render(<MemoryRouter initialEntries={[entry]}>{element}</MemoryRouter>));
}
afterEach(async () => { if (root) await act(async () => root.unmount()); host?.remove(); vi.resetAllMocks(); });
describe('Security forms', () => {
  it('does not allow a second-factor submit without a pending login', async () => {
    await render(<SecurityCode />, '/verify-login');
    expect(host.querySelector('form')).toBeNull();
    expect(apiRequest).not.toHaveBeenCalled();
  });
  it('keeps rejected codes visible and does not authenticate', async () => {
    apiRequest.mockResolvedValue({ success: false, message: 'Mã hết hạn.' });
    await render(<SecurityCode />, { pathname: '/verify-login', state: { challengeId: 'test-id' } });
    await act(async () => Simulate.change(host.querySelector('input'), { target: { value: '123456' } }));
    await act(async () => Simulate.submit(host.querySelector('form')));
    expect(host.textContent).toContain('Mã hết hạn.');
    expect(checkSession).not.toHaveBeenCalled();
    expect(JSON.parse(apiRequest.mock.calls[0][1].body).challengeId).toBe('test-id');
  });
  it('requests recovery before asking for a new password', async () => {
    apiRequest.mockResolvedValue({ success: true, message: 'Đã nhận yêu cầu.', data: { challengeId: 'reset-id' } });
    await render(<SecurityCode />, '/forgot-password');
    expect(host.querySelector('input[type="password"]')).toBeNull();
    await act(async () => Simulate.change(host.querySelector('input'), { target: { value: 'test@example.test' } }));
    await act(async () => Simulate.submit(host.querySelector('form')));
    expect(apiRequest.mock.calls[0][0]).toBe('/api/auth/forgot-password');
    expect(host.querySelector('input[type="password"]')).not.toBeNull();
  });
  it('does not offer disabling required two-factor verification', async () => {
    apiRequest.mockResolvedValue({ success: true, data: { twoFactorRequired: true, twoFactorEnabled: true, idleTimeoutMs: 1800000 } });
    await render(<AdditionalSecurity />, '/settings/security');
    expect(host.querySelector('form')).toBeNull();
    expect(host.textContent).toContain('30 phút');
  });
});
