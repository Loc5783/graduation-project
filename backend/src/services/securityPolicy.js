export function idleTimeoutMs() {
  const minutes = Number(process.env.SESSION_IDLE_MINUTES || 30);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 120) throw new Error('SESSION_IDLE_MINUTES must be 5–120');
  return minutes * 60000;
}

export function requiredTwoFactor() {
  return process.env.REQUIRE_EMAIL_2FA === 'true';
}

export function versionFilter(version) {
  return version > 0 ? { authVersion: version } : { $or: [{ authVersion: 0 }, { authVersion: null }] };
}
