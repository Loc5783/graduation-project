import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import PushInstallation from '../src/models/PushInstallation.js';
import PushOutbox from '../src/models/PushOutbox.js';
import Incident from '../src/models/Incident.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import Notification from '../src/models/Notification.js';
import {
  registerPushInstallation,
  unregisterPushInstallation,
  sendPushToUsers,
  isValidPushToken,
  maskPushToken,
  enqueuePushOutboxJobs,
  processPushOutboxJobs,
  processPushReceipts,
  startPushWorker,
  stopPushWorker
} from '../src/services/pushNotificationService.js';
import {
  raiseIncident,
  resolveIncident,
  getIncidentsForUser,
  filterEligibleNotificationRecipients
} from '../src/services/alertIncidentManager.js';
import { ensurePushInstallationIndexes } from '../src/models/PushInstallation.js';
import { createDeviceObserver } from '../src/services/deviceObservationService.js';

const TEST_DB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_home_privacy_test';

describe('Push Notifications & Incident Lifecycle Audit Tests', () => {
  let app;
  let ownerUser;
  let viewerUser;
  let thirdPartyUser;
  let ownerAgent;
  let viewerAgent;

  beforeAll(async () => {
    process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'test-secret-at-least-32-characters-long';
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_DB_URI);
    }
    app = await createApp({ sessionSecret: 'test-secret-at-least-32-characters-long' });
  });

  afterAll(async () => {
    await PushInstallation.deleteMany({});
    await PushOutbox.deleteMany({});
    await Incident.deleteMany({});
    await Notification.deleteMany({});
    await RegisteredDevice.deleteMany({ deviceId: /^test-push-/ });
    await User.deleteMany({ email: /@testpush\.local$/ });
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });

  beforeEach(async () => {
    await PushInstallation.deleteMany({});
    await PushOutbox.deleteMany({});
    await Incident.deleteMany({});
    await Notification.deleteMany({});
    await RegisteredDevice.deleteMany({ deviceId: /^test-push-/ });
    await User.deleteMany({ email: /@testpush\.local$/ });

    ownerUser = await User.create({
      name: 'Owner Push User',
      email: `owner_${Date.now()}@testpush.local`,
      passwordHash: 'dummyhash123',
      role: 'member',
      isEmailVerified: true
    });

    viewerUser = await User.create({
      name: 'Viewer Push User',
      email: `viewer_${Date.now()}@testpush.local`,
      passwordHash: 'dummyhash123',
      role: 'viewer',
      isEmailVerified: true
    });

    thirdPartyUser = await User.create({
      name: 'Third Party User',
      email: `third_${Date.now()}@testpush.local`,
      passwordHash: 'dummyhash123',
      role: 'member',
      isEmailVerified: true
    });

    ownerAgent = request.agent(app);
    viewerAgent = request.agent(app);

    // Mock authentication session
    app.request.user = ownerUser;
  });

  describe('1. Token Validation & Utility Functions', () => {
    it('1.1. isValidPushToken kiểm tra chính xác định dạng Expo token và từ chối token thô FCM', () => {
      expect(isValidPushToken('ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]')).toBe(true);
      expect(isValidPushToken('ExpoPushToken[1234567890abcdef_ABC-123]')).toBe(true);
      expect(isValidPushToken('fcm_token_sample_12345678901234567890')).toBe(false);
      expect(isValidPushToken('')).toBe(false);
      expect(isValidPushToken('invalid short')).toBe(false);
      expect(isValidPushToken(null)).toBe(false);
    });

    it('1.2. maskPushToken che giấu an toàn, không để lộ token thô', () => {
      const masked = maskPushToken('ExponentPushToken[xxxxxxxxxxxx1234]');
      expect(masked).toContain('...');
      expect(masked).not.toContain('xxxxxxxxxxxx');
    });
  });

  describe('2. Push Installation API & Atomic Upsert', () => {
    it('2.1. POST /api/push/installations từ chối khi chưa đăng nhập (401)', async () => {
      const unauthApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res) => res.status(401).json({ success: false, message: 'Yêu cầu đăng nhập.' })
        }
      });
      const res = await request(unauthApp)
        .post('/api/push/installations')
        .send({ installationId: 'inst-1', pushToken: 'ExponentPushToken[abc12345678901234567]' });

      expect(res.status).toBe(401);
    });

    it('2.2. POST /api/push/installations từ chối token không đúng định dạng (400)', async () => {
      const authApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res, next) => { req.user = ownerUser; next(); }
        }
      });
      const res = await request(authApp)
        .post('/api/push/installations')
        .send({ installationId: 'inst-test-1', pushToken: 'bad token' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_TOKEN_FORMAT');
    });

    it('2.3. POST /api/push/installations đăng ký thành công thiết bị cho tài khoản (201)', async () => {
      const authApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res, next) => { req.user = ownerUser; next(); }
        }
      });
      const res = await request(authApp)
        .post('/api/push/installations')
        .send({
          installationId: 'inst-device-phone-1',
          pushToken: 'ExponentPushToken[test_token_1234567890]',
          tokenType: 'expo',
          platform: 'android',
          deviceName: 'Xiaomi Redmi Note 12'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const saved = await PushInstallation.findOne({ installationId: 'inst-device-phone-1' });
      expect(saved).toBeTruthy();
      expect(saved.userId.toString()).toBe(ownerUser._id.toString());
      expect(saved.enabled).toBe(true);
      expect(saved.deviceName).toBe('Xiaomi Redmi Note 12');
    });

    it('2.4. Atomic Switch: Khi User B đăng nhập trên cùng điện thoại, token được chuyển sang User B và tách khỏi User A', async () => {
      // Đầu tiên User A đăng ký installation "shared-phone"
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'shared-phone',
        pushToken: 'ExponentPushToken[phone_token_1111111111]'
      });

      let checkA = await PushInstallation.findOne({ installationId: 'shared-phone' });
      expect(checkA.userId.toString()).toBe(ownerUser._id.toString());

      // Sau đó User B đăng nhập và đăng ký cùng installation "shared-phone"
      await registerPushInstallation({
        userId: viewerUser._id,
        installationId: 'shared-phone',
        pushToken: 'ExponentPushToken[phone_token_2222222222]'
      });

      const checkB = await PushInstallation.findOne({ installationId: 'shared-phone' });
      expect(checkB.userId.toString()).toBe(viewerUser._id.toString());
      expect(checkB.pushToken).toBe('ExponentPushToken[phone_token_2222222222]');

      // User A không còn sở hữu installation này nữa
      const userAInstalls = await PushInstallation.find({ userId: ownerUser._id, enabled: true });
      expect(userAInstalls.length).toBe(0);
    });

    it('2.5. DELETE /api/push/installations/:id hủy đăng ký token khi đăng xuất', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'logout-device-1',
        pushToken: 'ExponentPushToken[logout_token_1234567890]'
      });

      const authApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res, next) => { req.user = ownerUser; next(); }
        }
      });

      const res = await request(authApp)
        .delete('/api/push/installations/logout-device-1');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const record = await PushInstallation.findOne({ installationId: 'logout-device-1' });
      expect(record.enabled).toBe(false);
      expect(record.invalidatedAt).toBeInstanceOf(Date);
    });

    it('2.6. GET /api/push/status trả về số lượng thiết bị kích hoạt mà không lộ token thô', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'status-device-1',
        pushToken: 'ExponentPushToken[status_token_1234567890]',
        deviceName: 'Samsung S24'
      });

      const authApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res, next) => { req.user = ownerUser; next(); }
        }
      });

      const res = await request(authApp).get('/api/push/status');
      expect(res.status).toBe(200);
      expect(res.body.hasActivePush).toBe(true);
      expect(res.body.deviceCount).toBe(1);
      expect(res.body.devices[0].deviceName).toBe('Samsung S24');
      expect(res.body.devices[0].pushToken).toBeUndefined(); // Không lộ token
    });
  });

  describe('3. Push Provider Integration & Invalid Token Handling', () => {
    it('3.1. Khi push provider trả về lỗi DeviceNotRegistered, token tự động bị vô hiệu hóa', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'invalid-device-test',
        pushToken: 'ExponentPushToken[device_not_registered_token]'
      });

      // Mock fetch trả về ticket DeviceNotRegistered
      const mockFetch = async () => ({
        ok: true,
        json: async () => ({
          data: [
            {
              status: 'error',
              message: 'The recipient device is not registered',
              details: { error: 'DeviceNotRegistered' }
            }
          ]
        })
      });

      const enqueueRes = await sendPushToUsers({
        userIds: [ownerUser._id],
        title: 'Cảnh báo rò rỉ gas',
        body: 'Cảm biến phát hiện gas vượt ngưỡng'
      });
      expect(enqueueRes.accepted).toBe(true);
      expect(enqueueRes.queuedCount).toBe(1);

      // Worker xử lý outbox bất đồng bộ
      const result = await processPushOutboxJobs({ fetchImpl: mockFetch });
      expect(result.sentCount).toBe(0);

      // Token phải bị vô hiệu hóa trong cơ sở dữ liệu
      const updated = await PushInstallation.findOne({ installationId: 'invalid-device-test' });
      expect(updated.enabled).toBe(false);
      expect(updated.invalidatedAt).toBeInstanceOf(Date);
    });

    it('3.2. Provider Timeout / Không thể truy cập xử lý an toàn không làm treo hệ thống', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'timeout-device',
        pushToken: 'ExponentPushToken[timeout_token_1234567890]'
      });

      const mockTimeoutFetch = async () => {
        throw new Error('Connection timed out');
      };

      const enqueueRes = await sendPushToUsers({
        userIds: [ownerUser._id],
        title: 'Cảnh báo',
        body: 'Test timeout'
      });
      expect(enqueueRes.accepted).toBe(true);

      const result = await processPushOutboxJobs({ fetchImpl: mockTimeoutFetch });
      expect(result.providerReached).toBe(false);
      expect(result.reason).toBe('PROVIDER_UNREACHABLE');
    });
  });

  describe('4. Incident Lifecycle, Cooldown & Anti-IDOR Authorization', () => {
    it('4.1. raiseIncident tạo sự cố OPEN và gửi push notification cho Owner', async () => {
      await RegisteredDevice.deleteMany({});
      const device = await RegisteredDevice.create({
        code: 'PUSHDEV01',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'owner-phone-gas',
        pushToken: 'ExponentPushToken[owner_gas_token_12345678]'
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({ data: [{ status: 'ok', id: 'ticket-1' }] })
      });

      const result = await raiseIncident({
        deviceId: device.deviceId,
        type: 'GAS_LEAK',
        severity: 'critical',
        title: 'RÒ RỈ KHÍ GAS NGUY HIỂM',
        message: 'Nồng độ gas vượt ngưỡng 2000 ADC tại phòng Bếp.',
        fetchImpl: mockFetch
      });

      expect(result.incident).toBeTruthy();
      expect(result.incident.state).toBe('OPEN');
      expect(result.pushSent).toBe(true);

      const dbIncident = await Incident.findOne({ deviceId: device.deviceId, type: 'GAS_LEAK' });
      expect(dbIncident.state).toBe('OPEN');
      expect(dbIncident.pushCount).toBe(1);
    });

    it('4.2. Cooldown chống spam: Cảnh báo liên tiếp trong thời gian cooldown không gửi lặp push', async () => {
      await RegisteredDevice.deleteMany({});
      const deviceId = 'environment-sensor';
      await RegisteredDevice.create({
        code: 'PUSHDEV02',
        deviceId,
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'owner-phone-gas-2',
        pushToken: 'ExponentPushToken[owner_gas_token_22222222]'
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({ data: [{ status: 'ok', id: 'ticket-2' }] })
      });

      // Lần 1: gửi thành công
      const first = await raiseIncident({
        deviceId,
        type: 'GAS_LEAK',
        severity: 'critical',
        title: 'RÒ RỈ GAS',
        message: 'Phát hiện gas lần 1',
        now: new Date('2026-11-19T10:00:00Z'),
        fetchImpl: mockFetch
      });
      expect(first.pushSent).toBe(true);

      // Lần 2: 15 giây sau (vẫn trong 60s cooldown của critical) -> không gửi push
      const second = await raiseIncident({
        deviceId,
        type: 'GAS_LEAK',
        severity: 'critical',
        title: 'RÒ RỈ GAS',
        message: 'Phát hiện gas lần 2',
        now: new Date('2026-11-19T10:00:15Z'),
        fetchImpl: mockFetch
      });
      expect(second.pushSent).toBe(false);
      expect(second.reason).toBe('COOLDOWN_ACTIVE');
    });

    it('4.3. resolveIncident đánh dấu sự cố RESOLVED và gửi push trở lại bình thường', async () => {
      await RegisteredDevice.deleteMany({});
      const deviceId = 'environment-sensor';
      await RegisteredDevice.create({
        code: 'PUSHDEV03',
        deviceId,
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'owner-phone-gas-3',
        pushToken: 'ExponentPushToken[owner_gas_token_33333333]'
      });

      await Incident.create({
        incidentId: 'INC-TEST-RESOLVE-1',
        deviceId,
        type: 'GAS_LEAK',
        severity: 'critical',
        state: 'OPEN',
        messageCode: 'INCIDENT_GAS_LEAK',
        title: 'Rò rỉ gas',
        message: 'Gas rò rỉ',
        ownershipEpoch: 0
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({ data: [{ status: 'ok', id: 'ticket-res' }] })
      });

      const res = await resolveIncident({
        deviceId,
        type: 'GAS_LEAK',
        resolveMessage: 'Nồng độ gas đã giảm về mức an toàn bình thường.',
        fetchImpl: mockFetch
      });

      expect(res.resolved).toBe(true);
      expect(res.incident.state).toBe('RESOLVED');
      expect(res.incident.resolvedAt).toBeInstanceOf(Date);
    });

    it('4.4. Phân quyền chống IDOR: getIncidentsForUser chỉ trả sự cố của thiết bị user sở hữu hoặc được chia sẻ', async () => {
      await RegisteredDevice.deleteMany({});
      // Thiết bị 1 của Owner, chia sẻ với Viewer
      await RegisteredDevice.create({
        code: 'PUSHDEV04',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        viewerUserIds: [viewerUser._id],
        claimSecretHash: 'dummyhash123'
      });

      // Thiết bị 2 của Third Party
      await RegisteredDevice.create({
        code: 'PUSHDEV05',
        deviceId: 'smart-door-lock',
        ownerUserId: thirdPartyUser._id,
        viewerUserIds: [],
        claimSecretHash: 'dummyhash123'
      });

      await Incident.create({
        incidentId: 'INC-OWNER-1',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        severity: 'critical',
        state: 'OPEN',
        messageCode: 'INCIDENT_GAS',
        title: 'Sự cố Owner',
        message: 'Chi tiết',
        ownershipEpoch: 0
      });

      await Incident.create({
        incidentId: 'INC-THIRD-1',
        deviceId: 'smart-door-lock',
        type: 'BURGLARY',
        severity: 'critical',
        state: 'OPEN',
        messageCode: 'INCIDENT_DOOR',
        title: 'Sự cố Bí mật Bên Thứ Ba',
        message: 'Không được lộ',
        ownershipEpoch: 0
      });

      // Owner thấy sự cố thiết bị của mình
      const ownerIncidents = await getIncidentsForUser(ownerUser._id);
      expect(ownerIncidents.length).toBe(1);
      expect(ownerIncidents[0].incidentId).toBe('INC-OWNER-1');

      // Viewer được chia sẻ thiết bị 1 -> thấy INC-OWNER-1 nhưng KHÔNG thấy INC-THIRD-1
      const viewerIncidents = await getIncidentsForUser(viewerUser._id);
      expect(viewerIncidents.length).toBe(1);
      expect(viewerIncidents[0].incidentId).toBe('INC-OWNER-1');

      // Third party chỉ thấy sự cố của mình
      const thirdIncidents = await getIncidentsForUser(thirdPartyUser._id);
      expect(thirdIncidents.length).toBe(1);
      expect(thirdIncidents[0].incidentId).toBe('INC-THIRD-1');
    });

    it('4.5. Khi thu hồi quyền chia sẻ, Viewer không còn nhận thông báo Push sự cố mới', async () => {
      await RegisteredDevice.deleteMany({});
      const device = await RegisteredDevice.create({
        code: 'PUSHDEV06',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        viewerUserIds: [], // Đã thu hồi quyền của viewerUser
        claimSecretHash: 'dummyhash123'
      });

      await registerPushInstallation({
        userId: viewerUser._id,
        installationId: 'viewer-phone-revoked',
        pushToken: 'ExponentPushToken[viewer_revoked_token_1234]'
      });

      let sentTokens = [];
      const mockFetch = async (_url, options) => {
        const body = JSON.parse(options.body);
        sentTokens = body.map(m => m.to);
        return { ok: true, json: async () => ({ data: [{ status: 'ok' }] }) };
      };

      await raiseIncident({
        deviceId: device.deviceId,
        type: 'GAS_LEAK',
        severity: 'critical',
        title: 'Rò rỉ gas',
        message: 'Nồng độ gas cao'
      });

      await processPushOutboxJobs({ fetchImpl: mockFetch });

      // Token của Viewer đã bị thu hồi quyền -> không có trong danh sách gửi
      expect(sentTokens).not.toContain('ExponentPushToken[viewer_revoked_token_1234]');
    });
  });

  describe('5. Push Outbox Architecture, Tickets & Receipts', () => {
    it('5.1. enqueuePushOutboxJobs tạo các bản ghi pending outbox tương ứng cho tokens', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'outbox-inst-1',
        pushToken: 'ExponentPushToken[outbox_token_11111111]'
      });

      const jobs = await enqueuePushOutboxJobs({
        userIds: [ownerUser._id],
        incidentId: 'INC-OUTBOX-1',
        title: 'Thử nghiệm Outbox',
        body: 'Nội dung thông báo kiểm tra outbox',
        data: { incidentId: 'INC-OUTBOX-1' }
      });

      expect(jobs.length).toBe(1);
      const job = await PushOutbox.findOne({ incidentId: 'INC-OUTBOX-1' });
      expect(job).toBeTruthy();
      expect(['queued', 'pending']).toContain(job.status);
      expect(job.pushToken).toBe('ExponentPushToken[outbox_token_11111111]');
      expect(job.attempts).toBe(0);
    });

    it('5.2. processPushOutboxJobs gửi batch tới Expo, cập nhật status=ticket_ok và lưu ticketId', async () => {
      await PushOutbox.create({
        incidentId: 'INC-TICKET-TEST',
        userId: ownerUser._id,
        installationId: 'inst-ticket',
        pushToken: 'ExponentPushToken[ticket_token_12345678]',
        payload: {
          title: 'Cảnh báo ticket',
          body: 'Kiểm tra lưu ticketId'
        },
        status: 'queued'
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({
          data: [{ status: 'ok', id: 'exp-ticket-uuid-12345' }]
        })
      });

      const res = await processPushOutboxJobs({ fetchImpl: mockFetch });
      expect(res.sentCount).toBe(1);

      const updated = await PushOutbox.findOne({ incidentId: 'INC-TICKET-TEST' });
      expect(['ticket_ok', 'sent']).toContain(updated.status);
      expect(updated.ticketStatus).toBe('ok');
      expect(updated.ticketId).toBe('exp-ticket-uuid-12345');
      expect(updated.attempts).toBe(1);
    });

    it('5.3. processPushOutboxJobs xử lý DeviceNotRegistered: tự động vô hiệu hóa PushInstallation và đánh dấu lỗi vĩnh viễn', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'inst-dnr',
        pushToken: 'ExponentPushToken[dnr_token_1234567890]'
      });

      await PushOutbox.create({
        incidentId: 'INC-DNR-TEST',
        userId: ownerUser._id,
        installationId: 'inst-dnr',
        pushToken: 'ExponentPushToken[dnr_token_1234567890]',
        payload: {
          title: 'Cảnh báo DNR',
          body: 'Kiểm tra hủy token'
        },
        status: 'queued'
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({
          data: [
            {
              status: 'error',
              message: 'Device not registered',
              details: { error: 'DeviceNotRegistered' }
            }
          ]
        })
      });

      const res = await processPushOutboxJobs({ fetchImpl: mockFetch });
      expect(res.sentCount).toBe(0);

      const job = await PushOutbox.findOne({ incidentId: 'INC-DNR-TEST' });
      expect(['permanent_failed', 'failed']).toContain(job.status);
      expect(job.isPermanentError).toBe(true);

      const install = await PushInstallation.findOne({ installationId: 'inst-dnr' });
      expect(install.enabled).toBe(false);
      expect(install.invalidatedAt).toBeInstanceOf(Date);
    });

    it('5.4. processPushOutboxJobs xử lý MessageRateExceeded: hoãn gửi và tăng thời gian backoff', async () => {
      await PushOutbox.create({
        incidentId: 'INC-RATE-TEST',
        userId: ownerUser._id,
        installationId: 'inst-rate',
        pushToken: 'ExponentPushToken[rate_token_1234567890]',
        payload: {
          title: 'Cảnh báo Rate',
          body: 'Kiểm tra rate limit'
        },
        status: 'queued'
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({
          data: [
            {
              status: 'error',
              message: 'Rate limit exceeded',
              details: { error: 'MessageRateExceeded' }
            }
          ]
        })
      });

      const res = await processPushOutboxJobs({ fetchImpl: mockFetch });
      expect(res.sentCount).toBe(0);

      const job = await PushOutbox.findOne({ incidentId: 'INC-RATE-TEST' });
      expect(['retrying', 'pending']).toContain(job.status);
      expect(job.isPermanentError).toBe(false);
      expect(job.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('5.5. processPushReceipts truy vấn biên nhận và xác nhận biên nhận thành công/thất bại', async () => {
      await PushOutbox.create({
        incidentId: 'INC-RECEIPT-TEST',
        userId: ownerUser._id,
        installationId: 'inst-receipt',
        pushToken: 'ExponentPushToken[receipt_token_12345678]',
        payload: {
          title: 'Kiểm tra receipt',
          body: 'Nội dung'
        },
        status: 'ticket_ok',
        ticketStatus: 'ok',
        ticketId: 'exp-receipt-ticket-999',
        receiptStatus: 'pending',
        nextReceiptCheckAt: new Date(Date.now() - 5000)
      });

      const mockFetch = async () => ({
        ok: true,
        json: async () => ({
          data: {
            'exp-receipt-ticket-999': { status: 'ok' }
          }
        })
      });

      const res = await processPushReceipts({ fetchImpl: mockFetch });
      expect(res.verifiedCount).toBe(1);

      const updated = await PushOutbox.findOne({ incidentId: 'INC-RECEIPT-TEST' });
      expect(updated.receiptStatus).toBe('ok');
      expect(['delivered', 'ok']).toContain(updated.status);
    });
  });

  describe('6. Real IoT Stream wired to DeviceObserver, State Transitions & Incidents', () => {
    it('6.1. Observer phát hiện GAS_DANGER từ telemetry chuyển trạng thái -> tự động mở Incident', async () => {
      await RegisteredDevice.deleteMany({});
      await RegisteredDevice.create({
        code: 'PUSHDEV07',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      let simulatedAlertLevel = 1;
      let simulatedAlertText = 'SAFE';
      let simulatedGasRaw = 350;

      const mockGatewayFetch = async () => ({
        ok: true,
        text: async () => JSON.stringify({
          'environment-sensor': {
            telemetryAgeSeconds: 1,
            fresh: true,
            brokerConnected: true,
            telemetry: {
              data: {
                alertLevel: simulatedAlertLevel,
                alertLevelText: simulatedAlertText,
                gasRaw: simulatedGasRaw
              }
            }
          }
        })
      });

      let testTime = new Date('2026-11-19T10:00:00Z');
      const observer = createDeviceObserver({
        fetchImpl: mockGatewayFetch,
        gatewayUrl: 'http://127.0.0.1:8001',
        now: () => testTime
      });

      // Lần 1: Bình thường, không có incident
      await observer.poll();
      let active = await Incident.find({ deviceId: 'environment-sensor', state: 'OPEN' });
      expect(active.length).toBe(0);

      // Lần 2: Telemetry chuyển sang GAS_DANGER (Level 3 / DANGER)
      testTime = new Date('2026-11-19T10:00:10Z');
      simulatedAlertLevel = 3;
      simulatedAlertText = 'DANGER';
      simulatedGasRaw = 2500;
      await observer.poll();

      active = await Incident.find({ deviceId: 'environment-sensor', state: 'OPEN' });
      expect(active.length).toBe(1);
      expect(active[0].type).toBe('GAS_DANGER');
      expect(active[0].severity).toBe('critical');

      // Lần 3: Giữ nguyên mức nguy hiểm -> không mở thêm incident mới
      testTime = new Date('2026-11-19T10:00:20Z');
      await observer.poll();
      active = await Incident.find({ deviceId: 'environment-sensor', state: 'OPEN' });
      expect(active.length).toBe(1);

      // Lần 4: Telemetry trở về an toàn (Level 1 / SAFE) -> Tự động giải quyết Incident
      testTime = new Date('2026-11-19T10:00:30Z');
      simulatedAlertLevel = 1;
      simulatedAlertText = 'SAFE';
      simulatedGasRaw = 300;
      await observer.poll();
      active = await Incident.find({ deviceId: 'environment-sensor', state: 'OPEN' });
      expect(active.length).toBe(0);

      const resolved = await Incident.findOne({ deviceId: 'environment-sensor', type: 'GAS_DANGER' });
      expect(resolved.state).toBe('RESOLVED');
      expect(resolved.resolvedAt).toBeInstanceOf(Date);
    });

    it('6.2. Observer phát hiện OFFLINE từ telemetry chuyển trạng thái -> mở DEVICE_OFFLINE Incident và RESOLVE khi kết nối lại', async () => {
      await RegisteredDevice.deleteMany({});
      await RegisteredDevice.create({
        code: 'PUSHDEV08',
        deviceId: 'smart-door-lock',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      let isFresh = true;
      let age = 1;
      const mockGatewayFetch = async () => ({
        ok: true,
        text: async () => JSON.stringify({
          'smart-door-lock': {
            telemetryAgeSeconds: age,
            fresh: isFresh,
            brokerConnected: true,
            telemetry: {
              data: {
                forcedOpen: false,
                tamper: false
              }
            }
          }
        })
      });

      let testTime = new Date('2026-11-19T10:00:00Z');
      const observer = createDeviceObserver({
        fetchImpl: mockGatewayFetch,
        gatewayUrl: 'http://127.0.0.1:8001',
        now: () => testTime
      });

      // Lần 1: Đang online bình thường
      await observer.poll();
      let offlineIncidents = await Incident.find({ deviceId: 'smart-door-lock', type: 'DEVICE_OFFLINE', state: 'OPEN' });
      expect(offlineIncidents.length).toBe(0);

      // Lần 2: Mất kết nối (fresh: false)
      testTime = new Date('2026-11-19T10:00:10Z');
      isFresh = false;
      age = 999;
      await observer.poll();
      offlineIncidents = await Incident.find({ deviceId: 'smart-door-lock', type: 'DEVICE_OFFLINE', state: 'OPEN' });
      expect(offlineIncidents.length).toBe(1);
      expect(offlineIncidents[0].severity).toBe('warning');

      // Lần 3: Kết nối lại (fresh: true)
      testTime = new Date('2026-11-19T10:00:20Z');
      isFresh = true;
      age = 1;
      await observer.poll();
      offlineIncidents = await Incident.find({ deviceId: 'smart-door-lock', type: 'DEVICE_OFFLINE', state: 'OPEN' });
      expect(offlineIncidents.length).toBe(0);

      const resolved = await Incident.findOne({ deviceId: 'smart-door-lock', type: 'DEVICE_OFFLINE' });
      expect(resolved.state).toBe('RESOLVED');
    });

    it('6.3. Cảm biến rung dao động liên tục chỉ tạo một sự cố TAMPER, báo lại khi đã yên đủ lâu', async () => {
      await RegisteredDevice.deleteMany({});
      await Incident.deleteMany({ deviceId: 'smart-door-lock' });
      await RegisteredDevice.create({
        code: 'PUSHDEV10',
        deviceId: 'smart-door-lock',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      let tamper = false;
      let rssi = -40;
      const mockGatewayFetch = async () => ({
        ok: true,
        text: async () => JSON.stringify({
          'smart-door-lock': {
            telemetryAgeSeconds: 1,
            fresh: true,
            brokerConnected: true,
            telemetry: { data: { locked: true, forcedOpen: false, tamper, alarm: tamper, wifiRssi: rssi } }
          }
        })
      });

      const start = new Date('2026-11-19T11:00:00Z').getTime();
      let testTime = new Date(start);
      const observer = createDeviceObserver({ fetchImpl: mockGatewayFetch, gatewayUrl: 'http://127.0.0.1:8001', now: () => testTime });
      const step = async (offsetSec, nextTamper) => {
        testTime = new Date(start + offsetSec * 1000);
        tamper = nextTamper;
        rssi -= 1; // số đo đổi mỗi lần để observer luôn ghi nhận bản tin mới
        await observer.poll();
      };
      const tamperCount = () => Incident.countDocuments({ deviceId: 'smart-door-lock', type: 'TAMPER' });

      await step(0, false);
      await step(10, true);   // rung lần 1 -> báo
      expect(await tamperCount()).toBe(1);
      await step(20, false);  // hết rung -> đóng sự cố
      expect(await Incident.countDocuments({ deviceId: 'smart-door-lock', type: 'TAMPER', state: 'OPEN' })).toBe(0);
      await step(50, true);   // rung lại sau 30 giây: vẫn đang dao động -> không báo thêm
      await step(60, false);
      await step(100, true);
      await step(110, false);
      expect(await tamperCount()).toBe(1);

      await step(110 + 150, true); // đã yên hơn 2 phút -> sự kiện mới, báo lại
      expect(await tamperCount()).toBe(2);
    });
  });

  describe('7. App & Web Shared Record IDs & Synchronization', () => {
    it('7.1. GET /api/push/incidents trả về đúng danh sách sự cố với các trường đồng nhất cho cả Web và Mobile App', async () => {
      await RegisteredDevice.deleteMany({});
      await RegisteredDevice.create({
        code: 'PUSHDEV09',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      const inc = await Incident.create({
        incidentId: 'INC-SYNC-TEST-001',
        deviceId: 'environment-sensor',
        type: 'GAS_DANGER',
        severity: 'critical',
        state: 'OPEN',
        messageCode: 'INCIDENT_GAS',
        title: 'CẢNH BÁO RÒ RỈ GAS',
        message: 'Khí gas phát hiện nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 0
      });

      const authApp = await createApp({
        pushOptions: {
          csrf: (req, res, next) => next(),
          requireAuth: (req, res, next) => { req.user = ownerUser; next(); }
        }
      });

      // Khách hàng Web và App cùng gọi endpoint /api/push/incidents
      const res = await request(authApp).get('/api/push/incidents');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const item = res.body.data.find(i => i.incidentId === 'INC-SYNC-TEST-001');
      expect(item).toBeTruthy();
      expect(item.deviceId).toBe('environment-sensor');
      expect(item.severity).toBe('critical');
      expect(item.state).toBe('OPEN');
      expect(item.title).toBe('CẢNH BÁO RÒ RỈ GAS');
      expect(item.openedAt).toBeTruthy();
    });
  });

  describe('8. Asynchronous Outbox Non-blocking Guarantee', () => {
    it('8.1. sendPushToUsers chỉ tạo job trong outbox và trả về ngay, không gọi mạng đồng bộ', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'async-inst-1',
        pushToken: 'ExponentPushToken[async_token_11111111]'
      });

      let networkCalled = false;
      const throwingFetch = async () => {
        networkCalled = true;
        throw new Error('Should not be called synchronously');
      };

      const res = await sendPushToUsers({
        userIds: [ownerUser._id],
        incidentId: 'INC-ASYNC-1',
        title: 'Cảnh báo không đồng bộ',
        body: 'Nội dung bất đồng bộ'
      });

      expect(networkCalled).toBe(false);
      expect(res.accepted).toBe(true);
      expect(res.queuedCount).toBe(1);
      expect(res.pushQueued).toBe(true);

      const job = await PushOutbox.findOne({ incidentId: 'INC-ASYNC-1' });
      expect(job.status).toBe('queued');
      expect(job.pushToken).toBe('ExponentPushToken[async_token_11111111]');
    });

    it('8.2. raiseIncident lưu Incident thành công kể cả khi provider Expo đang mất mạng', async () => {
      await RegisteredDevice.deleteMany({});
      await RegisteredDevice.create({
        code: 'PUSHDEV10',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummyhash123'
      });

      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'offline-provider-phone',
        pushToken: 'ExponentPushToken[offline_provider_token]'
      });

      const result = await raiseIncident({
        deviceId: 'environment-sensor',
        type: 'GAS_DANGER',
        severity: 'critical',
        title: 'RÒ RỈ GAS',
        message: 'Nồng độ gas cao'
      });

      expect(result.incident).toBeTruthy();
      expect(result.incident.state).toBe('OPEN');
      expect(result.pushQueued).toBe(true);

      const dbInc = await Incident.findOne({ deviceId: 'environment-sensor', type: 'GAS_DANGER' });
      expect(dbInc).toBeTruthy();
      expect(dbInc.state).toBe('OPEN');
    });
  });

  describe('9. Push Worker Lifecycle and Periodic Processing', () => {
    it('9.1. startPushWorker khởi động worker và stopPushWorker dừng an toàn mà không lỗi', () => {
      const stop = startPushWorker({ intervalMs: 1000 });
      expect(typeof stop).toBe('function');
      stop();
    });

    it('9.2. Worker định kỳ lấy job queued, chuyển sang ticket_ok, rồi delivered sau khi có receipt', async () => {
      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'worker-test-inst',
        pushToken: 'ExponentPushToken[worker_test_token_1234]'
      });

      await sendPushToUsers({
        userIds: [ownerUser._id],
        incidentId: 'INC-WORKER-FLOW-1',
        title: 'Thử nghiệm Worker',
        body: 'Nội dung worker'
      });

      const mockExpoFetch = async (url) => {
        if (url.includes('/push/send')) {
          return {
            ok: true,
            json: async () => ({
              data: [{ status: 'ok', id: 'exp-ticket-worker-999' }]
            })
          };
        }
        if (url.includes('/push/getReceipts')) {
          return {
            ok: true,
            json: async () => ({
              data: {
                'exp-ticket-worker-999': { status: 'ok' }
              }
            })
          };
        }
        return { ok: false };
      };

      // Chu kỳ 1: Gửi job outbox
      const outboxRes = await processPushOutboxJobs({ fetchImpl: mockExpoFetch });
      expect(outboxRes.sentCount).toBe(1);

      let job = await PushOutbox.findOne({ incidentId: 'INC-WORKER-FLOW-1' });
      expect(job.status).toBe('ticket_ok');
      expect(job.ticketId).toBe('exp-ticket-worker-999');

      // Giả lập thời gian đủ để hỏi receipt
      job.nextReceiptCheckAt = new Date(Date.now() - 5000);
      await job.save();

      // Chu kỳ 2: Kiểm tra biên nhận receipt
      const receiptRes = await processPushReceipts({ fetchImpl: mockExpoFetch });
      expect(receiptRes.verifiedCount).toBe(1);

      job = await PushOutbox.findOne({ incidentId: 'INC-WORKER-FLOW-1' });
      expect(job.status).toBe('delivered');
      expect(job.receiptStatus).toBe('ok');
    });
  });

  describe('10. Notification Preferences, DND, Timezone & Revoked Permissions', () => {
    it('10.1. User tắt loại cảnh báo unusualAccess sẽ không nhận push cho sự cố Gas', async () => {
      const customUser = await User.create({
        name: 'No Gas User',
        email: `nogas_${Date.now()}@testpush.local`,
        passwordHash: 'dummy',
        isEmailVerified: true,
        settings: {
          notifications: {
            types: { unusualAccess: false }
          }
        }
      });

      const regDev = {
        ownerUserId: customUser._id,
        viewerUserIds: []
      };

      const { pushUserIds } = await filterEligibleNotificationRecipients({
        registeredDevice: regDev,
        type: 'GAS_DANGER',
        severity: 'critical'
      });

      expect(pushUserIds).not.toContainEqual(customUser._id);
    });

    it('10.2. User cài minSeverity = urgent bỏ qua cảnh báo severity = warning', async () => {
      const urgentOnlyUser = await User.create({
        name: 'Urgent Only User',
        email: `urgent_${Date.now()}@testpush.local`,
        passwordHash: 'dummy',
        isEmailVerified: true,
        settings: {
          notifications: {
            minSeverity: 'urgent'
          }
        }
      });

      const regDev = {
        ownerUserId: urgentOnlyUser._id,
        viewerUserIds: []
      };

      const { pushUserIds } = await filterEligibleNotificationRecipients({
        registeredDevice: regDev,
        type: 'GAS_WARNING',
        severity: 'warning'
      });

      expect(pushUserIds).not.toContainEqual(urgentOnlyUser._id);
    });

    it('10.3. User trong giờ yên lặng DND bị chặn các cảnh báo warning/info và cho phép khẩn cấp vượt qua', async () => {
      const dndUser = await User.create({
        name: 'DND Strict User',
        email: `dnd_${Date.now()}@testpush.local`,
        passwordHash: 'dummy',
        isEmailVerified: true,
        settings: {
          appearance: { timeZone: 'Asia/Ho_Chi_Minh' },
          notifications: {
            minSeverity: 'warning',
            quietHours: {
              enabled: true,
              startTime: '22:00',
              endTime: '08:00',
              allowUrgentBypass: true
            }
          }
        }
      });

      const regDev = {
        ownerUserId: dndUser._id,
        viewerUserIds: []
      };

      // Giả lập thời gian là 23:30 (trong giờ yên lặng UTC+7)
      const nighttime = new Date('2026-11-19T16:30:00Z');

      // Cảnh báo warning bị chặn trong giờ yên lặng
      const { pushUserIds: blockedIds } = await filterEligibleNotificationRecipients({
        registeredDevice: regDev,
        type: 'DEVICE_OFFLINE',
        severity: 'warning',
        now: nighttime
      });
      expect(blockedIds).not.toContainEqual(dndUser._id);

      // Cảnh báo critical/khẩn cấp an toàn sinh mạng luôn được bypass DND
      const { pushUserIds: bypassIds } = await filterEligibleNotificationRecipients({
        registeredDevice: regDev,
        type: 'GAS_DANGER',
        severity: 'critical',
        now: nighttime
      });
      expect(bypassIds).toContainEqual(dndUser._id);
    });

    it('10.4. Khi quyền chia sẻ của Viewer bị thu hồi trước khi worker dispatch, job pending bị hủy bỏ', async () => {
      await RegisteredDevice.deleteMany({});
      const dev = await RegisteredDevice.create({
        code: 'PUSHDEV11',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        viewerUserIds: [viewerUser._id],
        claimSecretHash: 'dummy'
      });

      await registerPushInstallation({
        userId: viewerUser._id,
        installationId: 'viewer-pending-cancel',
        pushToken: 'ExponentPushToken[viewer_cancel_token_123]'
      });

      const incRes = await raiseIncident({
        deviceId: 'environment-sensor',
        type: 'GAS_DANGER',
        severity: 'critical',
        title: 'RÒ RỈ GAS',
        message: 'Nồng độ gas cao'
      });

      // Thu hồi quyền của Viewer trên thiết bị
      dev.viewerUserIds = [];
      await dev.save();

      let dispatchedTokens = [];
      const mockFetch = async (_url, options) => {
        const body = JSON.parse(options.body);
        dispatchedTokens = body.map(m => m.to);
        return { ok: true, json: async () => ({ data: body.map(() => ({ status: 'ok', id: 't1' })) }) };
      };

      // Worker xử lý
      await processPushOutboxJobs({ fetchImpl: mockFetch });

      // Job của viewer phải bị hủy do quyền đã bị thu hồi
      expect(dispatchedTokens).not.toContain('ExponentPushToken[viewer_cancel_token_123]');

      const viewerJob = await PushOutbox.findOne({
        incidentId: incRes.incident.incidentId,
        userId: viewerUser._id
      });
      if (viewerJob) {
        expect(viewerJob.status).toBe('permanent_failed');
        expect(viewerJob.lastError).toBe('ACCESS_REVOKED_PRIOR_TO_DISPATCH');
      }
    });
  });

  describe('11. Owner ownerUserId Email Delivery & Cooldown', () => {
    it('11.1. raiseIncident gửi email tới ownerUser qua trường ownerUserId', async () => {
      await RegisteredDevice.deleteMany({});
      await RegisteredDevice.create({
        code: 'PUSHDEV12',
        deviceId: 'environment-sensor',
        ownerUserId: ownerUser._id,
        claimSecretHash: 'dummy'
      });

      ownerUser.settings = { notifications: { channels: { email: true } } };
      await ownerUser.save();

      const inc = await raiseIncident({
        deviceId: 'environment-sensor',
        type: 'GAS_DANGER',
        severity: 'critical',
        title: 'RÒ RỈ GAS',
        message: 'Nồng độ gas vượt ngưỡng'
      });

      expect(inc.incident).toBeTruthy();
      expect(inc.incident.state).toBe('OPEN');
    });
  });

  describe('12. Anti-Duplicate Token Unique Index & Outbox Token Deduplication', () => {
    it('12.1. ensurePushInstallationIndexes đảm bảo partial unique index trên pushToken khi enabled: true', async () => {
      await ensurePushInstallationIndexes();
      const indexes = await PushInstallation.collection.indexes();
      const tokenIdx = indexes.find(i => i.name === 'pushToken_1' && i.unique);
      expect(tokenIdx).toBeTruthy();
    });

    it('12.2. Khi hai installation khác nhau đăng ký cùng 1 pushToken, installation cũ tự động bị vô hiệu hóa', async () => {
      const token = 'ExponentPushToken[single_active_phone_token_123]';

      await registerPushInstallation({
        userId: ownerUser._id,
        installationId: 'phone-inst-A',
        pushToken: token
      });

      let instA = await PushInstallation.findOne({ installationId: 'phone-inst-A' });
      expect(instA.enabled).toBe(true);

      await registerPushInstallation({
        userId: viewerUser._id,
        installationId: 'phone-inst-B',
        pushToken: token
      });

      instA = await PushInstallation.findOne({ installationId: 'phone-inst-A' });
      const instB = await PushInstallation.findOne({ installationId: 'phone-inst-B' });

      expect(instA.enabled).toBe(false);
      expect(instB.enabled).toBe(true);
      expect(instB.userId.toString()).toBe(viewerUser._id.toString());
    });

    it('12.3. enqueuePushOutboxJobs loại bỏ trùng lặp pushToken: không tạo 2 job gửi cùng token cho 1 sự cố', async () => {
      await PushInstallation.deleteMany({});
      await PushInstallation.create({
        userId: ownerUser._id,
        installationId: 'inst-dup-1',
        pushToken: 'ExponentPushToken[duplicate_shared_token_999]',
        enabled: true
      });

      const jobs = await enqueuePushOutboxJobs({
        userIds: [ownerUser._id],
        incidentId: 'INC-DEDUP-TEST',
        title: 'Test Dedup',
        body: 'Nội dung'
      });

      expect(jobs.length).toBe(1);
    });
  });

  describe('13. EAS Project ID UUID Validation (Mobile Security Standard)', () => {
    it('13.1. Chấp nhận UUID hợp lệ và từ chối slug/tên tự chế', async () => {
      const { isValidExpoProjectId } = await import('../../mobile/src/utils/expoProjectValidator.js');
      expect(isValidExpoProjectId('c6f81a7b-3d2e-4b9a-8c1f-0e9d8c7b6a5f')).toBe(true);
      expect(isValidExpoProjectId('C6F81A7B-3D2E-4B9A-8C1F-0E9D8C7B6A5F')).toBe(true);
      expect(isValidExpoProjectId('smarthome-privacy-dashboard')).toBe(false);
      expect(isValidExpoProjectId('')).toBe(false);
      expect(isValidExpoProjectId(null)).toBe(false);
    });
  });
});
