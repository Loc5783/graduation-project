// Prefix dangerous spreadsheet formulae, including values with leading whitespace.
export function csvCell(value) {
  const raw = value == null ? '' : String(value);
  const safe = /^[\s\uFEFF]*[=+\-@\t\r]/u.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function maskEmail(email) {
  if (!email || typeof email !== 'string') return '***@***.***';
  const parts = email.trim().split('@');
  if (parts.length !== 2) return '***@***.***';
  const [user, domain] = parts;
  const visibleLen = Math.min(2, Math.max(1, Math.floor(user.length / 2)));
  return `${user.slice(0, visibleLen)}***@${domain}`;
}

export function maskName(name) {
  if (!name || typeof name !== 'string') return 'Chủ tài khoản';
  const parts = name.trim().split(/\s+/);
  return parts.map(p => (p.length > 0 ? `${p[0]}***` : '***')).join(' ');
}
