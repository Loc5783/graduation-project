/**
 * Danh sách lệnh được phép gửi xuống từng ESP qua `home/<deviceId>/command`.
 *
 * Chỉ các lệnh khớp đúng mẫu ở đây mới được publish, để web/app không thể đẩy
 * chuỗi tùy ý lên broker. Cú pháp lấy theo firmware mới (esp-firmware/*):
 * - fan:           ON | OFF | auto
 * - lights:        ROOM:<0-4>:<0|1> | ALL:<0|1>
 * - window-sensor: open | close
 * - smart-bin:     open | close | auto
 * - smart-door-lock: lock | unlock
 * - ai-nha:        TONE:ready|ok|fail|timeout (mã audio do trợ lý giọng nói tự gửi, không qua API này)
 */
export const DEVICE_COMMAND_PATTERNS = Object.freeze({
  fan: /^(ON|OFF|auto)$/,
  lights: /^(ROOM:[0-4]:[01]|ALL:[01])$/,
  'window-sensor': /^(open|close)$/,
  'smart-bin': /^(open|close|auto)$/,
  'smart-door-lock': /^(lock|unlock)$/,
  'ai-nha': /^TONE:(ready|ok|fail|timeout)$/
});

export function isAllowedDeviceCommand(deviceId, command) {
  if (typeof deviceId !== 'string' || typeof command !== 'string') return false;
  if (!Object.hasOwn(DEVICE_COMMAND_PATTERNS, deviceId)) return false;
  return command.length <= 32 && DEVICE_COMMAND_PATTERNS[deviceId].test(command);
}
