import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import express from 'express';
import session from 'express-session';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import UserSession from '../src/models/UserSession.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import DeviceObservation from '../src/models/DeviceObservation.js';
import Notification from '../src/models/Notification.js';
import ActivityLog from '../src/models/ActivityLog.js';
import SupportRequest from '../src/models/SupportRequest.js';
import { createSupportRouter } from '../src/routes/supportRoutes.js';
import { createPrivacyDataRouter } from '../src/routes/privacyDataRoutes.js';

describe('Support Requests & Privacy Data Preview/Export Tests', () => {
  let app;
  let ownerUser;
  let viewerUser;
  let mockSendEmail;
  let isEmailConfiguredMock;

  beforeAll(async () => {
    await connectDB('mongodb://127.0.0.1:27017/smart_home_privacy_test');
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    mockSendEmail = vi.fn().mockResolvedValue({ messageId: 'test-msg-123' });
    isEmailConfiguredMock = vi.fn().mockReturnValue(true);

    // Setup dummy express app with authentication mock
    app = express();
    app.use(express.json());

    // Clean test collections
    await User.deleteMany({});
    await UserSession.deleteMany({});
    await RegisteredDevice.deleteMany({});
    await DeviceObservation.deleteMany({});
    await Notification.deleteMany({});
    await ActivityLog.deleteMany({});
    await SupportRequest.deleteMany({});

    ownerUser = await User.create({
      name: 'Chủ sở hữu Test',
      email: 'owner@example.com',
      passwordHash: 'hashed_password_123',
      role: 'member'
    });

    viewerUser = await User.create({
      name: 'Người xem Test',
      email: 'viewer@example.com',
      passwordHash: 'hashed_password_456',
      role: 'viewer'
    });

    const testDevice = await RegisteredDevice.create({
      deviceId: 'environment-sensor',
      code: 'CBMT01',
      customName: 'Cảm biến phòng khách',
      ownerUserId: ownerUser._id,
      viewerUserIds: [viewerUser._id],
      claimSecretHash: 'secret_hash_not_exposed',
      ownershipEpoch: 1,
      collectionEnabled: true,
      claimedAt: new Date()
    });

    await DeviceObservation.create({
      deviceId: 'environment-sensor',
      observedAt: new Date(),
      expiresAt: new Date(Date.now() + 86400000),
      fresh: true,
      brokerConnected: true,
      data: { temperature: 28.5, humidity: 65, gasRaw: 420 },
      ownershipEpoch: 1
    });

    await Notification.create({
      userId: ownerUser._id,
      eventCode: 'DEVICE_ALERT',
      type: 'deviceDisconnected',
      severity: 'warning',
      dedupKey: `alert-test-${Date.now()}`,
      params: { deviceName: 'CBMT01' },
      isRead: false,
      createdAt: new Date()
    });

    // Custom auth middleware for testing
    let currentAuthUser = ownerUser;
    const testAuth = (req, res, next) => {
      req.user = currentAuthUser;
      next();
    };

    const noAuth = (req, res, next) => {
      return res.status(401).json({ success: false, code: 'UNAUTHORIZED' });
    };

    const noCsrf = (req, res, next) => next();

    app.use('/api/support', createSupportRouter({
      auth: (req, res, next) => req.headers['x-no-auth'] ? noAuth(req, res, next) : testAuth(req, res, next),
      csrf: noCsrf,
      sendEmailImpl: mockSendEmail,
      isConfiguredImpl: isEmailConfiguredMock,
      supportToEmail: 'locaz5783@gmail.com'
    }));

    app.use('/api/privacy-data', createPrivacyDataRouter({
      auth: (req, res, next) => req.headers['x-no-auth'] ? noAuth(req, res, next) : testAuth(req, res, next),
      csrf: noCsrf
    }));

    app._switchUser = (user) => {
      currentAuthUser = user;
    };
  });

  describe('TASK D: Support Request API (POST /api/support/requests)', () => {
    it('1. Trả về 401 khi chưa xác thực', async () => {
      const res = await request(app)
        .post('/api/support/requests')
        .set('x-no-auth', 'true')
        .send({ topic: 'account', message: 'Tôi cần hỗ trợ tài khoản này rất gấp.' });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('2. Trả về 400 khi chủ đề không hợp lệ', async () => {
      const res = await request(app)
        .post('/api/support/requests')
        .send({ topic: 'invalid_topic', message: 'Tôi cần hỗ trợ tài khoản này rất gấp.' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_TOPIC');
    });

    it('3. Trả về 400 khi tin nhắn quá ngắn (< 20 ký tự)', async () => {
      const res = await request(app)
        .post('/api/support/requests')
        .send({ topic: 'device', message: 'Lỗi thiết bị' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('MESSAGE_TOO_SHORT');
    });

    it('4. Trả về 503 khi SMTP chưa cấu hình, kèm email và requestId để người dùng gửi mailto', async () => {
      isEmailConfiguredMock.mockReturnValue(false);

      const res = await request(app)
        .post('/api/support/requests')
        .send({
          topic: 'bug',
          message: 'Ứng dụng bị đơ khi kiểm tra kết nối qua mạng Wi-Fi.'
        });

      expect(res.status).toBe(503);
      expect(res.body.code).toBe('EMAIL_NOT_CONFIGURED');
      expect(res.body.data.supportEmail).toBe('locaz5783@gmail.com');
      expect(res.body.data.requestId).toMatch(/^SR-/);

      const doc = await SupportRequest.findOne({ requestId: res.body.data.requestId });
      expect(doc).toBeTruthy();
      expect(doc.status).toBe('FAILED_CONFIG');
    });

    it('5. Gửi email thành công tới locaz5783@gmail.com và lưu SupportRequest status SENT', async () => {
      const res = await request(app)
        .post('/api/support/requests')
        .send({
          topic: 'alerts',
          fullName: 'Chủ nhà Test',
          message: 'Cảnh báo nồng độ gas gửi về hơi chậm hơn bình thường 10 giây.',
          includeDiagnostics: true,
          diagnostics: { appVersion: '1.0.0', platform: 'Android 15' },
          recipientEmail: 'hacker@example.com' // Cố tình truyền email khác
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.requestId).toMatch(/^SR-/);

      // Email người nhận luôn là locaz5783@gmail.com, không bị client giả mạo
      expect(mockSendEmail).toHaveBeenCalledTimes(1);
      const emailArgs = mockSendEmail.mock.calls[0][0];
      expect(emailArgs.to).toBe('locaz5783@gmail.com');
      expect(emailArgs.subject).toContain('[Cảnh báo]');
      expect(emailArgs.subject).toContain(res.body.data.requestId);
      expect(emailArgs.text).toContain('Chủ nhà Test');
      expect(emailArgs.text).toContain('owner@example.com');

      const doc = await SupportRequest.findOne({ requestId: res.body.data.requestId });
      expect(doc.status).toBe('SENT');
      expect(doc.recipientEmail).toBe('locaz5783@gmail.com');
    });
  });

  describe('TASK C: Privacy Data Preview & Export (POST /preview & POST /export)', () => {
    it('1. Xem trước dữ liệu (POST /preview) trả về đúng counts, samples và redactedFields', async () => {
      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['profile', 'devices', 'telemetry', 'alerts'],
          days: 30
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.counts.profile).toBe(1);
      expect(res.body.data.counts.devices).toBe(1);
      expect(res.body.data.counts.telemetry).toBe(1);
      expect(res.body.data.counts.alerts).toBe(1);

      // Redacted fields an toàn
      expect(res.body.data.redactedFields).toContain('pairingSecret');
      expect(res.body.data.redactedFields).toContain('passwordHash');

      // Sample dữ liệu thật không rò rỉ secret
      const sampleDev = res.body.data.samples.devices[0];
      expect(sampleDev.pairingSecret).toBeUndefined();
      expect(sampleDev.pairingSecretHash).toBeUndefined();
      expect(sampleDev.id).toBe('environment-sensor');
    });

    it('2. Chống IDOR / Viewer cố tình xem/xuất telemetry thiết bị không sở hữu: trả về 403', async () => {
      // Đổi sang tài khoản Viewer (không sở hữu thiết bị nào)
      app._switchUser(viewerUser);

      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['telemetry'],
          days: 30
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_VIEWER_EXPORT');
    });

    it('3. Xuất dữ liệu định dạng CSV (POST /export) có UTF-8 BOM và không chứa secrets', async () => {
      const res = await request(app)
        .post('/api/privacy-data/export')
        .send({
          groups: ['profile', 'devices', 'telemetry', 'alerts'],
          format: 'csv'
        });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="privacy-export-');

      // BOM kiểm tra
      const text = res.text;
      expect(text.charCodeAt(0)).toBe(0xFEFF);
      expect(text).toContain('Ho_So');
      expect(text).toContain('owner@example.com');
      expect(text).toContain('Du_Lieu_Cam_Bien');

      // Không chứa pairingSecret hay passwordHash
      expect(text).not.toContain('secret_hash_not_exposed');
      expect(text).not.toContain('hashed_password_123');
    });

    it('4. Xuất dữ liệu định dạng JSON (POST /export format=json)', async () => {
      const res = await request(app)
        .post('/api/privacy-data/export')
        .send({
          groups: ['profile', 'devices'],
          format: 'json'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.email).toBe('owner@example.com');
      expect(res.body.data.devices[0].role).toBe('owner');
    });

    it('5. Xuất dữ liệu định dạng PDF Data (POST /export format=pdf_data)', async () => {
      const res = await request(app)
        .post('/api/privacy-data/export')
        .send({
          groups: ['profile', 'devices', 'alerts'],
          format: 'pdf_data'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('BÁO CÁO MINH BẠCH VÀ QUYỀN RIÊNG TƯ DỮ LIỆU');
      expect(res.body.data.author).toBe('Chủ sở hữu Test');
      expect(res.body.data.summary.devicesCount).toBe(1);
    });
  });
});
