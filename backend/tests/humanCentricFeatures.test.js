import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import DeviceObservation from '../src/models/DeviceObservation.js';
import Notification from '../src/models/Notification.js';
import HouseMode from '../src/models/HouseMode.js';
import MaintenanceRecord from '../src/models/MaintenanceRecord.js';
import EmergencyContact from '../src/models/EmergencyContact.js';
import AnomalyFeedback from '../src/models/AnomalyFeedback.js';
import ActivityLog from '../src/models/ActivityLog.js';
import { hashPairingSecret } from '../src/services/pairingSecret.js';
import { getDeviceAccess, getAccessibleDeviceIds, isDeviceUnderMaintenance } from '../src/services/deviceAccess.js';

const DB = 'smart_home_privacy_test';
const ORIGIN = 'http://localhost:5173';

describe('Human-Centric Smart Home Features (5 Phân hệ Lấy Con Người Làm Trung Tâm)', () => {
  let app;
  let userA, userB, userTech;
  let cookieA, cookieB, cookieTech;
  let secretHash;

  async function registerAndLogin(fullName, email) {
    const password = 'MatKhau@123';
    const reg = await request(app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ fullName, email, password });
    expect(reg.status).toBe(201);
    const login = await request(app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email, password });
    expect(login.status).toBe(200);
    return login.headers['set-cookie'];
  }

  beforeAll(async () => {
    await connectDB(`mongodb://127.0.0.1:27017/${DB}`);
    if (mongoose.connection.name !== DB) throw new Error('Wrong test database');
    app = await createApp({
      sessionSecret: 'test-human-centric-secret-key-12345',
      rateLimiter: (_req, _res, next) => next(),
      myDeviceOptions: { limiter: (_req, _res, next) => next() }
    });
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    secretHash = await hashPairingSecret('PairingSecret123#');

    await User.deleteMany({});
    await RegisteredDevice.deleteMany({});
    await DeviceObservation.deleteMany({});
    await Notification.deleteMany({});
    await HouseMode.deleteMany({});
    await MaintenanceRecord.deleteMany({});
    await EmergencyContact.deleteMany({});
    await AnomalyFeedback.deleteMany({});
    await ActivityLog.deleteMany({});
    await mongoose.connection.db.collection('sessions').deleteMany({});

    // Tạo User A (Chủ nhà)
    cookieA = await registerAndLogin('Chủ Nhà A', 'owner.a@example.com');
    userA = await User.findOne({ email: 'owner.a@example.com' });

    // Tạo User B (Người xem)
    cookieB = await registerAndLogin('Người Xem B', 'viewer.b@example.com');
    userB = await User.findOne({ email: 'viewer.b@example.com' });

    // Tạo User Tech (Thợ kỹ thuật)
    cookieTech = await registerAndLogin('Thợ Kỹ Thuật', 'tech@example.com');
    userTech = await User.findOne({ email: 'tech@example.com' });
  });

  // -------------------------------------------------------------
  // PHẦN 1: BẢN TIN NGẮN MỖI NGÀY (DAILY BRIEFING)
  // -------------------------------------------------------------
  describe('Phần 1: Bản tin ngắn mỗi ngày (GET /api/daily-briefing)', () => {
    it('1.1. Người dùng mới chưa có thiết bị: trả về hasDevices: false và thông điệp hướng dẫn trung thực', async () => {
      const res = await request(app)
        .get('/api/daily-briefing')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.hasDevices).toBe(false);
      expect(res.body.data.highlights).toEqual([]);
      expect(res.body.data.deviceStats.total).toBe(0);
    });

    it('1.2. Chủ sở hữu có thiết bị & quan sát: tổng hợp đúng số lượng, trạng thái gas và cảnh báo', async () => {
      // User A claim environment-sensor
      await RegisteredDevice.create({
        code: 'ENVS01',
        deviceId: 'environment-sensor',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1,
        claimedAt: new Date(Date.now() - 3600000)
      });

      // Tạo 2 bản ghi quan sát cho environment-sensor
      const now = new Date();
      await DeviceObservation.create([
        {
          deviceId: 'environment-sensor',
          observedAt: new Date(now.getTime() - 1800000),
          expiresAt: new Date(now.getTime() + 86400000 * 30),
          fresh: true,
          brokerConnected: true,
          data: { gasRaw: 1950, alertLevel: 'DANGER', temperature: 29.5, humidity: 60 },
          ownershipEpoch: 1
        },
        {
          deviceId: 'environment-sensor',
          observedAt: now,
          expiresAt: new Date(now.getTime() + 86400000 * 30),
          fresh: true,
          brokerConnected: true,
          data: { gasRaw: 1980, alertLevel: 'DANGER', temperature: 30.0, humidity: 61 },
          ownershipEpoch: 1
        }
      ]);

      const res = await request(app)
        .get('/api/daily-briefing')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.hasDevices).toBe(true);
      expect(res.body.data.deviceStats.total).toBe(1);
      expect(res.body.data.deviceStats.online).toBe(1);
      expect(res.body.data.isSnapshotOnly).toBe(false);

      // Phải có highlight cảnh báo gas nguy hiểm kèm dữ liệu gốc
      const urgentHighlight = res.body.data.highlights.find((h) => h.severity === 'urgent');
      expect(urgentHighlight).toBeDefined();
      expect(urgentHighlight.sourceDevice).toBe('environment-sensor');
      expect(urgentHighlight.rawEvidence.gasRaw).toBe(1980);
    });

    it('1.3. Cô lập dữ liệu: Người xem B không nhìn thấy thiết bị hoặc sự kiện của người dùng khác', async () => {
      // User A sở hữu thiết bị riêng
      await RegisteredDevice.create({
        code: 'LOCK01',
        deviceId: 'smart-door-lock',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1,
        claimedAt: new Date()
      });

      // User B kiểm tra bản tin
      const resB = await request(app)
        .get('/api/daily-briefing')
        .set('Cookie', cookieB);

      expect(resB.status).toBe(200);
      expect(resB.body.data.hasDevices).toBe(false);
      expect(resB.body.data.deviceStats.total).toBe(0);
    });
  });

  // -------------------------------------------------------------
  // PHẦN 2: CẢNH BÁO THEO HOÀN CẢNH SỐNG (HOUSE MODE)
  // -------------------------------------------------------------
  describe('Phần 2: Cảnh báo theo hoàn cảnh sống (GET & PATCH /api/house-mode)', () => {
    it('2.1. Lấy chế độ mặc định: HOME với giải thích tiếng Việt/Anh', async () => {
      const res = await request(app)
        .get('/api/house-mode')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.currentMode).toBe('HOME');
      expect(res.body.data.name).toBe('Ở nhà');
      expect(res.body.data.canChange).toBe(true);
    });

    it('2.2. Chủ sở hữu chuyển sang AWAY và SLEEP thành công; ghi ActivityLog', async () => {
      // User A sở hữu thiết bị
      await RegisteredDevice.create({
        code: 'BIN001',
        deviceId: 'smart-bin',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      const res = await request(app)
        .patch('/api/house-mode')
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ mode: 'AWAY' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.currentMode).toBe('AWAY');

      // Kiểm tra nhật ký hoạt động
      const log = await ActivityLog.findOne({ action: 'HOUSE_MODE_CHANGED', actorId: userA._id });
      expect(log).toBeDefined();
      expect(log.detail).toContain('AWAY');
    });

    it('2.3. Người chỉ xem (viewer-only) không được đổi chế độ của chủ thiết bị -> 403 FORBIDDEN', async () => {
      // User A sở hữu thiết bị, chia sẻ cho User B
      await RegisteredDevice.create({
        code: 'BIN002',
        deviceId: 'smart-bin',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        viewerUserIds: [userB._id],
        ownershipEpoch: 1
      });

      const resB = await request(app)
        .patch('/api/house-mode')
        .set('Cookie', cookieB)
        .set('Origin', ORIGIN)
        .send({ mode: 'SLEEP' });

      expect(resB.status).toBe(403);
      expect(resB.body.code).toBe('FORBIDDEN');
    });

    it('2.4. Cảnh báo khẩn cấp (Gas/Chập điện/Cạy cửa) không bao giờ bị tắt tiếng vì chế độ', async () => {
      const res = await request(app)
        .get('/api/house-mode/explain-alert?alertType=gas')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.data.isEmergency).toBe(true);
      expect(res.body.data.ruleApplied).toBe('QUY_TAC_KHAN_CAP_KHONG_THE_TAT_TIENG');
      expect(res.body.data.explanation).toContain('bắt buộc phát thông báo');
    });
  });

  // -------------------------------------------------------------
  // PHẦN 3: QUYỀN RIÊNG TƯ DỄ HIỂU TRÊN TỪNG THIẾT BỊ
  // -------------------------------------------------------------
  describe('Phần 3: Quyền riêng tư từng thiết bị (GET /api/my-devices/:deviceId/privacy-summary)', () => {
    it('3.1. Chủ sở hữu xem đầy đủ: cảm biến thật (không camera/mic), danh sách viewers, và chính sách lưu trữ', async () => {
      const dev = await RegisteredDevice.create({
        code: 'ENVS02',
        deviceId: 'environment-sensor',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        viewerUserIds: [userB._id],
        ownershipEpoch: 1
      });

      const res = await request(app)
        .get(`/api/my-devices/${dev.deviceId}/privacy-summary`)
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.access).toBe('owner');

      // Kiểm tra danh mục dữ liệu thực
      const keys = res.body.data.collectedData.map((c) => c.key);
      expect(keys).toContain('temperature');
      expect(keys).toContain('gasRaw');
      expect(res.body.data.notCollected).toContain('Hình ảnh hoặc video (Không có camera trên thiết bị)');

      // Chủ sở hữu thấy viewer B
      expect(res.body.data.viewers).toHaveLength(1);
      expect(res.body.data.viewers[0].email).toBe('viewer.b@example.com');

      // Chính sách lưu trữ rõ ràng
      expect(res.body.data.retentionPolicy.telemetryHistory.days).toBe(30);
    });

    it('3.2. Người chỉ xem B không thấy email của người xem khác và không có quyền quản lý', async () => {
      const dev = await RegisteredDevice.create({
        code: 'LOCK02',
        deviceId: 'smart-door-lock',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        viewerUserIds: [userB._id, userTech._id],
        ownershipEpoch: 1
      });

      const resB = await request(app)
        .get(`/api/my-devices/${dev.deviceId}/privacy-summary`)
        .set('Cookie', cookieB);

      expect(resB.status).toBe(200);
      expect(resB.body.data.access).toBe('viewer');
      // Viewer B chỉ thấy thông tin phạm vi của mình, không thấy email của Tech
      expect(resB.body.data.viewers).toHaveLength(1);
      expect(resB.body.data.viewers[0].myAccess).toBe(true);
      expect(resB.body.data.viewers[0].email).toBeUndefined();
    });
  });

  // -------------------------------------------------------------
  // PHẦN 4: "TÔI CẦN LÀM GÌ?" TRÊN CẢNH BÁO & LIÊN HỆ KHẨN CẤP
  // -------------------------------------------------------------
  describe('Phần 4: Hướng dẫn hành động & Danh bạ khẩn cấp', () => {
    it('4.1. GET /api/alerts/guidance trả về các bước ưu tiên cẩn trọng cho rò rỉ gas', async () => {
      const res = await request(app)
        .get('/api/alerts/guidance?type=gas_danger')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.severity).toBe('urgent');
      expect(res.body.data.prioritySteps.length).toBeGreaterThanOrEqual(3);
      expect(res.body.data.prioritySteps[0].text).toContain('RỜI KHỎI KHU VỰC');
      expect(res.body.data.prioritySteps[1].text).toContain('TUYỆT ĐỐI KHÔNG');
      expect(res.body.data.whenToSeekHelp).toContain('114');
      expect(res.body.data.disclaimer).toContain('ADC thô');
      expect(res.body.data.evidenceTimestamp).toBeNull();
    });

    it('chỉ đính kèm số đo thuộc lượt sở hữu hiện tại khi tài khoản có quyền và thu thập đang bật', async () => {
      const now = Date.now();
      const deviceId = 'environment-sensor';
      const device = await RegisteredDevice.create({
        deviceId, code: 'ENV001', claimSecretHash: secretHash, ownerUserId: userA._id,
        claimedAt: new Date(now - 10000), ownershipEpoch: 2
      });
      const evidence = async cookie => (await request(app).get('/api/alerts/guidance')
        .query({ type: 'gas_warning', deviceId }).set('Cookie', cookie).expect(200)).body.data.liveDataEvidence;
      const observation = { deviceId, observedAt: new Date(now - 5000), expiresAt: new Date(now + 60000), fresh: true, brokerConnected: true };
      await DeviceObservation.create({ ...observation, ownershipEpoch: 1, data: { temperature: 20 } });
      expect(await evidence(cookieA)).toBeNull();
      await DeviceObservation.create({ ...observation, ownershipEpoch: 2, data: { temperature: 25 } });
      expect(await evidence(cookieA)).toEqual({ temperature: 25 });
      expect(await evidence(cookieB)).toBeNull();
      await device.updateOne({ collectionEnabled: false });
      expect(await evidence(cookieA)).toBeNull();
    });

    it('4.2. Quản lý danh bạ khẩn cấp: thêm, lấy danh sách, kiểm tra định dạng số điện thoại', async () => {
      // Thêm liên hệ hợp lệ
      const addRes = await request(app)
        .post('/api/alerts/emergency-contacts')
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ name: 'Bác Bảo Vệ', phone: '0987654321', role: 'SECURITY', isPrimary: true });

      expect(addRes.status).toBe(201);
      expect(addRes.body.success).toBe(true);
      expect(addRes.body.data.contacts).toHaveLength(1);
      expect(addRes.body.data.contacts[0].name).toBe('Bác Bảo Vệ');

      // Từ chối số điện thoại không hợp lệ
      const badPhoneRes = await request(app)
        .post('/api/alerts/emergency-contacts')
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ name: 'Lỗi', phone: 'abc' });

      expect(badPhoneRes.status).toBe(400);
    });
  });

  // -------------------------------------------------------------
  // PHẦN 5: CHIA SẺ THEO NHU CẦU & SỔ BẢO TRÌ
  // -------------------------------------------------------------
  describe('Phần 5: Chia sẻ theo nhu cầu & Sổ bảo trì', () => {
    it('5.1. Chủ sở hữu tạo lịch bảo trì không cấp quyền thợ', async () => {
      const dev = await RegisteredDevice.create({
        code: 'PLUG01',
        deviceId: 'smart-plug',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      const res = await request(app)
        .post(`/api/my-devices/${dev.deviceId}/maintenance`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({
          technicianName: 'Nguyễn Văn Thợ',
          technicianEmail: 'tech@example.com',
          issueDescription: 'Kiểm tra rơ-le ổ cắm bị nóng',
          scheduledStart: new Date().toISOString(),
          scheduledEnd: new Date(Date.now() + 4 * 3600000).toISOString()
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('SCHEDULED');
      expect(res.body.data.expiresAt).toBeNull();
      expect(res.body.data.allowedScopes).toEqual([]);

      const log = await ActivityLog.findOne({ action: 'DEVICE_MAINTENANCE_CREATED' });
      expect(log).toBeDefined();
    });

    it('5.2. Chỉ chủ sở hữu cập nhật và xác nhận kết quả', async () => {
      const dev = await RegisteredDevice.create({
        code: 'BIN003',
        deviceId: 'smart-bin',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      const rec = await MaintenanceRecord.create({
        deviceId: dev.deviceId,
        ownerUserId: userA._id,
        ownershipEpoch: 1,
        technicianUserId: userTech._id,
        technicianName: 'Thợ Kỹ Thuật',
        technicianEmail: 'tech@example.com',
        issueDescription: 'Kẹt nắp servo',
        status: 'IN_PROGRESS',
        expiresAt: new Date(Date.now() + 3600000)
      });

      // Thợ cập nhật ghi chú hoàn tất
      const techUpdate = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/status`)
        .set('Cookie', cookieTech)
        .set('Origin', ORIGIN)
        .send({ status: 'COMPLETED', technicianNotes: 'Đã thay bánh răng servo' });

      expect(techUpdate.status).toBe(403);
      const ownerUpdate = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/status`)
        .set('Cookie', cookieA).set('Origin', ORIGIN).send({ status: 'COMPLETED' });
      expect(ownerUpdate.status).toBe(200);

      // Chủ sở hữu đánh giá Đã hết lỗi
      const resolveRes = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/resolve`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ ownerResolved: true, ownerResolutionNotes: 'Nắp mở êm ái' });

      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.data.ownerResolved).toBe(true);

      // Người xem B không có quyền đánh giá -> 403
      const badResolve = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/resolve`)
        .set('Cookie', cookieB)
        .set('Origin', ORIGIN)
        .send({ ownerResolved: false });

      expect(badResolve.status).toBe(403);
    });

    it('5.3. Đổi chủ thiết bị: thợ của chủ cũ mất quyền đọc dữ liệu, chủ cũ/thợ không cập nhật được phiếu, chủ mới không thấy phiếu cũ', async () => {
      const dev = await RegisteredDevice.create({
        code: 'BIN004',
        deviceId: 'smart-bin',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      const rec = await MaintenanceRecord.create({
        deviceId: dev.deviceId,
        ownerUserId: userA._id,
        ownershipEpoch: 1,
        technicianUserId: userTech._id,
        technicianName: 'Thợ Kỹ Thuật',
        technicianEmail: 'tech@example.com',
        issueDescription: 'Kiểm tra cảm biến khoảng cách',
        status: 'IN_PROGRESS',
        scheduledStart: new Date(Date.now() - 60000),
        expiresAt: new Date(Date.now() + 3600000)
      });

      const before = await getDeviceAccess(userTech._id, dev.deviceId, 'history');
      expect(before.role).toBeNull();
      expect(before.canView).toBe(false);
      expect(await isDeviceUnderMaintenance(dev.deviceId)).toBe(true);

      // Thiết bị chuyển sang chủ B ở epoch mới (không đi qua luồng unclaim — kiểm tra lớp bảo vệ epoch)
      await RegisteredDevice.updateOne(
        { _id: dev._id },
        { $set: { ownerUserId: userB._id, ownershipEpoch: 2, viewerUserIds: [] } }
      );

      const after = await getDeviceAccess(userTech._id, dev.deviceId, 'history');
      expect(after.role).toBeNull();
      expect(after.canView).toBe(false);
      expect((await getAccessibleDeviceIds(userTech._id)).has(dev.deviceId)).toBe(false);
      expect(await isDeviceUnderMaintenance(dev.deviceId)).toBe(false);

      const techUpdate = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/status`)
        .set('Cookie', cookieTech)
        .set('Origin', ORIGIN)
        .send({ status: 'COMPLETED' });
      expect(techUpdate.status).toBe(403);
      expect(techUpdate.body.code).toBe('FORBIDDEN');

      const oldOwnerResolve = await request(app)
        .patch(`/api/my-devices/${dev.deviceId}/maintenance/${rec._id}/resolve`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ ownerResolved: true });
      expect(oldOwnerResolve.status).toBe(403);
      expect(oldOwnerResolve.body.code).toBe('MAINTENANCE_OWNERSHIP_EXPIRED');

      const newOwnerList = await request(app)
        .get(`/api/my-devices/${dev.deviceId}/maintenance`)
        .set('Cookie', cookieB);
      expect(newOwnerList.status).toBe(200);
      expect(newOwnerList.body.data.records).toEqual([]);
      expect(JSON.stringify(newOwnerList.body)).not.toContain('tech@example.com');

      const techList = await request(app)
        .get(`/api/my-devices/${dev.deviceId}/maintenance`)
        .set('Cookie', cookieTech);
      expect(techList.status).toBe(403);
    });

    it('5.4. Gỡ thiết bị qua API hủy mọi phiếu bảo trì còn mở', async () => {
      const dev = await RegisteredDevice.create({
        code: 'BIN005',
        deviceId: 'smart-bin',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });
      const base = {
        deviceId: dev.deviceId,
        ownerUserId: userA._id,
        ownershipEpoch: 1,
        technicianUserId: userTech._id,
        technicianName: 'Thợ Kỹ Thuật',
        issueDescription: 'Bảo trì định kỳ'
      };
      const [scheduled, inProgress, completed] = await MaintenanceRecord.create([
        { ...base, status: 'SCHEDULED' },
        { ...base, status: 'IN_PROGRESS', expiresAt: new Date(Date.now() + 3600000) },
        { ...base, status: 'COMPLETED' }
      ]);

      const res = await request(app)
        .post(`/api/my-devices/${dev.deviceId}/unclaim`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN);
      expect(res.status).toBe(200);

      expect((await MaintenanceRecord.findById(scheduled._id)).status).toBe('CANCELLED');
      expect((await MaintenanceRecord.findById(inProgress._id)).status).toBe('CANCELLED');
      expect((await MaintenanceRecord.findById(completed._id)).status).toBe('COMPLETED');
      expect((await getDeviceAccess(userTech._id, dev.deviceId)).canView).toBe(false);
    });

    it('5.5. Lịch dự kiến không cấp quyền truy cập; giữ ownershipEpoch hiện tại', async () => {
      const dev = await RegisteredDevice.create({
        code: 'PLUG02',
        deviceId: 'smart-plug',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 3
      });
      const start = new Date(Date.now() + 60000);
      const send = (scheduledEnd) => request(app)
        .post(`/api/my-devices/${dev.deviceId}/maintenance`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({
          technicianName: 'Nguyễn Văn Thợ',
          issueDescription: 'Kiểm tra rơ-le định kỳ',
          scheduledStart: start.toISOString(),
          scheduledEnd: scheduledEnd.toISOString()
        });

      const tooLong = await send(new Date(start.getTime() + (168 * 3600 + 1) * 1000));
      expect(tooLong.status).toBe(201);
      expect(tooLong.body.data.allowedScopes).toEqual([]);

      const yearLong = await send(new Date(start.getTime() + 365 * 24 * 3600 * 1000));
      expect(yearLong.status).toBe(201);

      const ok = await send(new Date(start.getTime() + 168 * 3600 * 1000));
      expect(ok.status).toBe(201);
      const saved = await MaintenanceRecord.findById(ok.body.data.id);
      expect(saved.ownershipEpoch).toBe(3);
    });
  });

  // -------------------------------------------------------------
  // AI BẤT THƯỜNG CÓ GIẢI THÍCH
  // -------------------------------------------------------------
  describe('AI Anomaly Detection (GET /api/ai/anomalies & Feedback)', () => {
    it('6.1. Dưới 5 bản ghi: báo chưa đủ dữ liệu trung thực, không bịa điểm rủi ro', async () => {
      await RegisteredDevice.create({
        code: 'ENVS03',
        deviceId: 'environment-sensor',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      // Chỉ có 2 bản ghi
      await DeviceObservation.create([
        {
          deviceId: 'environment-sensor',
          observedAt: new Date(),
          expiresAt: new Date(Date.now() + 86400000 * 30),
          fresh: true,
          brokerConnected: true,
          data: { temperature: 28 },
          ownershipEpoch: 1
        },
        {
          deviceId: 'environment-sensor',
          observedAt: new Date(),
          expiresAt: new Date(Date.now() + 86400000 * 30),
          fresh: true,
          brokerConnected: true,
          data: { temperature: 28.5 },
          ownershipEpoch: 1
        }
      ]);

      const res = await request(app)
        .get('/api/ai/anomalies')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.data.hasSufficientData).toBe(false);
      expect(res.body.data.message).toContain('Chưa đủ dữ liệu');
      expect(res.body.data.anomalies).toEqual([]);
    });

    it('6.2. Phát hiện mất kết nối chập chờn lặp lại và gửi phản hồi HELPFUL', async () => {
      await RegisteredDevice.create({
        code: 'ENVS04',
        deviceId: 'environment-sensor',
        claimSecretHash: secretHash,
        ownerUserId: userA._id,
        ownershipEpoch: 1
      });

      // Tạo chuỗi quan sát chập chờn (fresh -> unbroker -> fresh -> unbroker -> fresh -> unbroker)
      const obs = [];
      const now = Date.now();
      for (let i = 0; i < 8; i++) {
        obs.push({
          deviceId: 'environment-sensor',
          observedAt: new Date(now - (8 - i) * 60000),
          expiresAt: new Date(now + 86400000 * 30),
          fresh: i % 2 === 0,
          brokerConnected: i % 2 === 0,
          data: { temperature: 28, wifiRssi: -85 },
          ownershipEpoch: 1
        });
      }
      await DeviceObservation.create(obs);

      const res = await request(app)
        .get('/api/ai/anomalies')
        .set('Cookie', cookieA);

      expect(res.status).toBe(200);
      expect(res.body.data.hasSufficientData).toBe(true);
      expect(res.body.data.anomalies.length).toBeGreaterThanOrEqual(1);

      const anomaly = res.body.data.anomalies[0];
      expect(anomaly.suggestedAction).toBeDefined();

      // Gửi phản hồi HELPFUL
      const fbRes = await request(app)
        .post(`/api/ai/anomalies/${anomaly.id}/feedback`)
        .set('Cookie', cookieA)
        .set('Origin', ORIGIN)
        .send({ feedback: 'HELPFUL', deviceId: 'environment-sensor' });

      expect(fbRes.status).toBe(200);
      expect(fbRes.body.success).toBe(true);
    });
  });
});
