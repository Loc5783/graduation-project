import { it, expect, vi, afterEach } from 'vitest';
import { loginService } from '../services/authService.js';
afterEach(() => vi.unstubAllGlobals());
it('preserves the 202 challenge without treating it as an authenticated user', async () => {
  const challengeId = 'a'.repeat(64);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 202, json: async () => ({ success: true, code: 'TWO_FACTOR_REQUIRED', data: { challengeId } }) }));
  const result = await loginService({ email: 'test@example.test', password: 'TestPassword1!' });
  expect(result.success).toBe(true);
  expect(result.data.challengeId).toBe(challengeId);
  expect(result.data.user).toBeUndefined();
});
