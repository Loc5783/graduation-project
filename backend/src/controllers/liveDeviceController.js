import RegisteredDevice from '../models/RegisteredDevice.js';
import { recordDeviceRead, recordDeniedDeviceRead } from '../services/deviceDataAudit.js';
import { readingBelongsToCurrentTenure } from '../services/deviceTenure.js';
import {
  LIVE_DEVICE_FIELDS,
  fetchGatewayDevices,
  fetchGatewayHistory
} from '../adapters/iotGatewayAdapter.js';

export function createLiveDeviceController({
  fetchImpl = globalThis.fetch,
  gatewayUrl = process.env.IOT_GATEWAY_URL || 'http://127.0.0.1:8001',
  deviceAccessService,
  gatewayAdapter = { fetchGatewayDevices, fetchGatewayHistory }
}) {
  async function listLiveDevices(req, res) {
    res.set('Cache-Control', 'no-store');
    try {
      const allowedIds = req.user?._id
        ? await deviceAccessService.getAccessibleDeviceIds(req.user._id)
        : (process.env.NODE_ENV === 'test' && !req.user ? new Set(Object.keys(LIVE_DEVICE_FIELDS)) : new Set());

      if (allowedIds.size === 0) {
        return res.json({ success: true, data: { devices: [], checkedAt: new Date().toISOString() } });
      }

      const allDevices = await gatewayAdapter.fetchGatewayDevices({ fetchImpl, gatewayUrl });
      const devices = allDevices.filter((d) => allowedIds.has(d.id));
      if (req.user?._id) {
        const registrations = await RegisteredDevice.find({ deviceId: { $in: devices.map(d => d.id) } }).lean();
        const byId = new Map(registrations.map(doc => [doc.deviceId, doc]));
        // Web/app hỏi mỗi vài giây: kiểm tra quyền và ghi nhật ký đọc của các thiết bị chạy song song
        // để thời gian phản hồi không tăng theo số thiết bị.
        await Promise.all(devices.map(async (item) => {
          const registration = byId.get(item.id);
          const access = await deviceAccessService.getDeviceAccess(req.user._id, item.id, 'liveTelemetry');
          if (!access.canView || registration?.collectionEnabled === false) {
            delete item.homeCheckSource;
            item.data = null;
            item.fresh = false;
            item.collectionEnabled = false;
          } else if (!readingBelongsToCurrentTenure(item, registration)) {
            delete item.homeCheckSource;
            item.data = null;
            item.fresh = false;
            item.collectionEnabled = true;
            item.awaitingNewReading = true;
          } else {
            item.collectionEnabled = true;
            if (item.data) await recordDeviceRead({ device: registration, actorId: req.user._id, source: 'live' });
          }
        }));
      }
      return res.json({ success: true, data: { devices, checkedAt: new Date().toISOString() } });
    } catch {
      return res.status(503).json({ success: false, code: 'GATEWAY_UNAVAILABLE', message: 'Gateway chưa kết nối hoặc phản hồi không hợp lệ.' });
    }
  }

  async function getSpeakerHistory(req, res) {
    res.set('Cache-Control', 'no-store');
    try {
      const access = req.user?._id
        ? await deviceAccessService.getDeviceAccess(req.user._id, 'smart-speaker')
        : { canView: process.env.NODE_ENV === 'test' && !req.user ? true : false, device: null };

      if (!access.canView) {
        if (req.user?._id) await recordDeniedDeviceRead({ device: access.device, actorId: req.user._id, source: 'speaker-history' });
        return res.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Bạn không có quyền xem dữ liệu loa thông minh.' });
      }
      if (access.device?.collectionEnabled === false) {
        return res.json({ success: true, data: { history: [], collectionEnabled: false } });
      }
      if (req.user?._id) await recordDeviceRead({ device: access.device, actorId: req.user._id, source: 'speaker-history' });

      if (access.device && typeof access.device.ownershipEpoch === 'number' && access.device.ownershipEpoch > 1) {
        return res.json({
          success: true,
          data: {
            history: [],
            ownershipRestricted: true,
            note: 'Lịch sử từ Gateway tạm ẩn sau khi đổi chủ sở hữu để bảo vệ quyền riêng tư của chủ cũ (Gateway không hỗ trợ định danh theo lần sở hữu).'
          }
        });
      }

      const rawHistory = await gatewayAdapter.fetchGatewayHistory({ fetchImpl, gatewayUrl });

      const history = rawHistory.slice(0, 50).map((item) => {
        const cmd = typeof item.command === 'string' ? item.command.slice(0, 64) : 'UNKNOWN';
        const seq = typeof item.sequence === 'number' && Number.isFinite(item.sequence) ? item.sequence : 0;
        const time = typeof item.time === 'string' ? item.time.slice(0, 32) : '';
        const resObj = item.result && typeof item.result === 'object' ? item.result : {};
        const display = typeof resObj.display === 'string' ? resObj.display.slice(0, 64) : null;
        const sent = resObj.sent === true;
        const local = resObj.local === true;
        const device = typeof resObj.device === 'string' ? resObj.device.slice(0, 32) : null;
        const action = typeof resObj.action === 'string' ? resObj.action.slice(0, 64) : null;

        return {
          command: cmd,
          sequence: seq,
          time,
          result: {
            display,
            sent,
            local,
            device,
            action,
            note: 'gateway received; mechanical execution not confirmed'
          }
        };
      });

      return res.json({ success: true, data: { history, checkedAt: new Date().toISOString() } });
    } catch {
      return res.status(503).json({ success: false, code: 'GATEWAY_UNAVAILABLE', message: 'Gateway chưa kết nối hoặc phản hồi không hợp lệ.' });
    }
  }

  return { listLiveDevices, getSpeakerHistory };
}
