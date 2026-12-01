import { isIP } from 'node:net';

/**
 * Tiện ích trích xuất và che giấu địa chỉ IP (IP Masking)
 * Tuân thủ nguyên tắc Privacy-by-Design của Smart Home Dashboard:
 * - Không tự parse header X-Forwarded-For; tin cậy req.ip theo cấu hình trust proxy của Express.
 * - Mặc định mạng LAN / kết nối trực tiếp không tin proxy (trust proxy = false).
 * - Sử dụng node:net isIP để xác thực địa chỉ IPv4/IPv6; IP sai (vd: 999.999.999.999) trả về 'unknown'.
 * - Chỉ lưu trữ IP đã được mask, tuyệt đối không log IP thô.
 */

/**
 * Trích xuất địa chỉ IP của client từ request Express
 * Lấy IP từ req.ip để Express xử lý proxy chain an toàn theo cấu hình trust proxy.
 * Fallback về socket remoteAddress nếu req.ip chưa được thiết lập.
 */
export function extractClientIp(req) {
  if (!req) return '';
  return req.ip || req.socket?.remoteAddress || '';
}

/**
 * Che giấu địa chỉ IP theo chuẩn bảo vệ quyền riêng tư
 * @param {string} ip Địa chỉ IP thô
 * @returns {string} Địa chỉ IP đã được che giấu
 */
export function maskIp(ip) {
  if (!ip || typeof ip !== 'string') {
    return 'unknown';
  }

  let cleanIp = ip.trim();

  // Xử lý IPv4-mapped IPv6 (ví dụ: ::ffff:192.168.1.55)
  if (cleanIp.startsWith('::ffff:')) {
    const v4Candidate = cleanIp.slice(7);
    if (isIP(v4Candidate) === 4) {
      cleanIp = v4Candidate;
    } else {
      return 'unknown';
    }
  }

  // Xác thực tính hợp lệ của IP bằng node:net isIP
  const ipVersion = isIP(cleanIp);
  if (ipVersion === 0) {
    // Địa chỉ không hợp lệ (ví dụ: 999.999.999.999, invalid-host, ...)
    return 'unknown';
  }

  // Localhost
  if (cleanIp === '127.0.0.1') {
    return '127.0.0.***';
  }
  if (cleanIp === '::1') {
    return '::1';
  }

  // IPv4 hợp lệ: giữ 3 octet đầu (subnet), che octet cuối
  if (ipVersion === 4) {
    const parts = cleanIp.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  }

  // IPv6 hợp lệ: giữ 2 hextet đầu đại diện prefix mạng, che phần host interface
  if (ipVersion === 6) {
    const parts = cleanIp.split(':').filter(Boolean);
    if (parts.length >= 2) {
      const prefix = parts.slice(0, 2).join(':');
      return `${prefix}:****:****`;
    }
    return '::****';
  }

  return 'unknown';
}
