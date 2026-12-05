export const LIVE_DEVICE_FIELDS = Object.freeze({
  'smart-door-lock': ['doorOpen', 'boltCommand', 'boltCommandCompleted', 'boltFeedbackAvailable', 'forcedOpen', 'heldOpen', 'tamper', 'alarm', 'fingerprintOnline', 'fingerprintBusy', 'fingerprintCount', 'wifiRssi', 'rssi'],
  'window-sensor': ['doorOpen', 'state', 'motion', 'alarm', 'alarmReason', 'rssi', 'wifiRssi'],
  'smart-bin': ['sensorOk', 'distanceCm', 'fillPercent', 'lidOpen', 'mode'],
  'environment-sensor': ['temperature', 'humidity', 'gasRaw', 'alertLevel', 'alertLevelText', 'isWarmingUp', 'buzzerOn', 'sensorOk', 'dhtOk', 'wifiRssi'],
  'smart-plug': ['relay', 'fan', 'auto', 'auto_mode', 'light', 'overload']
});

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
    const data = {};
    if (valid) for (const key of fields) {
      const value = source[key];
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
  const raw = await fetchGatewayJson('/api/devices', { maxBytes: 128000, ...options });
  return normalizeLiveDevices(raw);
}

export async function fetchGatewayHistory(options = {}) {
  const rawHistory = await fetchGatewayJson('/api/history', { maxBytes: 256000, ...options });
  if (!Array.isArray(rawHistory)) throw new Error('INVALID_GATEWAY_RESPONSE');
  return rawHistory;
}
