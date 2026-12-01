import { sessionCookieOptions } from './config/sessionCookie.js';
import { idleTimeoutMs } from './services/securityPolicy.js';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseAllowedOrigins } from './middleware/csrf.js';
import errorHandler from './middleware/errorHandler.js';
import { EnvironmentSensorTelemetry } from '../modules/environment-sensor/telemetry.js';
import { parseTrustProxyConfig } from './utils/trustProxyParser.js';
import { initDatabaseIndexes } from './config/initIndexes.js';
import { registerApiRoutes } from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const releaseApkPath = path.resolve(__dirname, '../../mobile/android/app/build/outputs/apk/release/app-release.apk');

/**
 * Khởi tạo ứng dụng Express và cấu hình các middleware an toàn.
 * Chỉ sẵn sàng nhận request khi MongoDB và Session store đã kết nối và khởi tạo xong.
 *
 * @param {object} options Các tùy chọn khởi tạo (dùng cho môi trường tùy biến hoặc kiểm thử)
 * @returns {Promise<express.Application>}
 */
export async function createApp(options = {}) {
  const app = express();
  idleTimeoutMs();
  app.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

  const rawTrustProxy = options.trustProxy !== undefined
    ? options.trustProxy
    : process.env.TRUST_PROXY;
  const parsedTrustProxy = parseTrustProxyConfig(rawTrustProxy);
  app.set('trust proxy', parsedTrustProxy);

  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET;
  if (!sessionSecret || (process.env.NODE_ENV === 'production' && sessionSecret.length < 32)) {
    throw new Error('Thiếu cấu hình SESSION_SECRET trong biến môi trường.');
  }

  app.use(express.json({ limit: '10kb', strict: false }));
  app.use(cookieParser());

  const allowedOrigins = options.allowedOrigins || parseAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    })
  );

  if (!options.skipUserInit) {
    await initDatabaseIndexes();
  }

  let store = options.sessionStore;
  if (!store) {
    if (mongoose.connection.readyState === 0) {
      throw new Error('MongoDB chưa được kết nối trước khi khởi tạo Session Store.');
    }
    store = MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: 'sessions',
      ttl: 14 * 24 * 60 * 60
    });

    await store.collectionP;
  }

  app.locals.sessionStore = store;

  app.use(
    session({
      name: 'shp_sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store,
      cookie: {
        ...sessionCookieOptions(),
        maxAge: 24 * 60 * 60 * 1000
      }
    })
  );

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'UP',
      time: new Date().toISOString()
    });
  });

  app.get('/download-app', (req, res) => {
    if (fs.existsSync(releaseApkPath)) {
      res.download(releaseApkPath, 'SmartHome.apk');
    } else {
      res.status(404).json({ success: false, message: 'APK Release chưa được tạo trên máy chủ.' });
    }
  });

  const envTelemetry = options.environmentSensorTelemetry || new EnvironmentSensorTelemetry();
  app.locals.environmentSensorTelemetry = envTelemetry;

  registerApiRoutes(app, options, { envTelemetry });

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      code: 'NOT_FOUND',
      message: `Đường dẫn ${req.method} ${req.originalUrl} không tồn tại trên hệ thống.`
    });
  });

  app.use(errorHandler);

  return app;
}

export default createApp;
