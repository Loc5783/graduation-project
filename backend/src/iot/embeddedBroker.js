import { createServer, connect } from 'node:net';

/** true nếu đã có tiến trình nhận kết nối ở host:port (ví dụ dịch vụ mosquitto). */
export function isPortAcceptingConnections(port, host = '127.0.0.1', timeoutMs = 500) {
  return new Promise((resolve) => {
    const socket = connect({ port, host });
    const done = (result) => { socket.destroy(); resolve(result); };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/**
 * Broker MQTT nhúng trong backend (gói `aedes`), để laptop không cần cài mosquitto.
 *
 * - Bật mặc định; tắt bằng `MQTT_BROKER_EMBEDDED=false` (khi đã chạy mosquitto riêng).
 * - Cổng `MQTT_BROKER_PORT` (mặc định 1883), lắng nghe `MQTT_BROKER_HOST` (mặc định 0.0.0.0
 *   để ESP trong mạng hotspot 192.168.137.x kết nối được).
 * - Firmware ESP hiện không đăng nhập MQTT, nên broker này KHÔNG xác thực: chỉ dùng trong
 *   mạng cục bộ tin cậy, không mở cổng 1883 ra Internet.
 * - Nếu chưa cài `aedes` hoặc cổng đã bị chiếm (mosquitto đang chạy), chỉ ghi cảnh báo và
 *   trả về null; bridge vẫn nối tới broker ngoài qua `MQTT_URL`.
 */
export async function startEmbeddedBroker({
  env = process.env,
  logger = console,
  loadAedes = () => import('aedes'),
  probePort = isPortAcceptingConnections
} = {}) {
  if (String(env.MQTT_BROKER_EMBEDDED || 'true').toLowerCase() === 'false') return null;

  const port = Number(env.MQTT_BROKER_PORT || 1883);
  // Windows cho phép mở 0.0.0.0:1883 dù mosquitto đã giữ 127.0.0.1:1883. Khi đó ESP (qua
  // 192.168.137.1) vào broker nhúng còn backend (qua 127.0.0.1) vào mosquitto: dữ liệu bị chia
  // đôi. Nên thấy cổng đã có broker thì không mở thêm.
  if (await probePort(port)) {
    logger.warn(`[MQTT Broker] Cổng ${port} đã có broker khác (thường là dịch vụ mosquitto). ` +
      'Không mở broker nhúng; nhớ cho broker đó nghe 0.0.0.0 để ESP kết nối được.');
    return null;
  }

  let Aedes;
  try {
    ({ Aedes } = await loadAedes());
  } catch {
    logger.warn('[MQTT Broker] Chưa cài gói "aedes" (npm --prefix backend install aedes). ' +
      'Bỏ qua broker nhúng, dùng broker ngoài theo MQTT_URL.');
    return null;
  }

  const host = env.MQTT_BROKER_HOST || '0.0.0.0';
  const broker = await Aedes.createBroker();
  const server = createServer(broker.handle);

  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => {
        server.off('error', reject);
        resolve();
      });
    });
  } catch (err) {
    await new Promise((resolve) => broker.close(resolve));
    logger.warn(`[MQTT Broker] Không mở được cổng ${port} (${err.code || err.message}). ` +
      'Có thể mosquitto đang chạy; dùng broker đó.');
    return null;
  }

  logger.log(`[MQTT Broker] Broker nhúng đang lắng nghe mqtt://${host}:${port}`);

  return {
    port,
    async close() {
      await new Promise((resolve) => broker.close(resolve));
      await new Promise((resolve) => server.close(() => resolve()));
    }
  };
}
