import { recordActivity } from './activityLog.js';
import { updateHouseMode } from './houseModeService.js';
import { jexAudioUrl } from './jexAudio.js';

function normalizeVietnamese(input = '') {
  return String(input)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Từ đánh thức: "Hello Jack". Trình duyệt hay nghe nhầm tên nên khi có lời chào
// đứng trước thì chấp nhận cả các biến thể (giắc, jac, dắc, jex, dép...).
// Đứng một mình thì chỉ nhận tên chuẩn để tránh kích nhầm từ thường ("đẹp", "chắc").
const WAKE_GREETING = '(?:hello|helo|hallo|alo|hi|hey|chao|oi|e)';
const WAKE_NAME_LOOSE = '(?:jack|jacky|jac|jak|jach|giac|zac|zack|dac|jex|jeck|jet|dep|seri|siri|tro ly|ai nha)';
const WAKE_NAME_STRICT = '(?:jack|jacky|jex|seri|siri|tro ly|ai nha)';
const WAKE_ONLY_RE = new RegExp(`^(?:${WAKE_GREETING} ${WAKE_NAME_LOOSE}|${WAKE_NAME_STRICT})$`);
const WAKE_PREFIX_RE = new RegExp(`^(?:${WAKE_GREETING} ${WAKE_NAME_LOOSE}|${WAKE_NAME_STRICT})(?: |$)`);

export function isWakeWordOnly(rawText = '') {
  return WAKE_ONLY_RE.test(normalizeVietnamese(rawText));
}

export function stripWakeWord(rawText = '') {
  return normalizeVietnamese(rawText).replace(WAKE_PREFIX_RE, '').trim();
}

export function parseVoiceCommand(rawText = '') {
  const cmd = stripWakeWord(rawText);
  if (!cmd) {
    return { kind: 'WAKE_ONLY', replyText: 'Dạ, Jack đang nghe bạn nói.' };
  }

  // Bỏ dấu thì "tất cả" (toàn bộ) và "tắt" (ngắt) đều thành "tat": gỡ cụm "tat ca" trước
  // khi đoán động từ, nếu không "bật tất cả đèn" bị hiểu thành lệnh tắt.
  const verbText = cmd.replace(/\btat ca\b/g, ' ').replace(/\s+/g, ' ').trim();
  const turnOn = /\b(bat|mo|kich hoat|len)\b/.test(verbText);
  const turnOff = /\b(tat|ngat|dong|khoa|chot|xuong)\b/.test(verbText);

  // 1. Chế độ sinh hoạt
  if (cmd.includes('che do') || cmd.includes('di vang') || cmd.includes('di ngu') || cmd.includes('o nha')) {
    if (cmd.includes('di vang') || cmd.includes('ra ngoai')) {
      return { kind: 'HOUSE_MODE', mode: 'AWAY', replyText: 'Đã chuyển nhà sang chế độ Đi vắng.' };
    }
    if (cmd.includes('dang ngu') || cmd.includes('di ngu') || cmd.includes('ban dem')) {
      return { kind: 'HOUSE_MODE', mode: 'SLEEP', replyText: 'Đã chuyển nhà sang chế độ Đang ngủ.' };
    }
    if (cmd.includes('o nha')) {
      return { kind: 'HOUSE_MODE', mode: 'HOME', replyText: 'Đã chuyển nhà sang chế độ Ở nhà.' };
    }
  }

  // 2. Đèn 5 khu vực
  if (cmd.includes('den')) {
    if (cmd.includes('tat ca') || cmd.includes('het') || cmd.includes('toan bo')) {
      if (turnOff) return { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:0', replyText: 'Đã gửi lệnh tắt tất cả đèn.' };
      if (turnOn) return { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:1', replyText: 'Đã gửi lệnh bật tất cả đèn.' };
    }
    const roomMap = [
      { keys: ['phong khach', 'khach'], index: 0, label: 'phòng khách' },
      { keys: ['phong bep', 'bep'], index: 1, label: 'phòng bếp' },
      { keys: ['cau thang', 'thang'], index: 2, label: 'cầu thang' },
      { keys: ['lam viec', 'phong hoc', 'hoc'], index: 3, label: 'phòng làm việc' },
      { keys: ['phong ngu', 'ngu'], index: 4, label: 'phòng ngủ' }
    ];
    for (const room of roomMap) {
      if (room.keys.some((k) => cmd.includes(k))) {
        if (turnOff) {
          return { kind: 'DEVICE', deviceId: 'lights', command: `ROOM:${room.index}:0`, replyText: `Đã gửi lệnh tắt đèn ${room.label}.` };
        }
        if (turnOn) {
          return { kind: 'DEVICE', deviceId: 'lights', command: `ROOM:${room.index}:1`, replyText: `Đã gửi lệnh bật đèn ${room.label}.` };
        }
      }
    }
    if (turnOff) return { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:0', replyText: 'Đã gửi lệnh tắt tất cả đèn.' };
    if (turnOn) return { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:1', replyText: 'Đã gửi lệnh bật tất cả đèn.' };
  }

  // Cửa chính và cửa sổ là hai thiết bị khác nhau; không đoán đích từ "cửa".
  const hasWindow = /\bcua so\b/.test(cmd);
  const hasMainDoor = /\bcua (chinh|nha|ra vao)\b|\bkhoa cua (chinh|nha)\b/.test(cmd);
  if (hasWindow && hasMainDoor) {
    return { kind: 'NEEDS_CLARIFICATION', replyText: 'Bạn muốn điều khiển cửa chính hay cửa sổ? Hãy nói từng thiết bị một.' };
  }
  if (hasWindow) {
    if (/\b(mo)\b/.test(cmd)) {
      return { kind: 'DEVICE', deviceId: 'window-sensor', command: 'open', replyText: 'Đã gửi lệnh mở cửa sổ.' };
    }
    if (/\b(dong|khoa|chot)\b/.test(cmd)) {
      return { kind: 'DEVICE', deviceId: 'window-sensor', command: 'close', replyText: 'Đã gửi lệnh đóng cửa sổ.' };
    }
  }

  if (hasMainDoor) {
    if (/\b(mo)\b/.test(cmd)) {
      return { kind: 'DEVICE', deviceId: 'smart-door-lock', command: 'unlock', replyText: 'Đã gửi lệnh mở khóa cửa chính.' };
    }
    if (/\b(dong|khoa|chot)\b/.test(cmd)) {
      return { kind: 'DEVICE', deviceId: 'smart-door-lock', command: 'lock', replyText: 'Đã gửi lệnh khóa cửa chính.' };
    }
  }
  if (/\bcua\b|\bkhoa\b|\bchot\b/.test(cmd) && (turnOn || turnOff)) {
    return { kind: 'NEEDS_CLARIFICATION', replyText: 'Bạn muốn điều khiển cửa chính hay cửa sổ?' };
  }

  // 5. Quạt bếp
  if (cmd.includes('quat')) {
    if (cmd.includes('tu dong') || cmd.includes('auto')) {
      return { kind: 'DEVICE', deviceId: 'fan', command: 'auto', replyText: 'Đã gửi lệnh chuyển quạt bếp sang chế độ tự động.' };
    }
    if (turnOff) {
      return { kind: 'DEVICE', deviceId: 'fan', command: 'OFF', replyText: 'Đã gửi lệnh tắt quạt bếp.' };
    }
    if (turnOn) {
      return { kind: 'DEVICE', deviceId: 'fan', command: 'ON', replyText: 'Đã gửi lệnh bật quạt bếp.' };
    }
  }

  return { kind: 'UNKNOWN', replyText: `Jack chưa hiểu lệnh "${rawText}". Hãy thử: bật đèn phòng ngủ, mở cửa sổ, mở cửa chính hoặc bật quạt.` };
}

const DEVICE_LABELS = Object.freeze({
  lights: 'Đèn 5 khu vực',
  fan: 'Quạt bếp',
  'window-sensor': 'Cửa sổ',
  'smart-door-lock': 'Khóa cửa chính'
});

async function speakOnEsp(deviceHub, key) {
  if (!deviceHub) return { sent: false, reason: 'HUB_DISABLED' };
  try {
    return await deviceHub.publishCommand('ai-nha', jexAudioUrl(key));
  } catch {
    return { sent: false, reason: 'PUBLISH_FAILED' };
  }
}

function audioKeyForDevice(parsed) {
  if (parsed.deviceId === 'window-sensor') return parsed.command === 'open' ? 'window-open' : 'window-close';
  if (parsed.deviceId === 'smart-door-lock') return parsed.command === 'unlock' ? 'door-unlock' : 'door-lock';
  if (parsed.deviceId === 'lights') return parsed.command.endsWith(':1') ? 'lights-on' : 'lights-off';
  if (parsed.deviceId === 'fan') return parsed.command === 'auto' ? 'fan-auto' : parsed.command === 'ON' ? 'fan-on' : 'fan-off';
  return 'sent';
}

export async function executeVoiceCommand({ userId, text, deviceHub, deviceAccessService }) {
  const parsed = parseVoiceCommand(text);
  const assistantAccess = await deviceAccessService.getDeviceAccess(userId, 'ai-nha');
  if (!assistantAccess?.canControl) {
    return { ok: false, status: 403, code: 'FORBIDDEN', replyText: 'Chỉ chủ sở hữu trợ lý AI mới được dùng chức năng ra lệnh.' };
  }

  if (parsed.kind === 'WAKE_ONLY') {
    const speech = await speakOnEsp(deviceHub, 'ready');
    if (!speech?.sent) {
      return { ok: false, status: 503, code: speech?.reason || 'BROKER_OFFLINE', replyText: 'Không gửi được lời đáp tới loa Jack.' };
    }
    return { ok: true, status: 200, ...parsed, speechSent: true };
  }

  if (parsed.kind === 'NEEDS_CLARIFICATION') {
    const speech = await speakOnEsp(deviceHub, 'choose-door');
    return { ok: false, status: 400, code: 'NEEDS_CLARIFICATION', ...parsed, speechSent: Boolean(speech?.sent) };
  }

  if (parsed.kind === 'UNKNOWN') {
    const speech = await speakOnEsp(deviceHub, 'unknown');
    return { ok: false, status: 400, code: 'VOICE_COMMAND_NOT_RECOGNIZED', ...parsed, speechSent: Boolean(speech?.sent) };
  }

  if (parsed.kind === 'HOUSE_MODE') {
    try {
      await updateHouseMode(userId, parsed.mode);
      const speech = await speakOnEsp(deviceHub, `house-${parsed.mode.toLowerCase()}`);
      return { ok: true, status: 200, ...parsed, speechSent: Boolean(speech?.sent) };
    } catch (err) {
      await speakOnEsp(deviceHub, 'denied');
      if (err?.statusCode !== 403) throw err;
      return { ok: false, status: err?.statusCode || 403, code: 'FORBIDDEN', replyText: 'Chỉ chủ nhà mới đổi được chế độ sinh hoạt.' };
    }
  }

  const access = await deviceAccessService.getDeviceAccess(userId, parsed.deviceId);
  if (!access?.canControl) {
    await speakOnEsp(deviceHub, 'denied');
    return { ok: false, status: 403, code: 'FORBIDDEN', replyText: 'Chỉ chủ sở hữu thiết bị mới được ra lệnh điều khiển.' };
  }

  if (!deviceHub) {
    return { ok: false, status: 503, code: 'HUB_DISABLED', replyText: 'Bridge MQTT chưa bật trên máy chủ.' };
  }

  // ESP gửi số đo 2-5 giây/lần; không còn số đo mới nghĩa là thiết bị mất nguồn hoặc Wi-Fi.
  // Báo thẳng cho người dùng thay vì trả lời "đã gửi" cho một lệnh không ai nhận.
  const targetState = typeof deviceHub.deviceState === 'function' ? deviceHub.deviceState(parsed.deviceId) : null;
  if (targetState && !targetState.fresh) {
    await speakOnEsp(deviceHub, 'offline');
    const label = DEVICE_LABELS[parsed.deviceId] || 'Thiết bị';
    return {
      ok: false,
      status: 503,
      code: 'DEVICE_OFFLINE',
      ...parsed,
      replyText: `${label} đang mất kết nối nên Jack chưa gửi lệnh. Hãy kiểm tra nguồn và Wi-Fi của thiết bị.`
    };
  }

  const result = await deviceHub.publishCommand(parsed.deviceId, parsed.command);
  if (!result?.sent) {
    await speakOnEsp(deviceHub, 'offline');
    return { ok: false, status: 503, code: result?.reason || 'BROKER_OFFLINE', replyText: 'Không gửi được lệnh tới thiết bị.' };
  }

  const speech = await speakOnEsp(deviceHub, audioKeyForDevice(parsed));
  await recordActivity({
    action: 'DEVICE_COMMAND_SENT',
    actorId: userId,
    ownerId: access.device.ownerUserId,
    deviceId: parsed.deviceId,
    ownershipEpoch: access.device.ownershipEpoch ?? null,
    detail: `voice:${parsed.command}`
  });

  return { ok: true, status: 200, ...parsed, speechSent: Boolean(speech?.sent), replyText: speech?.sent
    ? `${parsed.replyText} Hãy chờ trạng thái thiết bị cập nhật để xác nhận.`
    : `${parsed.replyText} Loa Jack chưa nhận được lời đáp; hãy kiểm tra kết nối loa và trạng thái thiết bị.` };
}
