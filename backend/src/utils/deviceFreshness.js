/**
 * deviceFreshness.js
 * Quản lý tính tươi (freshness) dùng chung cho backend, tính từ thời điểm observedAt so với hiện tại.
 * Không phụ thuộc vào cờ tĩnh snapshot lưu trong quá khứ.
 */

export const FRESH_SECONDS_THRESHOLD = 15;
export const STALE_SECONDS_THRESHOLD = 60;

/**
 * Đánh giá trạng thái tươi của bản ghi đo đạc
 * @param {Date|string|number} observedAt - Thời điểm ghi nhận của cảm biến
 * @param {boolean} [brokerConnected=true] - Trạng thái kết nối của Gateway MQTT
 * @param {Date} [now=new Date()] - Thời điểm hiện tại (hỗ trợ fake clock khi test)
 * @returns {Object} { status: 'ONLINE'|'STALE'|'OFFLINE', ageSeconds, isOnline, isStale, isOffline }
 */
export function evaluateFreshness(observedAt, brokerConnected = true, now = new Date()) {
  if (!observedAt) {
    return {
      status: 'OFFLINE',
      ageSeconds: null,
      isOnline: false,
      isStale: false,
      isOffline: true
    };
  }

  const obsTime = new Date(observedAt).getTime();
  if (isNaN(obsTime)) {
    return {
      status: 'OFFLINE',
      ageSeconds: null,
      isOnline: false,
      isStale: false,
      isOffline: true
    };
  }

  const nowTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const ageSeconds = Math.max(0, Math.floor((nowTime - obsTime) / 1000));

  if (brokerConnected === false) {
    return {
      status: 'OFFLINE',
      ageSeconds,
      isOnline: false,
      isStale: false,
      isOffline: true
    };
  }

  if (ageSeconds <= FRESH_SECONDS_THRESHOLD) {
    return {
      status: 'ONLINE',
      ageSeconds,
      isOnline: true,
      isStale: false,
      isOffline: false
    };
  }

  if (ageSeconds <= STALE_SECONDS_THRESHOLD) {
    return {
      status: 'STALE',
      ageSeconds,
      isOnline: false,
      isStale: true,
      isOffline: false
    };
  }

  return {
    status: 'OFFLINE',
    ageSeconds,
    isOnline: false,
    isStale: false,
    isOffline: true
  };
}
