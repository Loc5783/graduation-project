export function sessionCookieOptions() {
  const sameSite = process.env.SESSION_COOKIE_SAME_SITE || 'lax';
  if (!['lax', 'strict', 'none'].includes(sameSite)) throw new Error('Invalid SESSION_COOKIE_SAME_SITE');
  const secure = process.env.NODE_ENV === 'production' || process.env.SESSION_COOKIE_SECURE === 'true';
  if (sameSite === 'none' && !secure) throw new Error('Cross-site cookies require HTTPS');
  return { path: '/', httpOnly: true, sameSite, secure };
}
