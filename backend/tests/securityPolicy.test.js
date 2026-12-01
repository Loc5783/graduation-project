import { it, expect, afterEach, vi } from 'vitest';
import { sessionCookieOptions } from '../src/config/sessionCookie.js';
import { idleTimeoutMs } from '../src/services/securityPolicy.js';
afterEach(() => vi.unstubAllEnvs());
it('requires HTTPS for cross-site session cookies', () => {
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('SESSION_COOKIE_SAME_SITE', 'none');
  vi.stubEnv('SESSION_COOKIE_SECURE', 'false');
  expect(() => sessionCookieOptions()).toThrow('HTTPS');
  vi.stubEnv('SESSION_COOKIE_SECURE', 'true');
  expect(sessionCookieOptions()).toMatchObject({ secure: true, httpOnly: true, sameSite: 'none' });
});
it('rejects invalid inactivity settings', () => {
  for (const value of ['0', '-1', 'NaN', '9999', '1.5']) {
    vi.stubEnv('SESSION_IDLE_MINUTES', value);
    expect(() => idleTimeoutMs()).toThrow();
  }
  vi.stubEnv('SESSION_IDLE_MINUTES', '30');
  expect(idleTimeoutMs()).toBe(1800000);
});
