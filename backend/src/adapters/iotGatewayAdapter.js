export const LIVE_DEVICE_FIELDS = Object.freeze({
  'smart-door-lock': ['locked', 'lastEvent', 'doorOpen', 'boltCommand', 'boltCommandCompleted', 'boltFeedbackAvailable', 'forcedOpen', 'heldOpen', 'tamper', 'alarm', 'fingerprintOnline', 'fingerprintBusy', 'fingerprintCount', 'wifiRssi', 'rssi'],
  'window-sensor': ['doorOpen', 'windowOpen', 'state', 'motion', 'alarm', 'alarmReason', 'servo', 'closeFailed', 'alertText', 'rssi', 'wifiRssi'],
  'smart-bin': ['sensorOk', 'distanceCm', 'fillPercent', 'level', 'full'],
  'environment-sensor': ['temperature', 'humidity', 'gasRaw', 'alertLevel', 'alertLevelText', 'isWarmingUp', 'warmupRemainingMs', 'buzzerOn', 'sensorOk', 'dhtOk', 'wifiRssi'],
  'smart-plug': ['relay', 'fan', 'auto', 'auto_mode', 'light', 'overload'],
  // lastText (câu nói nhận dạng được) cố ý không lấy: mọi bản đo được lưu 30 ngày.
  'ai-nha': ['state', 'noiseFloor', 'wifiRssi', 'uptimeMs'],
  fan: ['on', 'mode', 'reason', 'temperature', 'gasRaw', 'sensorOnline', 'wifiRssi', 'uptimeMs'],
  lights: ['rooms', 'wifiRssi', 'uptimeMs']
});

// Trường dạng mảng (không phải số/chuỗi/boolean) cần bộ lọc riêng.
const ARRAY_FIELD_SANITIZERS = Object.freeze({
  rooms(value) {
    if (!Array.isArray(value)) return undefined;
    return value.slice(0, 8).flatMap((room) => {
      if (!room || typeof room !== 'object' || !Number.isInteger(room.index)) return [];
      return [{
        index: room.index,
        id: typeof room.id === 'string' ? room.id.slice(0, 32) : null,
        name: typeof room.name === 'string' ? room.name.slice(0, 40) : null,
        on: room.on === true
      }];
    });
  }
});

/**
 * Nguồn dữ liệu thiết bị thay cho gateway HTTP (ví dụ DeviceHub MQTT trong backend).
 * Khi đã đặt, `fetchGatewayDevices` đọc trực tiếp từ nguồn này thay vì gọi IOT_GATEWAY_URL.
 */
let liveDeviceSource = null;
export function setLiveDeviceSource(source) {
  liveDeviceSource = source && typeof source.allStates === 'function' ? source : null;
}

export function normalizeLiveDevices(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('INVALID_GATEWAY_RESPONSE');
  return Object.entries(LIVE_DEVICE_FIELDS).map(([id, fields]) => {
    const state = raw[id];
    const age = state?.telemetryAgeSeconds;
    const payload = state?.telemetry;
    const source = payload?.data ?? payload;
    const valid = source && typeof source === 'object' && !Array.isArray(source);
    const brokerConnected = state?.brokerConnected === true;
    const status = state?.status;
    const explicitlyOffline = status?.online === false || status?.status === 'offline' || status?.state === 'offline';
    const fresh = Boolean(valid && brokerConnected && state?.fresh === true &&
      typeof age === 'number' && Number.isFinite(age) && age >= 0 && age < 15 && !explicitlyOffline);
    const simulated = payload?.simulated === true;
    const data = {};
    // Khi script giả lập đã dừng, không giữ lại số liệu giả cuối cùng như "dữ liệu cũ".
    if (valid && !(simulated && !fresh)) for (const key of fields) {
      const value = source[key];
      if (Object.hasOwn(ARRAY_FIELD_SANITIZERS, key)) {
        const clean = ARRAY_FIELD_SANITIZERS[key](value);
        if (clean !== undefined) data[key] = clean;
        continue;
      }
      if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value)) ||
        (typeof value === 'string' && value.length <= 160)) data[key] = value;
    }
    return {
      id,
      ...(['window-sensor', 'smart-door-lock', 'environment-sensor'].includes(id) && {
        homeCheckSource: ['empty', 'sample', 'waiting', 'offline'].includes(state?.homeCheckSource)
          ? state.homeCheckSource : 'unknown'
      }),
      brokerConnected,
      fresh,
      // Bản tin từ scripts/simulateEspDevices.js: không phải phần cứng thật.
      simulated,
      sampleAt: Number.isFinite(state?.telemetryReceivedAt) ? state.telemetryReceivedAt : null,
      ageSeconds: typeof age === 'number' && Number.isFinite(age) && age >= 0 ? age : null,
      data: Object.keys(data).length ? data : null
    };
  });
}

async function fetchGatewayJson(path, { fetchImpl = globalThis.fetch, gatewayUrl, timeoutMs = 3500, maxBytes = 128000 } = {}) {
  const baseUrl = gatewayUrl || process.env.IOT_GATEWAY_URL || 'http://127.0.0.1:8001';
  const response = await fetchImpl(new URL(path, baseUrl), {
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'error',
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error('GATEWAY_UNAVAILABLE');
  const text = await response.text();
  if (text.length > maxBytes) throw new Error('INVALID_GATEWAY_RESPONSE');
  return JSON.parse(text);
}

export async function fetchGatewayDevices(options = {}) {
  if (liveDeviceSource) return normalizeLiveDevices(liveDeviceSource.allStates());
  const raw = await fetchGatewayJson('/api/devices', { maxBytes: 128000, ...options });
  return normalizeLiveDevices(raw);
}

export async function fetchGatewayHistory(options = {}) {
  const rawHistory = await fetchGatewayJson('/api/history', { maxBytes: 256000, ...options });
  if (!Array.isArray(rawHistory)) throw new Error('INVALID_GATEWAY_RESPONSE');
  return rawHistory;
}
