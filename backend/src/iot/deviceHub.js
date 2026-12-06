import { randomUUID } from 'node:crypto';
import mqtt from 'mqtt';
import { isAllowedDeviceCommand } from './deviceCommands.js';

export const HUB_TOPICS = Object.freeze(['home/+/status', 'home/+/telemetry', 'home/+/alert', 'home/+/ack']);
export const FRESH_WINDOW_MS = 15000;

const DEVICE_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MESSAGE_KINDS = new Set(['status', 'telemetry', 'alert', 'ack']);
const MAX_DEVICES = 32;
const MAX_PAYLOAD_BYTES = 8192;
// Giống iot/gateway/bridge.py: Kiểm tra nhà chỉ kết luận từ số đo mới thật, không từ bản tin giữ lại.
const HOME_CHECK_DEVICES = new Set(['window-sensor', 'smart-door-lock', 'environment-sensor']);

/**
 * Bridge MQTT chung: nghe mọi ESP trên `home/<deviceId>/<kind>`, giữ bản tin mới nhất
 * của từng loại kèm thời điểm nhận, và gửi lệnh ra `home/<deviceId>/command`.
 *
 * `allStates()` trả về đúng định dạng `/api/devices` của gateway Python cũ, nên
 * `normalizeLiveDevices` (và cả `/api/live-devices`, bộ ghi lịch sử, cảnh báo) dùng lại được.
 */
export function createDeviceHub({
  env = process.env,
  connect = mqtt.connect,
  logger = console,
  now = () => Date.now()
} = {}) {
  const devices = new Map();
  const homeSources = new Map();
  let client = null;
  let connected = false;
  let stopped = false;

  function ingest(topic, payload, { retain = false } = {}) {
    const parts = topic.split('/');
    if (parts.length !== 3 || parts[0] !== 'home' || !MESSAGE_KINDS.has(parts[2])) return false;
    const [, deviceId, topicKind] = parts;
    if (!DEVICE_ID_RE.test(deviceId)) return false;
    if (!payload || payload.length > MAX_PAYLOAD_BYTES) return false;

    let doc;
    try {
      doc = JSON.parse(payload.toString('utf8'));
    } catch {
      return false;
    }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return false;

    if (!devices.has(deviceId)) {
      if (devices.size >= MAX_DEVICES) return false;
      devices.set(deviceId, {});
    }
    // Firmware cũ gửi sự kiện qua topic telemetry với kind=event; tách riêng để không đè số đo.
    const kind = topicKind === 'telemetry' && doc.kind === 'event' ? 'event' : topicKind;
    devices.get(deviceId)[kind] = { payload: doc, receivedAt: now() };
    if (HOME_CHECK_DEVICES.has(deviceId)) {
      const previous = homeSources.get(deviceId);
      if (kind === 'status' && doc.online === false) homeSources.set(deviceId, 'offline');
      else if (kind === 'status' && doc.online === true && previous === 'offline') homeSources.set(deviceId, 'waiting');
      else if (kind === 'telemetry' && previous !== 'offline') homeSources.set(deviceId, retain ? 'waiting' : 'sample');
    }
    return true;
  }

  function deviceState(deviceId) {
    const messages = devices.get(deviceId) || {};
    const at = now();
    const state = { device: deviceId, brokerConnected: connected };
    if (HOME_CHECK_DEVICES.has(deviceId)) state.homeCheckSource = homeSources.get(deviceId) || 'empty';
    for (const [kind, item] of Object.entries(messages)) {
      state[kind] = item.payload;
      state[`${kind}ReceivedAt`] = item.receivedAt;
      state[`${kind}AgeSeconds`] = Math.round((at - item.receivedAt) / 100) / 10;
    }
    const telemetry = messages.telemetry;
    state.fresh = Boolean(connected && telemetry && at - telemetry.receivedAt < FRESH_WINDOW_MS);
    return state;
  }

  return {
    start() {
      if (client || stopped) return false;
      const mqttUrl = env.MQTT_URL || 'mqtt://127.0.0.1:1883';
      try {
        client = connect(mqttUrl, {
          clientId: env.MQTT_HUB_CLIENT_ID || `shp-hub-${randomUUID().slice(0, 8)}`,
          username: env.MQTT_USERNAME || undefined,
          password: env.MQTT_PASSWORD || undefined,
          clean: true,
          keepalive: 30,
          connectTimeout: 8000,
          reconnectPeriod: 3000,
          resubscribe: true
        });
      } catch (err) {
        logger.warn('[DeviceHub] Không tạo được client MQTT:', err.message);
        return false;
      }

      client.on('connect', () => {
        if (stopped) return;
        client.subscribe([...HUB_TOPICS], { qos: 1 }, (error) => {
          if (stopped) return;
          connected = !error;
          if (connected) logger.log(`[DeviceHub] Đã kết nối ${mqttUrl}, đang nghe ${HUB_TOPICS.join(', ')}`);
          else logger.warn('[DeviceHub] Subscribe thất bại:', error.message);
        });
      });
      client.on('message', (topic, payload, packet) => {
        if (!stopped) ingest(topic, payload, { retain: Boolean(packet?.retain) });
      });
      const down = () => {
        connected = false;
        for (const id of homeSources.keys()) homeSources.set(id, 'waiting');
      };
      client.on('offline', down);
      client.on('close', down);
      client.on('error', (err) => {
        down();
        logger.warn('[DeviceHub] Lỗi MQTT:', err.message);
      });
      return true;
    },

    ingest,
    deviceState,

    allStates() {
      return Object.fromEntries([...devices.keys()].map((id) => [id, deviceState(id)]));
    },

    isConnected() {
      return connected;
    },

    async publishCommand(deviceId, command) {
      if (!isAllowedDeviceCommand(deviceId, command)) return { sent: false, reason: 'COMMAND_NOT_ALLOWED' };
      if (!client || !connected) return { sent: false, reason: 'BROKER_OFFLINE' };
      const topic = `home/${deviceId}/command`;
      return new Promise((resolve) => {
        client.publish(topic, command, { qos: 1, retain: false }, (error) => {
          resolve(error ? { sent: false, reason: 'PUBLISH_FAILED' } : { sent: true, topic, command });
        });
      });
    },

    async close() {
      if (stopped) return;
      stopped = true;
      connected = false;
      if (!client) return;
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, 2000);
        timeout.unref();
        client.end(true, {}, () => {
          clearTimeout(timeout);
          resolve();
        });
      });
      client.removeAllListeners();
      client = null;
    }
  };
}
