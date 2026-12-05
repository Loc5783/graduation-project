/**
 * Giả lập 6 ESP có mạng (khóa cửa chạy offline nên không có ở đây) để test web/app
 * khi chưa có phần cứng. Dữ liệu gắn `simulated: true`: web hiện nhãn "Giả lập", backend
 * KHÔNG lưu vào lịch sử và KHÔNG tạo cảnh báo/sự cố từ dữ liệu này. Topic + JSON + lệnh khớp file bàn giao (mục 3) và esp-firmware/.
 *
 * Chạy:  npm --prefix backend run devices:simulate
 * Tùy chọn (biến môi trường):
 *   MQTT_URL=mqtt://127.0.0.1:1883   broker (mặc định như backend)
 *   SIM_DEVICES=fan,lights            chỉ chạy một số thiết bị (mặc định: tất cả)
 *   SIM_GAS_LEAK=1                    cảm biến bếp tăng dần gas tới DANGER rồi hạ lại, để test cảnh báo
 *   SIM_INTERVAL_MS=2000              chu kỳ gửi telemetry
 *
 * Gửi lệnh tay để thử (ví dụ dùng mqtt CLI):  ROOM:1:1 → home/lights/command
 */
import mqtt from 'mqtt';
import { randomBytes } from 'node:crypto';

const BROKER = process.env.MQTT_URL || 'mqtt://127.0.0.1:1883';
const INTERVAL_MS = Number(process.env.SIM_INTERVAL_MS || 2000);
const GAS_LEAK = process.env.SIM_GAS_LEAK === '1';
const started = Date.now();
const uptimeMs = () => Date.now() - started;
const rssi = () => -45 - Math.floor(Math.random() * 20);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Mỗi thiết bị một client MQTT riêng, có LWT offline giống firmware thật. */
function startDevice({ key, clientId, onStart, telemetry, onCommand, subscribe = [], onMessage }) {
  const statusTopic = `home/${key}/status`;
  const client = mqtt.connect(BROKER, {
    clientId: `${clientId}-sim-${randomBytes(2).toString('hex')}`,
    clean: true,
    reconnectPeriod: 3000,
    will: { topic: statusTopic, payload: JSON.stringify({ deviceId: key, online: false, simulated: true }), qos: 1, retain: true }
  });
  // Mọi bản tin đều gắn simulated:true để backend không ghi vào lịch sử/cảnh báo và web hiện nhãn "Giả lập".
  const publish = (kind, doc, opts = { qos: 0 }) => client.publish(`home/${key}/${kind}`, JSON.stringify({ ...doc, simulated: true }), opts);
  const ctx = { publish, client };
  let timer = null;

  client.on('connect', () => {
    console.log(`[${key}] đã kết nối ${BROKER}`);
    client.publish(statusTopic, JSON.stringify({ deviceId: key, online: true, simulated: true }), { qos: 1, retain: true });
    client.subscribe([`home/${key}/command`, ...subscribe], { qos: 1 });
    onStart?.(ctx);
    clearInterval(timer);
    const tick = () => publish('telemetry', telemetry(ctx));
    tick();
    timer = setInterval(tick, INTERVAL_MS);
  });
  client.on('message', (topic, payload) => {
    const text = payload.toString('utf8').trim();
    if (topic === `home/${key}/command`) {
      console.log(`[${key}] nhận lệnh: ${text}`);
      if (onCommand?.(text, ctx) === false) console.log(`[${key}] bỏ qua lệnh không hỗ trợ: ${text}`);
      else publish('telemetry', telemetry(ctx));
    } else {
      onMessage?.(topic, text, ctx);
    }
  });
  client.on('error', (err) => console.warn(`[${key}] lỗi MQTT: ${err.message}`));
  return {
    stop: () => new Promise((resolve) => {
      clearInterval(timer);
      // Đóng lịch sự: tự gửi offline (LWT chỉ phát khi rớt mạng bất thường).
      client.publish(statusTopic, JSON.stringify({ deviceId: key, online: false, simulated: true }), { qos: 1, retain: true }, () => client.end(false, {}, resolve));
    })
  };
}

// ---------- 1. AI Nhà ----------
const aiNha = () => {
  let state = 'starting';
  let lastText = '';
  return {
    key: 'ai-nha', clientId: 'ai-nha-esp32s3',
    onStart: () => setTimeout(() => { state = 'listening'; }, 1500),
    telemetry: () => ({ deviceId: 'ai-nha', state, lastText, noiseFloor: 180 + Math.floor(Math.random() * 40), wifiRssi: rssi(), uptimeMs: uptimeMs() }),
    onCommand: (cmd) => {
      const tone = /^TONE:(ready|ok|fail|timeout)$/.exec(cmd);
      state = 'speaking';
      lastText = tone ? `tone ${tone[1]}` : `audio ${cmd.slice(0, 32)}`;
      setTimeout(() => { state = 'listening'; }, 1200);
    }
  };
};

// ---------- 2. Cảm biến bếp ----------
const kitchenSensor = () => {
  const deviceId = 'kitchen-sensor-6809474811f8'; // MAC 68:09:47:48:11:F8
  const bootId = randomBytes(4).toString('hex');
  const WARMUP_MS = 20000;
  const [WARN, DANGER, HYST] = [1000, 2200, 150];
  let sequence = 0;
  let level = 0;
  let gasRaw = 600;
  let temperature = 29;
  let leakPhase = 0;
  const levelText = ['WARMUP', 'SAFE', 'WARNING', 'DANGER'];
  const envelope = (kind, extra) => ({ schemaVersion: 1, deviceId, bootId, kind, sequence: ++sequence, uptimeMs: uptimeMs(), ...extra });

  return {
    key: 'environment-sensor', clientId: deviceId,
    telemetry: ({ publish }) => {
      const warming = uptimeMs() < WARMUP_MS;
      if (GAS_LEAK && !warming) {
        leakPhase = (leakPhase + 1) % 30; // ~60 giây một vòng: tăng 15 nhịp, giảm 15 nhịp
        gasRaw = clamp(leakPhase < 15 ? gasRaw + 180 : gasRaw - 180, 500, 3000);
      } else {
        gasRaw = clamp(gasRaw + Math.round((Math.random() - 0.5) * 60), 450, 800);
      }
      temperature = clamp(+(temperature + (Math.random() - 0.5) * 0.4).toFixed(1), 26, 34);

      let next = level;
      if (warming) next = 0;
      else if (gasRaw >= DANGER) next = 3;
      else if (gasRaw >= WARN) next = level === 3 && gasRaw > DANGER - HYST ? 3 : 2;
      else next = level >= 2 && gasRaw > WARN - HYST ? level : 1;
      if (next !== level && !warming) {
        const code = next === 3 ? 'GAS_LEAK_DANGER' : next === 2 ? 'GAS_LEAK_WARNING' : 'GAS_NORMALIZED';
        if (level !== 0 || next !== 1) {
          publish('alert', envelope('alert', { code, gasRaw, alertLevel: next, alertLevelText: levelText[next] }), { qos: 1 });
          console.log(`[environment-sensor] ALERT ${code} gasRaw=${gasRaw}`);
        }
      }
      level = next;
      return envelope('state', {
        data: {
          temperature, humidity: 62 + Math.floor(Math.random() * 6), gasRaw,
          alertLevel: level, alertLevelText: levelText[level], buzzerOn: level === 3,
          isWarmingUp: warming, warmupRemainingMs: warming ? WARMUP_MS - uptimeMs() : 0, wifiRssi: rssi()
        }
      });
    },
    onCommand: () => false
  };
};

// ---------- 3. Quạt bếp ----------
const kitchenFan = () => {
  let mode = 'auto';
  let on = false;
  let reason = 'idle';
  let sensor = { temperature: null, gasRaw: null, at: 0 };
  const evaluate = () => {
    const online = Date.now() - sensor.at < 15000;
    if (mode === 'on') { on = true; reason = 'manual'; return; }
    if (mode === 'off') { on = false; reason = 'manual'; return; }
    if (!online) { on = false; reason = 'sensor-offline'; return; }
    if (sensor.gasRaw >= 1000) { on = true; reason = 'gas'; return; }
    if (sensor.temperature >= 35) { on = true; reason = 'temperature'; return; }
    on = false; reason = 'idle';
  };
  return {
    key: 'fan', clientId: 'kitchen-fan',
    subscribe: ['home/environment-sensor/telemetry'],
    onMessage: (_topic, text) => {
      try {
        const data = JSON.parse(text).data || {};
        sensor = { temperature: data.temperature, gasRaw: data.gasRaw, at: Date.now() };
      } catch { /* bỏ qua bản tin hỏng như firmware */ }
    },
    telemetry: () => {
      evaluate();
      return {
        deviceId: 'fan', on, mode, reason, temperature: sensor.temperature, gasRaw: sensor.gasRaw,
        sensorOnline: Date.now() - sensor.at < 15000, wifiRssi: rssi(), uptimeMs: uptimeMs()
      };
    },
    onCommand: (cmd) => {
      if (cmd === 'ON') mode = 'on';
      else if (cmd === 'OFF') mode = 'off';
      else if (cmd === 'auto') mode = 'auto';
      else return false;
      evaluate();
    }
  };
};

// ---------- 4. Đèn 5 khu vực ----------
const lights = () => {
  const rooms = [
    ['living-room', 'Phòng khách', [32, 23]], ['kitchen', 'Bếp', [33, 22]], ['stairs', 'Cầu thang', [25, 21]],
    ['study', 'Phòng học', [26, 19]], ['bedroom', 'Phòng ngủ', [27, 18]]
  ].map(([id, name, pins], index) => ({ index, id, name, pins, on: false }));
  return {
    key: 'lights', clientId: 'lights-5-zones',
    telemetry: () => ({ deviceId: 'lights', uptimeMs: uptimeMs(), wifiRssi: rssi(), rooms }),
    onCommand: (cmd) => {
      let m = /^ROOM:([0-4]):([01])$/.exec(cmd);
      if (m) { rooms[Number(m[1])].on = m[2] === '1'; return; }
      m = /^ALL:([01])$/.exec(cmd);
      if (m) { rooms.forEach((r) => { r.on = m[1] === '1'; }); return; }
      return false;
    }
  };
};

// ---------- 5. Cửa sổ ----------
const smartWindow = () => {
  let windowOpen = false;
  let servo = 'closed';
  let closeFailed = false;
  let openedAt = 0;
  let notClosedSent = false;
  const alert = (publish, code, text) => {
    publish('alert', { deviceId: 'window-sensor', kind: 'alert', code, text, uptimeMs: uptimeMs() }, { qos: 1 });
    console.log(`[window-sensor] ALERT ${code}`);
  };
  return {
    key: 'window-sensor', clientId: 'smart-window',
    telemetry: ({ publish }) => {
      // Mở quá 60 giây thì cảnh báo, giống firmware.
      if (windowOpen && !notClosedSent && Date.now() - openedAt > 60000) {
        notClosedSent = true;
        alert(publish, 'WINDOW_NOT_CLOSED', 'Cửa sổ mở quá lâu');
      }
      const alarm = closeFailed || notClosedSent;
      return {
        deviceId: 'window-sensor', doorOpen: windowOpen, windowOpen, motion: false, alarm, servo, closeFailed,
        alertText: closeFailed ? 'Đóng cửa sổ thất bại' : notClosedSent ? 'Cửa sổ mở quá lâu' : '',
        wifiRssi: rssi(), uptimeMs: uptimeMs()
      };
    },
    onCommand: (cmd, { publish }) => {
      if (cmd === 'open') {
        servo = 'open'; windowOpen = true; openedAt = Date.now(); notClosedSent = false; closeFailed = false;
      } else if (cmd === 'close') {
        servo = 'closed';
        // 1/10 lần giả lập kẹt cửa để test WINDOW_CLOSE_FAILED.
        closeFailed = Math.random() < 0.1;
        windowOpen = closeFailed;
        notClosedSent = false;
        if (closeFailed) alert(publish, 'WINDOW_CLOSE_FAILED', 'Đóng cửa sổ thất bại');
        else alert(publish, 'WINDOW_CLOSED', 'Cửa sổ đã đóng');
      } else return false;
    }
  };
};

// ---------- 6. Thùng rác ----------
const smartBin = () => {
  const DEPTH_CM = 30;
  let fillPercent = 35;
  let lidOpen = false;
  let mode = 'auto';
  let closeTimer = null;
  return {
    key: 'smart-bin', clientId: 'smart-bin',
    telemetry: () => {
      fillPercent = clamp(fillPercent + (Math.random() < 0.2 ? 1 : 0), 0, 100);
      return {
        sensorOk: true, distanceCm: +(DEPTH_CM * (1 - fillPercent / 100)).toFixed(1),
        fillPercent, lidOpen, mode, uptimeMs: uptimeMs()
      };
    },
    onCommand: (cmd) => {
      clearTimeout(closeTimer);
      if (cmd === 'open') {
        lidOpen = true; mode = 'manual';
      } else if (cmd === 'close') {
        lidOpen = false; mode = 'manual';
      } else if (cmd === 'auto') {
        mode = 'auto'; lidOpen = true;
        closeTimer = setTimeout(() => { lidOpen = false; }, 3000);
      } else return false;
    }
  };
};

const ALL = { 'ai-nha': aiNha, 'environment-sensor': kitchenSensor, fan: kitchenFan, lights, 'window-sensor': smartWindow, 'smart-bin': smartBin };
const wanted = (process.env.SIM_DEVICES || Object.keys(ALL).join(',')).split(',').map((s) => s.trim()).filter(Boolean);
const unknown = wanted.filter((k) => !ALL[k]);
if (unknown.length) {
  console.error(`Không biết thiết bị: ${unknown.join(', ')}. Có: ${Object.keys(ALL).join(', ')}`);
  process.exit(1);
}

console.log(`Giả lập ESP → ${BROKER} | thiết bị: ${wanted.join(', ')}${GAS_LEAK ? ' | kịch bản rò gas' : ''}`);
const running = wanted.map((k) => startDevice(ALL[k]()));

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log('\nĐang tắt giả lập, gửi trạng thái offline...');
  const timeout = setTimeout(() => process.exit(0), 3000);
  await Promise.all(running.map((d) => d.stop()));
  clearTimeout(timeout);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
