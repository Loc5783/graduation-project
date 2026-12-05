import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { createEnvironmentSensorBridge } from '../modules/environment-sensor/bridge.js';
import { startPrivacyRetention } from './services/privacyRetention.js';
import { createDeviceObserver } from './services/deviceObservationService.js';
import { startPushWorker } from './services/pushNotificationService.js';
import { startEmbeddedBroker } from './iot/embeddedBroker.js';
import { createDeviceHub } from './iot/deviceHub.js';
import { setLiveDeviceSource } from './adapters/iotGatewayAdapter.js';

export async function startServer({ envLoaded = false } = {}) {
  if (!envLoaded) {
    dotenv.config();
  }

  const PORT = process.env.PORT || 5000;
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_home_privacy';

  let envBridge;
  let mqttBroker;
  let deviceHub;
  let stopPrivacyRetention;
  let stopDeviceObserver;
  let stopPushWorker;
  let isDbConnected = false;

  try {
    await connectDB(MONGODB_URI);
    isDbConnected = true;

    // IOT_SOURCE=gateway: giữ cách cũ (đọc gateway Python qua IOT_GATEWAY_URL).
    // Mặc định "hub": backend tự nghe MQTT, không cần gateway Python.
    const useHub = (process.env.IOT_SOURCE || 'hub').toLowerCase() !== 'gateway';
    if (useHub) {
      mqttBroker = await startEmbeddedBroker();
      deviceHub = createDeviceHub();
      deviceHub.start();
      setLiveDeviceSource(deviceHub);
    }

    const app = await createApp({ liveDeviceOptions: { deviceHub } });
    stopPrivacyRetention = startPrivacyRetention();
    stopDeviceObserver = createDeviceObserver().start();
    stopPushWorker = startPushWorker();

    envBridge = createEnvironmentSensorBridge(app.locals.environmentSensorTelemetry);
    envBridge.start();

    const HOST = process.env.HOST || '0.0.0.0';
    const server = app.listen(PORT, HOST, () => {
      console.log(`[Server] Máy chủ backend đang lắng nghe tại http://${HOST}:${PORT}`);
    });

    let shuttingDown = false;
    const gracefulShutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`\n[Server] Nhận tín hiệu ${signal}. Đang đóng các kết nối...`);
      await envBridge?.close();
      setLiveDeviceSource(null);
      await deviceHub?.close();
      await mqttBroker?.close();
      stopPrivacyRetention?.();
      stopDeviceObserver?.();
      stopPushWorker?.();
      server.close(async () => {
        try {
          if (isDbConnected) await disconnectDB();
          console.log('[Server] Đã đóng máy chủ an toàn.');
          process.exit(0);
        } catch {
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    return { app, server, gracefulShutdown };
  } catch (error) {
    console.error(`[Server Error] Lỗi nghiêm trọng khi khởi động máy chủ: ${error.message}`);
    await envBridge?.close();
    setLiveDeviceSource(null);
    await deviceHub?.close();
    await mqttBroker?.close();
    stopPrivacyRetention?.();
    stopDeviceObserver?.();
    stopPushWorker?.();
    if (isDbConnected) {
      try {
        await disconnectDB();
      } catch {}
    }
    process.exit(1);
  }
}

const isMainEntry = Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (isMainEntry) {
  dotenv.config();
  void startServer({ envLoaded: true });
}
