import { fetchGatewayDevices } from '../adapters/iotGatewayAdapter.js';

// fetchGatewayDevices đọc DeviceHub MQTT khi đã bật, nếu không thì gọi gateway HTTP
// (cùng giới hạn thời gian chờ, không theo redirect, giới hạn kích thước như trước).
export function createSystemStatusHandler({ fetchImpl = globalThis.fetch, gatewayUrl = process.env.IOT_GATEWAY_URL || 'http://127.0.0.1:8001' } = {}) {
  return async function getSystemStatus(_req, res) {
    res.set('Cache-Control', 'no-store, private');
    try {
      const devices = (await fetchGatewayDevices({ fetchImpl, gatewayUrl })).map(({ id, brokerConnected, fresh, ageSeconds }) => ({
        id, brokerConnected, fresh, ageSeconds
      }));
      return res.status(200).json({ success: true, data: { devices, checkedAt: new Date().toISOString() } });
    } catch {
      return res.status(503).json({ success: false, code: 'GATEWAY_UNAVAILABLE', message: 'Không lấy được trạng thái thiết bị từ Gateway.' });
    }
  };
}
