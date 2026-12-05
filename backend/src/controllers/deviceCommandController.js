import { recordActivity as defaultRecordActivity } from '../services/activityLog.js';
import { DEVICE_COMMAND_PATTERNS, isAllowedDeviceCommand } from '../iot/deviceCommands.js';

/**
 * POST /api/live-devices/:deviceId/command  body: { "command": "ON" }
 *
 * Chỉ chủ sở hữu thiết bị (canControl) được gửi lệnh; người được chia sẻ và thợ bảo trì
 * chỉ xem. Lệnh phải khớp danh sách cho phép trong deviceCommands.js.
 * "sent: true" nghĩa là broker đã nhận lệnh, KHÔNG phải ESP đã chạy xong: web/app
 * xác nhận bằng telemetry tiếp theo của thiết bị.
 */
export function createDeviceCommandController({ deviceHub, deviceAccessService, recordActivity = defaultRecordActivity }) {
  async function sendCommand(req, res) {
    res.set('Cache-Control', 'no-store');
    const { deviceId } = req.params;
    const command = req.body?.command;

    if (!Object.hasOwn(DEVICE_COMMAND_PATTERNS, deviceId)) {
      return res.status(404).json({ success: false, code: 'DEVICE_NOT_CONTROLLABLE', message: 'Thiết bị này không nhận lệnh qua API.' });
    }
    if (!isAllowedDeviceCommand(deviceId, command)) {
      return res.status(400).json({ success: false, code: 'INVALID_COMMAND', message: 'Lệnh không hợp lệ cho thiết bị này.' });
    }

    const access = await deviceAccessService.getDeviceAccess(req.user?._id, deviceId);
    if (!access.canControl) {
      return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Chỉ chủ sở hữu thiết bị mới được điều khiển.' });
    }

    if (!deviceHub) {
      return res.status(503).json({ success: false, code: 'HUB_DISABLED', message: 'Bridge MQTT chưa bật trên máy chủ.' });
    }
    const result = await deviceHub.publishCommand(deviceId, command);
    if (!result.sent) {
      return res.status(503).json({ success: false, code: result.reason, message: 'Không gửi được lệnh: broker MQTT chưa kết nối.' });
    }

    await recordActivity({
      action: 'DEVICE_COMMAND_SENT',
      actorId: req.user._id,
      ownerId: access.device.ownerUserId,
      deviceId,
      ownershipEpoch: access.device.ownershipEpoch ?? null,
      detail: command
    });

    return res.json({
      success: true,
      data: { deviceId, command, sent: true, note: 'Broker đã nhận lệnh; chờ telemetry để xác nhận thiết bị đã chạy.' }
    });
  }

  return { sendCommand };
}
