import { isIP } from 'node:net';

const ALLOWED_KEYWORDS = new Set(['loopback', 'linklocal', 'uniquelocal']);

/**
 * Phân tích và chuẩn hóa cấu hình TRUST_PROXY:
 * - Không khai báo, rỗng, null, undefined, false, 0 -> false
 * - true hoặc "true" vô điều kiện -> ném Error cấu hình rõ ràng
 * - Số nguyên dương hợp lý (1 đến 10) -> number
 * - Allowlist ("loopback", "linklocal", "uniquelocal", IP, CIDR) -> string hoặc string[]
 * - Chuỗi hoặc CIDR sai -> ném Error cấu hình rõ ràng
 */
export function parseTrustProxyConfig(value) {
  if (value === undefined || value === null || value === false) {
    return false;
  }

  if (value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'true')) {
    throw new Error(
      'Cấu hình TRUST_PROXY=true không được phép vì không an toàn. ' +
      'Vui lòng chỉ định số hop proxy cụ thể (ví dụ: TRUST_PROXY=1) hoặc allowlist IP/CIDR (ví dụ: TRUST_PROXY=loopback).'
    );
  }

  if (typeof value === 'number') {
    if (value === 0) return false;
    if (Number.isInteger(value) && value > 0 && value <= 10) {
      return value;
    }
    throw new Error(`Số hop TRUST_PROXY phải là số nguyên dương từ 1 đến 10. Giá trị nhận được: ${value}`);
  }

  const raw = String(value).trim();
  if (!raw || raw.toLowerCase() === 'false' || raw === '0') {
    return false;
  }

  if (/^\d+$/.test(raw)) {
    const hops = parseInt(raw, 10);
    if (hops > 0 && hops <= 10) {
      return hops;
    }
    throw new Error(`Số hop TRUST_PROXY phải là số nguyên dương từ 1 đến 10. Giá trị nhận được: ${hops}`);
  }

  const tokens = raw.split(',').map(t => t.trim()).filter(Boolean);
  if (tokens.length === 0) {
    return false;
  }

  const result = [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (ALLOWED_KEYWORDS.has(lower)) {
      result.push(lower);
      continue;
    }

    if (isIP(token) !== 0) {
      result.push(token);
      continue;
    }

    const slash = token.indexOf('/');
    if (slash !== -1) {
      const ip = token.slice(0, slash).trim();
      const maskStr = token.slice(slash + 1).trim();
      const ipVer = isIP(ip);
      const maskNum = parseInt(maskStr, 10);
      if (ipVer === 4 && /^\d+$/.test(maskStr) && maskNum >= 0 && maskNum <= 32) {
        result.push(token);
        continue;
      }
      if (ipVer === 6 && /^\d+$/.test(maskStr) && maskNum >= 0 && maskNum <= 128) {
        result.push(token);
        continue;
      }
    }

    throw new Error(
      `Cấu hình TRUST_PROXY không hợp lệ: "${token}". ` +
      'Chỉ chấp nhận số hop (1-10), "loopback", "linklocal", "uniquelocal", hoặc IP/CIDR hợp lệ.'
    );
  }

  return result.length === 1 ? result[0] : result;
}
