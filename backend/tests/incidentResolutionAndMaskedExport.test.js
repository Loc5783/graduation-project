import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Incident from '../src/models/Incident.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import DeviceObservation from '../src/models/DeviceObservation.js';
import ActivityLog from '../src/models/ActivityLog.js';
import Notification from '../src/models/Notification.js';
import SupportRequest from '../src/models/SupportRequest.js';
import { createPushRouter } from '../src/routes/pushRoutes.js';
import { createPrivacyDataRouter } from '../src/routes/privacyDataRoutes.js';
import { createSupportRouter } from '../src/routes/supportRoutes.js';
import { maskIp } from '../src/utils/ipMasking.js';
import { createDeviceObserver } from '../src/services/deviceObservationService.js';
import { resolveIncident } from '../src/services/alertIncidentManager.js';
import { parseTrustProxyConfig } from '../src/utils/trustProxyParser.js';
import { createApp } from '../src/app.js';

describe('Incident Resolution & Masked Export Security Tests', () => {
  let app;
  let ownerUser;
  let viewerUser;
  let previousOwnerUser;
  let currentAuthUser;

  beforeAll(async () => {
    await connectDB('mongodb://127.0.0.1:27017/smart_home_privacy_test');
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    app = express();
    app.use(express.json());

    // Clean test data
    await User.deleteMany({});
    await Incident.deleteMany({});
    await RegisteredDevice.deleteMany({});
    await DeviceObservation.deleteMany({});
    await ActivityLog.deleteMany({});
    await Notification.deleteMany({});
    await SupportRequest.deleteMany({});

    ownerUser = await User.create({
      name: 'Nguyễn Văn Chủ',
      email: 'owner@example.com',
      passwordHash: 'hashed_pwd_owner',
      role: 'member',
      emailVerificationRequired: true,
      emailVerifiedAt: new Date()
    });

    viewerUser = await User.create({
      name: 'Trần Thị Xem',
      email: 'viewer@example.com',
      passwordHash: 'hashed_pwd_viewer',
      role: 'viewer',
      emailVerificationRequired: true,
      emailVerifiedAt: new Date()
    });

    previousOwnerUser = await User.create({
      name: 'Lê Văn Cũ',
      email: 'old_owner@example.com',
      passwordHash: 'hashed_pwd_old',
      role: 'member',
      emailVerificationRequired: true,
      emailVerifiedAt: new Date()
    });

    // Device owned by ownerUser, shared with viewerUser
    await RegisteredDevice.create({
      deviceId: 'environment-sensor',
      code: 'ENVS01',
      claimSecretHash: 'super_secret_hash_999',
      ownerUserId: ownerUser._id,
      viewerUserIds: [viewerUser._id],
      customName: 'Cảm biến phòng ngủ',
      ownershipEpoch: 2,
      collectionEnabled: true,
      claimedAt: new Date()
    });

    // Mock authentication middleware
    currentAuthUser = ownerUser;
    const testAuth = (req, res, next) => {
      req.user = currentAuthUser;
      next();
    };
    const testCsrf = (req, res, next) => next();

    app.use('/api/push', createPushRouter({ csrf: (req, res, next) => next(), requireAuth: testAuth }));
    app.use('/api/privacy-data', createPrivacyDataRouter({ auth: testAuth, csrf: testCsrf }));
    app.use('/api/support', createSupportRouter({
      auth: testAuth,
      csrf: testCsrf,
      isConfiguredImpl: () => true,
      sendEmailImpl: vi.fn().mockResolvedValue({ messageId: 'msg-id-123' })
    }));
  });

  describe('1. Phân quyền, IP Masking và tính toàn vẹn khi Resolve Incident', () => {
    it('1.1. Chủ sở hữu hiện tại đánh dấu giải quyết sự cố thành công và ghi ActivityLog', async () => {
      const incident = await Incident.create({
        incidentId: 'INC-RESOLVE-01',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ khí gas',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2,
        metadata: { ownershipEpoch: 2 }
      });

      const res = await request(app)
        .post('/api/push/incidents/INC-RESOLVE-01/resolve')
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Trạng thái sự cố trong DB chuyển sang RESOLVED
      const updated = await Incident.findOne({ incidentId: 'INC-RESOLVE-01' });
      expect(updated.state).toBe('RESOLVED');
      expect(updated.resolvedAt).not.toBeNull();

      // Kiểm tra ActivityLog được ghi với IP mask chuẩn (che octet cuối của socket IP)
      const log = await ActivityLog.findOne({ action: 'INCIDENT_RESOLVED', deviceId: 'environment-sensor' });
      expect(log).not.toBeNull();
      expect(log.actorId.toString()).toBe(ownerUser._id.toString());
      expect(log.ipMasked).toBe('127.0.0.***');
    });

    it('1.2. Khi trust proxy tắt (mặc định LAN): Client gửi header X-Forwarded-For giả mạo nhưng ActivityLog dùng socket/req.ip thật, không dùng giá trị giả', async () => {
      const incident = await Incident.create({
        incidentId: 'INC-RESOLVE-FAKE-PROXY',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ khí gas giả mạo IP',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Gửi header X-Forwarded-For giả mạo IP công cộng 203.0.113.195
      const res = await request(app)
        .post('/api/push/incidents/INC-RESOLVE-FAKE-PROXY/resolve')
        .set('x-forwarded-for', '203.0.113.195')
        .send();

      expect(res.status).toBe(200);

      const log = await ActivityLog.findOne({ action: 'INCIDENT_RESOLVED', detail: /INC-RESOLVE-FAKE-PROXY/ });
      expect(log).not.toBeNull();
      // Vì trust proxy tắt, Express bỏ qua X-Forwarded-For giả mạo; ActivityLog không được nhận IP giả 203.0.113.***
      expect(log.ipMasked).not.toBe('203.0.113.***');
      expect(log.ipMasked).toBe('127.0.0.***');
    });

    it('1.3. Khi trust proxy được cấu hình rõ ràng: req.ip phản ánh proxy chain hợp lệ rồi mới mask', async () => {
      const proxyApp = express();
      proxyApp.set('trust proxy', 1); // Tin cậy reverse proxy lớp 1
      proxyApp.use(express.json());
      proxyApp.use('/api/push', createPushRouter({ csrf: (req, res, next) => next(), requireAuth: (req, res, next) => { req.user = ownerUser; next(); } }));

      const incident = await Incident.create({
        incidentId: 'INC-RESOLVE-TRUSTED-PROXY',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo qua proxy tin cậy',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      const res = await request(proxyApp)
        .post('/api/push/incidents/INC-RESOLVE-TRUSTED-PROXY/resolve')
        .set('x-forwarded-for', '198.51.100.24')
        .send();

      expect(res.status).toBe(200);

      const log = await ActivityLog.findOne({ action: 'INCIDENT_RESOLVED', detail: /INC-RESOLVE-TRUSTED-PROXY/ });
      expect(log).not.toBeNull();
      // Khi có proxy tin cậy, Express phân giải req.ip là 198.51.100.24 và mask thành 198.51.100.***
      expect(log.ipMasked).toBe('198.51.100.***');
    });

    it('1.4. Khi trust proxy được cấu hình với client IPv6: ActivityLog mask đúng prefix mạng IPv6', async () => {
      const proxyApp = express();
      proxyApp.set('trust proxy', 1);
      proxyApp.use(express.json());
      proxyApp.use('/api/push', createPushRouter({ csrf: (req, res, next) => next(), requireAuth: (req, res, next) => { req.user = ownerUser; next(); } }));

      const incident = await Incident.create({
        incidentId: 'INC-RESOLVE-IPV6',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ khí gas IPv6',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      const res = await request(proxyApp)
        .post('/api/push/incidents/INC-RESOLVE-IPV6/resolve')
        .set('x-forwarded-for', '2001:db8:85a3:0000:0000:8a2e:0370:7334')
        .send();

      expect(res.status).toBe(200);

      const log = await ActivityLog.findOne({ action: 'INCIDENT_RESOLVED', detail: /INC-RESOLVE-IPV6/ });
      expect(log).not.toBeNull();
      expect(log.ipMasked).toBe('2001:db8:****:****');
    });

    it('1.5. Viewer cố gắng resolve sự cố bị từ chối với 403 FORBIDDEN_OWNER_REQUIRED', async () => {
      await Incident.create({
        incidentId: 'INC-RESOLVE-02',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ khí gas',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Chuyển sang tài khoản Viewer
      currentAuthUser = viewerUser;

      const res = await request(app)
        .post('/api/push/incidents/INC-RESOLVE-02/resolve')
        .send();

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_OWNER_REQUIRED');

      // Sự cố vẫn giữ nguyên OPEN
      const incident = await Incident.findOne({ incidentId: 'INC-RESOLVE-02' });
      expect(incident.state).toBe('OPEN');
    });

    it('1.6. Sự cố không tồn tại trả về 404 INCIDENT_NOT_FOUND', async () => {
      const res = await request(app)
        .post('/api/push/incidents/INC-NONEXISTENT/resolve')
        .send();

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('INCIDENT_NOT_FOUND');
    });

    it('1.7. Sự cố đã được RESOLVED trước đó có tính Idempotent (trả 200 ALREADY_RESOLVED không duplicate)', async () => {
      await Incident.create({
        incidentId: 'INC-RESOLVED-ALREADY',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'RESOLVED',
        title: 'Sự cố đã xong',
        message: 'Đã giải quyết',
        openedAt: new Date(Date.now() - 3600000),
        resolvedAt: new Date(),
        ownershipEpoch: 2
      });

      const res = await request(app)
        .post('/api/push/incidents/INC-RESOLVED-ALREADY/resolve')
        .send();

      expect(res.status).toBe(200);
      expect(res.body.code).toBe('ALREADY_RESOLVED');
    });

    it('1.8. Bảo vệ Ownership Epoch: Sự cố thuộc epoch 1 của chủ cũ không thể bị resolve bởi chủ thiết bị ở epoch 2', async () => {
      await Incident.create({
        incidentId: 'INC-RESOLVE-NEW-EPOCH',
        deviceId: 'environment-sensor',
        type: 'BURGLARY',
        messageCode: 'BURGLARY_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cạy cửa đột nhập',
        message: 'Phát hiện cạy cửa',
        openedAt: new Date(),
        ownershipEpoch: 1, // Phát sinh ở epoch 1 của chủ cũ, thiết bị hiện tại ở epoch 2
        metadata: { ownershipEpoch: 1 }
      });

      const res = await request(app)
        .post('/api/push/incidents/INC-RESOLVE-NEW-EPOCH/resolve')
        .send();

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');
    });

    it('1.9. Fail-Closed: Sự cố thiếu ownershipEpoch (legacy incident) bị từ chối với 403 FORBIDDEN_INVALID_EPOCH', async () => {
      // Chèn bản ghi legacy thiếu ownershipEpoch trực tiếp qua collection MongoDB
      await Incident.collection.insertOne({
        incidentId: 'INC-LEGACY-NO-EPOCH',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'LEGACY_GAS',
        severity: 'critical',
        state: 'OPEN',
        title: 'Sự cố legacy không có epoch',
        message: 'Legacy gas leak',
        openedAt: new Date()
      });

      const res = await request(app)
        .post('/api/push/incidents/INC-LEGACY-NO-EPOCH/resolve')
        .send();

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_INVALID_EPOCH');
    });

    it('1.10. Chống TOCTOU: Mô phỏng thiết bị đổi owner/epoch sau bước đọc ở route nhưng trước update -> service từ chối và Incident còn OPEN', async () => {
      await Incident.create({
        incidentId: 'INC-TOCTOU-TEST',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ khí gas TOCTOU',
        message: 'Khí gas nồng độ cao',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Mô phỏng cuộc đua thời điểm (TOCTOU race condition):
      // Khi route đọc RegisteredDevice (lần đầu), trả về thiết bị hợp lệ ở epoch 2.
      // Ngay sau đó (trước khi resolveIncident ghi DB), thiết bị bị đổi quyền sở hữu sang chủ khác (epoch 3).
      const originalFindOne = RegisteredDevice.findOne.bind(RegisteredDevice);
      let intercepted = false;
      const findSpy = vi.spyOn(RegisteredDevice, 'findOne').mockImplementation(async (...args) => {
        const res = await originalFindOne(...args);
        if (!intercepted && args[0]?.deviceId === 'environment-sensor') {
          intercepted = true;
          // Can thiệp ngầm đổi quyền sở hữu thiết bị trên DB
          await RegisteredDevice.collection.updateOne(
            { deviceId: 'environment-sensor' },
            { $set: { ownershipEpoch: 3, ownerUserId: previousOwnerUser._id } }
          );
        }
        return res;
      });

      const res = await request(app)
        .post('/api/push/incidents/INC-TOCTOU-TEST/resolve')
        .send();

      findSpy.mockRestore();

      // Service phát hiện epoch/owner không khớp ngay trước update -> Từ chối fail-closed
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');

      // Sự cố vẫn phải duy trì trạng thái OPEN nguyên vẹn
      const incCheck = await Incident.findOne({ incidentId: 'INC-TOCTOU-TEST' });
      expect(incCheck.state).toBe('OPEN');
      expect(incCheck.resolvedAt).toBeNull();
    });

    it('1.11. Gọi trực tiếp resolveIncident({ incidentId }) không được bỏ qua kiểm tra epoch và quyền sở hữu', async () => {
      // A. Gọi trực tiếp với sự cố thiếu epoch -> Fail-closed
      await Incident.collection.insertOne({
        incidentId: 'INC-DIRECT-NO-EPOCH',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Không có epoch',
        message: 'Không có epoch',
        openedAt: new Date()
      });

      const resNoEpoch = await resolveIncident({ incidentId: 'INC-DIRECT-NO-EPOCH' });
      expect(resNoEpoch.resolved).toBe(false);
      expect(resNoEpoch.code).toBe('FORBIDDEN_INVALID_EPOCH');

      // B. Gọi trực tiếp với sự cố mang epoch cũ (epoch 1) khi thiết bị đang ở epoch 2
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2 }
      );

      await Incident.create({
        incidentId: 'INC-DIRECT-OLD-EPOCH',
        deviceId: 'environment-sensor',
        type: 'BURGLARY',
        messageCode: 'BURGLARY_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Đột nhập epoch 1',
        message: 'Đột nhập',
        openedAt: new Date(),
        ownershipEpoch: 1
      });

      const resOldEpoch = await resolveIncident({ incidentId: 'INC-DIRECT-OLD-EPOCH' });
      expect(resOldEpoch.resolved).toBe(false);
      expect(resOldEpoch.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');

      // C. Gọi trực tiếp với actorUserId không phải chủ sở hữu thiết bị
      await Incident.create({
        incidentId: 'INC-DIRECT-VALID-EPOCH',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ epoch 2',
        message: 'Rò rỉ',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      const resWrongOwner = await resolveIncident({
        incidentId: 'INC-DIRECT-VALID-EPOCH',
        actorUserId: viewerUser._id
      });
      expect(resWrongOwner.resolved).toBe(false);
      expect(resWrongOwner.code).toBe('FORBIDDEN_OWNER_REQUIRED');

      // D. Gọi trực tiếp với đúng chủ sở hữu và epoch -> Thành công
      const resSuccess = await resolveIncident({
        incidentId: 'INC-DIRECT-VALID-EPOCH',
        actorUserId: ownerUser._id,
        expectedOwnershipEpoch: 2
      });
      expect(resSuccess.resolved).toBe(true);
      expect(resSuccess.incident.state).toBe('RESOLVED');
    });

    it('1.12. Hàm maskIp hoạt động chính xác với IPv4, IPv6, IPv4-mapped, IP không hợp lệ (999.999.999.999) và fallback an toàn', () => {
      // IPv4 chuẩn
      expect(maskIp('192.168.1.55')).toBe('192.168.1.***');
      expect(maskIp('10.20.30.40')).toBe('10.20.30.***');

      // IPv4-mapped IPv6
      expect(maskIp('::ffff:192.168.1.55')).toBe('192.168.1.***');

      // IPv6 chuẩn
      expect(maskIp('2001:db8:85a3:0000:0000:8a2e:0370:7334')).toBe('2001:db8:****:****');
      expect(maskIp('2001:0db8::1')).toBe('2001:0db8:****:****');

      // Localhost
      expect(maskIp('127.0.0.1')).toBe('127.0.0.***');
      expect(maskIp('::1')).toBe('::1');

      // IP sai / không hợp lệ (xác thực qua node:net isIP)
      expect(maskIp('999.999.999.999')).toBe('unknown');
      expect(maskIp('256.100.0.1')).toBe('unknown');
      expect(maskIp('invalid-host-ip')).toBe('unknown');
      expect(maskIp('::ffff:999.999.999.999')).toBe('unknown');
      expect(maskIp('192.168.1')).toBe('unknown');
      expect(maskIp('1.2.3.4.5')).toBe('unknown');

      // Fallback khi rỗng hoặc null/undefined
      expect(maskIp(null)).toBe('unknown');
      expect(maskIp(undefined)).toBe('unknown');
      expect(maskIp('')).toBe('unknown');
      expect(maskIp('   ')).toBe('unknown');
    });
  });

  describe('1.1. Luồng thật DeviceObservationService và Cách ly Incident theo Ownership Epoch', () => {
    it('Luồng thật: Observer phát hiện sự cố -> raiseIncident tự gán đúng epoch của thiết bị', async () => {
      // Thiết bị khởi đầu thuộc previousOwnerUser với epoch 1
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        {
          ownerUserId: previousOwnerUser._id,
          ownershipEpoch: 1,
          collectionEnabled: true,
          claimedAt: new Date(Date.now() - 60000)
        }
      );

      const mockGateway = async () => ({
        ok: true,
        text: async () => JSON.stringify({
          'environment-sensor': {
            brokerConnected: true,
            fresh: true,
            telemetryAgeSeconds: 2,
            telemetry: {
              data: {
                alertLevel: 3,
                alertLevelText: 'DANGER',
                gasRaw: 800
              }
            }
          }
        })
      });

      const observer = createDeviceObserver({
        gatewayUrl: 'http://127.0.0.1:8001',
        fetchImpl: mockGateway
      });

      const pollOk = await observer.poll();
      expect(pollOk).toBe(true);

      // Kiểm tra sự cố được tạo mang đúng ownershipEpoch: 1
      const incEpoch1 = await Incident.findOne({ deviceId: 'environment-sensor', type: 'GAS_DANGER', state: 'OPEN' });
      expect(incEpoch1).not.toBeNull();
      expect(incEpoch1.ownershipEpoch).toBe(1);

      // Bước 2: Thiết bị chuyển chủ sang ownerUser (epoch 2)
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        {
          ownerUserId: ownerUser._id,
          ownershipEpoch: 2,
          collectionEnabled: true,
          claimedAt: new Date(Date.now() - 60000)
        }
      );
      currentAuthUser = ownerUser;

      // Chủ mới (epoch 2) cố gắng resolve sự cố epoch 1 -> Bị từ chối
      const resolveOldRes = await request(app)
        .post(`/api/push/incidents/${incEpoch1.incidentId}/resolve`)
        .send();

      expect(resolveOldRes.status).toBe(403);
      expect(resolveOldRes.body.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');

      // Sự cố epoch 1 vẫn giữ nguyên trạng thái OPEN
      const checkOld = await Incident.findOne({ incidentId: incEpoch1.incidentId });
      expect(checkOld.state).toBe('OPEN');

      // Bước 3: Cảnh báo mới ở epoch 2 KHÔNG được cộng dồn hoặc tái sử dụng sự cố epoch 1
      const pollEpoch2Ok = await observer.poll();
      expect(pollEpoch2Ok).toBe(true);

      // Phải có 2 sự cố OPEN riêng biệt trong cơ sở dữ liệu
      const allIncidents = await Incident.find({ deviceId: 'environment-sensor', type: 'GAS_DANGER', state: 'OPEN' });
      expect(allIncidents.length).toBe(2);

      const incEpoch2 = allIncidents.find(i => i.ownershipEpoch === 2);
      expect(incEpoch2).not.toBeNull();
      expect(incEpoch2.incidentId).not.toBe(incEpoch1.incidentId);

      // Bước 4: Chủ sở hữu ở epoch 2 resolve sự cố của epoch 2 thành công
      const resolveNewRes = await request(app)
        .post(`/api/push/incidents/${incEpoch2.incidentId}/resolve`)
        .send();

      expect(resolveNewRes.status).toBe(200);
      expect(resolveNewRes.body.success).toBe(true);

      // Kiểm tra trạng thái: sự cố epoch 2 đã RESOLVED, sự cố epoch 1 vẫn OPEN
      const updatedEpoch2 = await Incident.findOne({ incidentId: incEpoch2.incidentId });
      expect(updatedEpoch2.state).toBe('RESOLVED');

      const stillOpenEpoch1 = await Incident.findOne({ incidentId: incEpoch1.incidentId });
      expect(stillOpenEpoch1.state).toBe('OPEN');

      // Kiểm tra ActivityLog của thao tác resolve mới: socket IP đã được mask
      const newLog = await ActivityLog.findOne({ action: 'INCIDENT_RESOLVED', detail: new RegExp(incEpoch2.incidentId) });
      expect(newLog).not.toBeNull();
      expect(newLog.ipMasked).toBe('127.0.0.***');
    });
  });

  describe('2. Kiểm thử Xem trước dữ liệu ẩn danh an toàn (Safe Masked Preview)', () => {
    it('Preview ẩn danh email và họ tên người dùng, không chứa plain text', async () => {
      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['profile'],
          days: 30
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const profileSample = res.body.data.samples.profile[0];

      // Email phải mask: ví dụ ow***@example.com thay vì owner@example.com
      expect(profileSample.email).toContain('***@');
      expect(profileSample.email).not.toBe('owner@example.com');

      // Tên phải mask
      expect(profileSample.name).toContain('***');
      expect(profileSample.name).not.toBe('Nguyễn Văn Chủ');

      // Danh sách trường bị lược bỏ
      expect(res.body.data.redactedFields).toContain('email_plain');
      expect(res.body.data.redactedFields).toContain('name_plain');
      expect(res.body.data.redactedFields).toContain('pairingSecret');
      expect(res.body.data.redactedFields).toContain('claimSecretHash');
    });

    it('Preview không làm rò rỉ pairing secret hoặc claimSecretHash của thiết bị', async () => {
      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['devices'],
          days: 30
        });

      expect(res.status).toBe(200);
      const devSample = res.body.data.samples.devices[0];
      expect(devSample.id).toBe('environment-sensor');
      expect(devSample.claimSecretHash).toBeUndefined();
      expect(devSample.pairingSecret).toBeUndefined();
    });

    it('Viewer thuần bị chặn 403 khi yêu cầu preview telemetry hoặc sharing logs', async () => {
      currentAuthUser = viewerUser;

      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['telemetry'],
          days: 30
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_VIEWER_EXPORT');
    });

    it('Khoảng ngày hoặc group không hợp lệ bị từ chối 400 Bad Request, không fallback nguy hiểm', async () => {
      // 1. Số ngày sai (không phải 7, 30, 90)
      const resDays = await request(app)
        .post('/api/privacy-data/preview')
        .send({ groups: ['profile'], days: 123 });
      expect(resDays.status).toBe(400);
      expect(resDays.body.code).toBe('INVALID_DAYS');

      // 2. Nhóm dữ liệu sai
      const resGroup = await request(app)
        .post('/api/privacy-data/preview')
        .send({ groups: ['hack_group'] });
      expect(resGroup.status).toBe(400);
      expect(resGroup.body.code).toBe('INVALID_GROUPS');

      // 3. Format sai khi export
      const resFormat = await request(app)
        .post('/api/privacy-data/export')
        .send({ format: 'exe' });
      expect(resFormat.status).toBe(400);
      expect(resFormat.body.code).toBe('INVALID_FORMAT');
    });

    it('deviceIds ngoài quyền sở hữu bị từ chối với 403 FORBIDDEN_DEVICE_ACCESS', async () => {
      const res = await request(app)
        .post('/api/privacy-data/preview')
        .send({
          groups: ['devices'],
          deviceIds: ['unauthorized-device-id']
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN_DEVICE_ACCESS');
    });
  });

  describe('3. Hợp đồng form hỗ trợ (Support Requests)', () => {
    it('Tài khoản chưa xác minh email bị chặn gửi yêu cầu hỗ trợ với 403 EMAIL_NOT_VERIFIED', async () => {
      const unverifiedUser = await User.create({
        name: 'Chưa Xác Minh',
        email: 'unverified@example.com',
        passwordHash: 'hashed_pwd_unverified',
        role: 'member',
        emailVerificationRequired: true,
        emailVerifiedAt: null // Chưa xác minh
      });

      currentAuthUser = unverifiedUser;

      const res = await request(app)
        .post('/api/support/requests')
        .send({
          topic: 'bug',
          title: 'Lỗi thiết bị kết nối',
          message: 'Mô tả vấn đề kết nối thiết bị cảm biến môi trường trên 20 ký tự...'
        });

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('Email phản hồi luôn lấy từ phiên đăng nhập, bỏ qua email giả mạo gửi qua body', async () => {
      const res = await request(app)
        .post('/api/support/requests')
        .send({
          topic: 'account',
          title: 'Hỗ trợ đổi thông tin',
          message: 'Yêu cầu hỗ trợ về thông tin tài khoản dài hơn 20 ký tự...',
          replyEmail: 'fake_attacker@example.com' // Kẻ tấn công cố tình truyền email khác
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const savedRequest = await SupportRequest.findOne({ userId: ownerUser._id });
      expect(savedRequest).not.toBeNull();
      // Phải lưu email thật của phiên đăng nhập
      expect(savedRequest.replyEmail).toBe('owner@example.com');
      expect(savedRequest.replyEmail).not.toBe('fake_attacker@example.com');
    });
  });

  describe('4. Tuyến tính hóa & Giao dịch MongoDB giữa RegisteredDevice và Incident (Linearization & Cross-Document Transaction)', () => {
    it('a. Transfer hoàn tất trước khi resolve giành lock -> resolve bị từ chối với FORBIDDEN_OWNERSHIP_EXPIRED', async () => {
      // Thiết bị ở epoch 2 của ownerUser
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2, incidentResolutionVersion: 0 }
      );

      const incident = await Incident.create({
        incidentId: 'INC-TX-TEST-A',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ khí gas TX A',
        message: 'Khí gas',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Mô phỏng transfer hoàn tất trước: unclaim rồi claim sang previousOwnerUser với epoch 3
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        {
          ownerUserId: previousOwnerUser._id,
          ownershipEpoch: 3,
          $inc: { incidentResolutionVersion: 1 }
        }
      );

      // Thao tác resolve của chủ cũ (ownerUser) với expectedOwnershipEpoch 2
      const res = await resolveIncident({
        incidentId: 'INC-TX-TEST-A',
        actorUserId: ownerUser._id,
        expectedOwnershipEpoch: 2
      });

      expect(res.resolved).toBe(false);
      expect(res.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');

      // Sự cố vẫn phải giữ nguyên OPEN
      const incCheck = await Incident.findOne({ incidentId: 'INC-TX-TEST-A' });
      expect(incCheck.state).toBe('OPEN');
    });

    it('b. Resolve giành lock trước -> resolve commit nhất quán; transfer chỉ chạy sau trạng thái đó', async () => {
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2, incidentResolutionVersion: 0 }
      );

      const incident = await Incident.create({
        incidentId: 'INC-TX-TEST-B',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ khí gas TX B',
        message: 'Khí gas',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // 1. Resolve giành lock trước và commit
      const res = await resolveIncident({
        incidentId: 'INC-TX-TEST-B',
        actorUserId: ownerUser._id,
        expectedOwnershipEpoch: 2
      });

      expect(res.resolved).toBe(true);
      expect(res.incident.state).toBe('RESOLVED');

      // incidentResolutionVersion trên RegisteredDevice phải tăng lên 1
      const deviceAfterResolve = await RegisteredDevice.findOne({ deviceId: 'environment-sensor' });
      expect(deviceAfterResolve.incidentResolutionVersion).toBe(1);

      // 2. Transfer chạy sau trạng thái đó: tăng version lên 2 và epoch lên 3
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        {
          ownerUserId: previousOwnerUser._id,
          ownershipEpoch: 3,
          $inc: { incidentResolutionVersion: 1 }
        }
      );

      const deviceAfterTransfer = await RegisteredDevice.findOne({ deviceId: 'environment-sensor' });
      expect(deviceAfterTransfer.ownershipEpoch).toBe(3);
      expect(deviceAfterTransfer.incidentResolutionVersion).toBe(2);

      // Cố gắng resolve lại từ chủ cũ sẽ bị trả ALREADY_RESOLVED hoặc FORBIDDEN
      const reResolve = await resolveIncident({
        incidentId: 'INC-TX-TEST-B',
        actorUserId: ownerUser._id
      });
      expect(reResolve.resolved).toBe(false);
      expect(reResolve.code).toBe('ALREADY_RESOLVED');
    });

    it('c. Mô phỏng thay đổi RegisteredDevice đúng giữa verify và Incident update -> conditional update fail -> rejected', async () => {
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2, incidentResolutionVersion: 0 }
      );

      const incident = await Incident.create({
        incidentId: 'INC-TX-TEST-C',
        deviceId: 'environment-sensor',
        type: 'BURGLARY',
        messageCode: 'BURGLARY_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cạy cửa TX C',
        message: 'Cạy cửa',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Can thiệp giữa bước verify và bước giành lock (findOneAndUpdate RegisteredDevice)
      // Khiến điều kiện RegisteredDevice.findOneAndUpdate không match được document nào
      const originalFindOneAndUpdate = RegisteredDevice.findOneAndUpdate.bind(RegisteredDevice);
      let intercepted = false;
      const devSpy = vi.spyOn(RegisteredDevice, 'findOneAndUpdate').mockImplementation(async (...args) => {
        if (!intercepted && args[0]?.deviceId === 'environment-sensor') {
          intercepted = true;
          // Đổi ownerUserId trên DB trước khi query thực thi
          await RegisteredDevice.collection.updateOne(
            { deviceId: 'environment-sensor' },
            { $set: { ownerUserId: previousOwnerUser._id, ownershipEpoch: 3 } }
          );
        }
        return originalFindOneAndUpdate(...args);
      });

      const res = await resolveIncident({
        incidentId: 'INC-TX-TEST-C',
        actorUserId: ownerUser._id,
        expectedOwnershipEpoch: 2
      });

      devSpy.mockRestore();

      expect(res.resolved).toBe(false);
      expect(res.code).toBe('FORBIDDEN_OWNERSHIP_EXPIRED');

      // Incident vẫn giữ nguyên OPEN
      const incCheck = await Incident.findOne({ incidentId: 'INC-TX-TEST-C' });
      expect(incCheck.state).toBe('OPEN');
    });

    it('d. Incident update failure rolls back cả lock lẫn version trên RegisteredDevice', async () => {
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2, incidentResolutionVersion: 10 }
      );

      const incident = await Incident.create({
        incidentId: 'INC-TX-TEST-D',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ khí gas TX D',
        message: 'Khí gas',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Giả lập lỗi khi update Incident bên trong transaction
      const origIncFindOneAndUpdate = Incident.findOneAndUpdate.bind(Incident);
      const incSpy = vi.spyOn(Incident, 'findOneAndUpdate').mockImplementation(async (...args) => {
        // Ném lỗi DB Update bên trong transaction
        throw new Error('Simulated Incident DB Update Failure');
      });

      await expect(
        resolveIncident({
          incidentId: 'INC-TX-TEST-D',
          actorUserId: ownerUser._id,
          expectedOwnershipEpoch: 2
        })
      ).rejects.toThrow('Simulated Incident DB Update Failure');

      incSpy.mockRestore();

      // Kiểm tra rollback: incidentResolutionVersion trên RegisteredDevice vẫn là 10, không bị tăng
      const devCheck = await RegisteredDevice.findOne({ deviceId: 'environment-sensor' });
      expect(devCheck.incidentResolutionVersion).toBe(10);

      // Incident vẫn giữ nguyên OPEN
      const incCheck = await Incident.findOne({ incidentId: 'INC-TX-TEST-D' });
      expect(incCheck.state).toBe('OPEN');
    });

    it('e. Hai concurrent resolve request -> chỉ một bên đổi state, bên kia trả ALREADY_RESOLVED', async () => {
      await RegisteredDevice.updateOne(
        { deviceId: 'environment-sensor' },
        { ownerUserId: ownerUser._id, ownershipEpoch: 2, incidentResolutionVersion: 0 }
      );

      const incident = await Incident.create({
        incidentId: 'INC-TX-TEST-E',
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        messageCode: 'GAS_LEAK_WARNING',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ khí gas TX E concurrent',
        message: 'Khí gas',
        openedAt: new Date(),
        ownershipEpoch: 2
      });

      // Thực thi đồng thời 2 yêu cầu resolve
      const [res1, res2] = await Promise.all([
        resolveIncident({ incidentId: 'INC-TX-TEST-E', actorUserId: ownerUser._id }),
        resolveIncident({ incidentId: 'INC-TX-TEST-E', actorUserId: ownerUser._id })
      ]);

      const successCount = [res1, res2].filter(r => r.resolved === true).length;
      const alreadyResolvedCount = [res1, res2].filter(r => r.resolved === false && (r.code === 'ALREADY_RESOLVED' || r.code === 'RESOLVE_CONFLICT')).length;

      expect(successCount).toBe(1);
      expect(alreadyResolvedCount).toBe(1);

      // Trạng thái cuối cùng: Incident là RESOLVED
      const incCheck = await Incident.findOne({ incidentId: 'INC-TX-TEST-E' });
      expect(incCheck.state).toBe('RESOLVED');

      // Version tăng đúng 1 lần (do bên thất bại rollback hoặc bị chặn)
      const devCheck = await RegisteredDevice.findOne({ deviceId: 'environment-sensor' });
      expect(devCheck.incidentResolutionVersion).toBe(1);
    });
  });

  describe('5. Cấu hình TRUST_PROXY và Chống làm giả IP (trustProxyParser & Express Integration)', () => {
    describe('parseTrustProxyConfig unit tests', () => {
      it('Unset, null, undefined, false, 0, chuỗi rỗng trả về false', () => {
        expect(parseTrustProxyConfig()).toBe(false);
        expect(parseTrustProxyConfig(undefined)).toBe(false);
        expect(parseTrustProxyConfig(null)).toBe(false);
        expect(parseTrustProxyConfig(false)).toBe(false);
        expect(parseTrustProxyConfig('false')).toBe(false);
        expect(parseTrustProxyConfig('FALSE')).toBe(false);
        expect(parseTrustProxyConfig(0)).toBe(false);
        expect(parseTrustProxyConfig('0')).toBe(false);
        expect(parseTrustProxyConfig('')).toBe(false);
        expect(parseTrustProxyConfig('   ')).toBe(false);
      });

      it('true, "true", "TRUE" bị từ chối với lỗi cấu hình rõ ràng', () => {
        expect(() => parseTrustProxyConfig(true)).toThrow(/TRUST_PROXY=true không được phép/);
        expect(() => parseTrustProxyConfig('true')).toThrow(/TRUST_PROXY=true không được phép/);
        expect(() => parseTrustProxyConfig('TRUE')).toThrow(/TRUST_PROXY=true không được phép/);
        expect(() => parseTrustProxyConfig('  true  ')).toThrow(/TRUST_PROXY=true không được phép/);
      });

      it('Số hop nguyên dương từ 1 đến 10 hợp lệ', () => {
        expect(parseTrustProxyConfig(1)).toBe(1);
        expect(parseTrustProxyConfig('1')).toBe(1);
        expect(parseTrustProxyConfig(5)).toBe(5);
        expect(parseTrustProxyConfig('10')).toBe(10);

        expect(() => parseTrustProxyConfig(-1)).toThrow(/Số hop TRUST_PROXY phải là số nguyên dương từ 1 đến 10/);
        expect(() => parseTrustProxyConfig(11)).toThrow(/Số hop TRUST_PROXY phải là số nguyên dương từ 1 đến 10/);
        expect(() => parseTrustProxyConfig('20')).toThrow(/Số hop TRUST_PROXY phải là số nguyên dương từ 1 đến 10/);
      });

      it('Từ khóa chuẩn và IP/CIDR hợp lệ', () => {
        expect(parseTrustProxyConfig('loopback')).toBe('loopback');
        expect(parseTrustProxyConfig('linklocal')).toBe('linklocal');
        expect(parseTrustProxyConfig('uniquelocal')).toBe('uniquelocal');
        expect(parseTrustProxyConfig('127.0.0.1')).toBe('127.0.0.1');
        expect(parseTrustProxyConfig('::1')).toBe('::1');
        expect(parseTrustProxyConfig('192.168.1.0/24')).toBe('192.168.1.0/24');
        expect(parseTrustProxyConfig('2001:db8::/32')).toBe('2001:db8::/32');

        const multi = parseTrustProxyConfig('loopback, 10.0.0.1, 192.168.1.0/24');
        expect(multi).toEqual(['loopback', '10.0.0.1', '192.168.1.0/24']);
      });

      it('Chuỗi không hợp lệ hoặc CIDR sai bị từ chối an toàn', () => {
        expect(() => parseTrustProxyConfig('invalid_proxy_string')).toThrow(/Cấu hình TRUST_PROXY không hợp lệ/);
        expect(() => parseTrustProxyConfig('999.999.999.999')).toThrow(/Cấu hình TRUST_PROXY không hợp lệ/);
        expect(() => parseTrustProxyConfig('192.168.1.1/35')).toThrow(/Cấu hình TRUST_PROXY không hợp lệ/);
        expect(() => parseTrustProxyConfig('192.168.1.1/abc')).toThrow(/Cấu hình TRUST_PROXY không hợp lệ/);
      });
    });

    describe('Express trust proxy integration', () => {
      it('Khởi tạo app với trustProxy: "true" ném lỗi cấu hình rõ ràng, không gặp lỗi TypeError invalid IP address', async () => {
        await expect(
          createApp({
            trustProxy: 'true',
            sessionSecret: 'test-session-secret-at-least-32-chars-long-12345'
          })
        ).rejects.toThrow(/TRUST_PROXY=true không được phép/);
      });

      it('App mặc định (trustProxy: false) bỏ qua header X-Forwarded-For giả mạo', async () => {
        const testApp = express();
        testApp.set('trust proxy', parseTrustProxyConfig(false));
        testApp.get('/test-ip', (req, res) => res.json({ ip: req.ip }));

        const res = await request(testApp)
          .get('/test-ip')
          .set('x-forwarded-for', '203.0.113.195');

        // req.ip không nhận giá trị từ X-Forwarded-For khi trust proxy là false
        expect(res.body.ip).not.toBe('203.0.113.195');
      });

      it('App với trustProxy: 1 nhận đúng IP từ client phía sau reverse proxy', async () => {
        const testApp = express();
        testApp.set('trust proxy', parseTrustProxyConfig(1));
        testApp.get('/test-ip', (req, res) => res.json({ ip: req.ip }));

        const res = await request(testApp)
          .get('/test-ip')
          .set('x-forwarded-for', '203.0.113.195');

        expect(res.body.ip).toBe('203.0.113.195');
      });
    });
  });
});
