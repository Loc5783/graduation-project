import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import RegisteredDevice from '../src/models/RegisteredDevice.js';
import Incident from '../src/models/Incident.js';
import SupportRequest from '../src/models/SupportRequest.js';
import { submitSupportRequest } from '../src/services/supportService.js';
import { raiseIncident, resolveIncident } from '../src/services/alertIncidentManager.js';
import {
  normalizeLiveDevices,
  fetchGatewayDevices,
  fetchGatewayHistory
} from '../src/adapters/iotGatewayAdapter.js';
import {
  sendExpoPushMessages,
  fetchExpoPushReceipts
} from '../src/adapters/expoPushAdapter.js';

describe('Architecture Boundary & Adapter DI Tests', () => {
  beforeAll(async () => {
    await connectDB('mongodb://127.0.0.1:27017/smart_home_privacy_test');
  });

  afterAll(async () => {
    await disconnectDB();
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await SupportRequest.deleteMany({});
    await Incident.deleteMany({});
    await RegisteredDevice.deleteMany({});
    await User.deleteMany({});
  });

  describe('server.js safe module import', () => {
    it('exports startServer without triggering DB connection or HTTP listen on import', async () => {
      const serverModule = await import('../src/server.js');
      expect(typeof serverModule.startServer).toBe('function');
    });
  });

  describe('iotGatewayAdapter edge cases', () => {
    it('rejects non-object gateway payloads', () => {
      expect(() => normalizeLiveDevices(null)).toThrow('INVALID_GATEWAY_RESPONSE');
      expect(() => normalizeLiveDevices([])).toThrow('INVALID_GATEWAY_RESPONSE');
    });

    it('marks telemetry stale when explicit offline status is reported', () => {
      const devices = normalizeLiveDevices({
        'environment-sensor': {
          brokerConnected: true,
          fresh: true,
          telemetryAgeSeconds: 2,
          status: { online: false },
          telemetry: { gasRaw: 120, alertLevel: 1 }
        }
      });
      const env = devices.find((d) => d.id === 'environment-sensor');
      expect(env.fresh).toBe(false);
    });

    it('throws GATEWAY_UNAVAILABLE when HTTP status is not ok', async () => {
      const fetchImpl = vi.fn().mockResolvedValue({
        ok: false,
        text: async () => '{}'
      });
      await expect(fetchGatewayDevices({ fetchImpl, gatewayUrl: 'http://127.0.0.1:8001' }))
        .rejects.toThrow('GATEWAY_UNAVAILABLE');
    });

    it('enforces max payload size on /api/devices and /api/history', async () => {
      const oversizedDevicesFetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => 'x'.repeat(128001)
      });
      await expect(fetchGatewayDevices({ fetchImpl: oversizedDevicesFetch }))
        .rejects.toThrow('INVALID_GATEWAY_RESPONSE');

      const oversizedHistoryFetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => `[${'"a",'.repeat(65000)}]`
      });
      await expect(fetchGatewayHistory({ fetchImpl: oversizedHistoryFetch }))
        .rejects.toThrow('INVALID_GATEWAY_RESPONSE');
    });

    it('rejects non-array /api/history payloads', async () => {
      const fetchImpl = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => JSON.stringify({ history: [] })
      });
      await expect(fetchGatewayHistory({ fetchImpl }))
        .rejects.toThrow('INVALID_GATEWAY_RESPONSE');
    });
  });

  describe('expoPushAdapter edge cases', () => {
    it('returns ok:false on non-ok response or rejected fetch in sendExpoPushMessages', async () => {
      const badStatusFetch = vi.fn().mockResolvedValue({ ok: false, status: 502 });
      const res1 = await sendExpoPushMessages([{ to: 'ExponentPushToken[abc]' }], { fetchImpl: badStatusFetch });
      expect(res1).toEqual({ ok: false, data: null });

      const throwingFetch = vi.fn().mockRejectedValue(new Error('ETIMEDOUT'));
      const res2 = await sendExpoPushMessages([{ to: 'ExponentPushToken[abc]' }], { fetchImpl: throwingFetch });
      expect(res2).toEqual({ ok: false, data: null });
    });

    it('returns receipt data when 200 ok and null on error in fetchExpoPushReceipts', async () => {
      const okFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: { 'ticket-1': { status: 'ok' } } })
      });
      const receipts = await fetchExpoPushReceipts(['ticket-1'], { fetchImpl: okFetch });
      expect(receipts).toEqual({ 'ticket-1': { status: 'ok' } });

      const errFetch = vi.fn().mockRejectedValue(new Error('network error'));
      const failed = await fetchExpoPushReceipts(['ticket-1'], { fetchImpl: errFetch });
      expect(failed).toBeNull();
    });
  });

  describe('supportService DI boundaries', () => {
    it('persists FAILED_CONFIG when emailAdapter.isConfigured() returns false', async () => {
      const user = await User.create({
        name: 'Support Tester',
        email: 'support-di-1@example.com',
        passwordHash: 'hash',
        emailVerifiedAt: new Date()
      });
      const sendEmail = vi.fn();
      const result = await submitSupportRequest({
        user,
        payload: {
          topic: 'bug',
          title: 'Crash',
          message: 'Mô tả chi tiết lỗi kéo dài hơn hai mươi ký tự để hợp lệ.'
        },
        supportToEmail: 'ops@example.com',
        emailAdapter: { isConfigured: () => false, sendEmail },
        clock: () => new Date('2026-11-26T00:00:00.000Z')
      });

      expect(result.ok).toBe(false);
      expect(result.statusCode).toBe(503);
      expect(result.code).toBe('EMAIL_NOT_CONFIGURED');
      expect(sendEmail).not.toHaveBeenCalled();

      const saved = await SupportRequest.findOne({ userId: user._id }).lean();
      expect(saved.status).toBe('FAILED_CONFIG');
    });

    it('persists FAILED_SEND on adapter failure and SENT with escaped HTML on success using injected clock', async () => {
      const user = await User.create({
        name: 'Support Sender <Admin>',
        email: 'support-di-2@example.com',
        passwordHash: 'hash',
        emailVerifiedAt: new Date()
      });

      const failResult = await submitSupportRequest({
        user,
        payload: {
          topic: 'device',
          message: 'Thông báo mất tín hiệu Gateway kéo dài hơn hai mươi ký tự.'
        },
        supportToEmail: 'ops@example.com',
        emailAdapter: {
          isConfigured: () => true,
          sendEmail: vi.fn().mockRejectedValue(new Error('SMTP connection reset'))
        },
        clock: () => new Date('2026-11-26T01:00:00.000Z')
      });
      expect(failResult.ok).toBe(false);
      expect(failResult.statusCode).toBe(500);
      expect(failResult.code).toBe('SEND_FAILED');

      const sendEmail = vi.fn().mockResolvedValue({ messageId: 'di-msg-99' });
      const okResult = await submitSupportRequest({
        user,
        payload: {
          topic: 'device',
          title: 'Alert <script>alert(1)</script>',
          message: 'Nội dung <img src=x> cần được escape an toàn trong email HTML.'
        },
        supportToEmail: 'ops@example.com',
        emailAdapter: { isConfigured: () => true, sendEmail },
        clock: () => new Date('2026-11-26T02:00:00.000Z')
      });

      expect(okResult.ok).toBe(true);
      expect(okResult.data.messageId).toBe('di-msg-99');
      expect(sendEmail).toHaveBeenCalledTimes(1);
      const sentArgs = sendEmail.mock.calls[0][0];
      expect(sentArgs.subject).toContain('Alert <script>alert(1)</script>');
      expect(sentArgs.html).not.toContain('<img src=x>');
      expect(sentArgs.html).toContain('Support Sender &lt;Admin&gt;');
      expect(sentArgs.html).toContain('&lt;img src=x&gt;');
      expect(sentArgs.html).toContain('2026-11-26T02:00:00.000Z');
    });
  });

  describe('alertIncidentManager DI & MongoDB transaction rollback', () => {
    it('routes push notifications through injected pushAdapter in raiseIncident', async () => {
      const owner = await User.create({
        name: 'Incident Owner',
        email: 'incident-di-owner@example.com',
        passwordHash: 'hash',
        emailVerifiedAt: new Date()
      });

      await RegisteredDevice.create({
        deviceId: 'environment-sensor',
        code: 'TESTENV1',
        claimSecretHash: 'test-claim-secret-hash',
        ownerUserId: owner._id,
        ownershipEpoch: 3
      });

      const sendPushToUsers = vi.fn().mockResolvedValue({ queuedCount: 1, sentCount: 1, tickets: [] });
      const res = await raiseIncident({
        deviceId: 'environment-sensor',
        type: 'GAS_LEAK',
        severity: 'critical',
        title: 'Gas Detected',
        message: 'Gas raw level exceeded threshold',
        messageCode: 'GAS_LEAK',
        now: new Date('2026-11-26T03:00:00.000Z'),
        pushAdapter: { sendPushToUsers },
        emailAdapter: { isConfigured: () => false, sendEmail: vi.fn() }
      });

      expect(res.incident.ownershipEpoch).toBe(3);
      expect(sendPushToUsers).toHaveBeenCalledTimes(1);
      expect(sendPushToUsers.mock.calls[0][0].userIds.map(String)).toContain(String(owner._id));
    });

    it('rolls back RegisteredDevice.incidentResolutionVersion if Incident update fails inside transaction', async () => {
      const owner = await User.create({
        name: 'Tx Owner',
        email: 'tx-rollback-owner@example.com',
        passwordHash: 'hash',
        emailVerifiedAt: new Date()
      });

      await RegisteredDevice.create({
        deviceId: 'smart-door-lock',
        code: 'TESTLOCK1',
        claimSecretHash: 'test-claim-secret-hash',
        ownerUserId: owner._id,
        ownershipEpoch: 2,
        incidentResolutionVersion: 7
      });

      const incident = await Incident.create({
        incidentId: 'INC-TX-ROLLBACK-1',
        deviceId: 'smart-door-lock',
        ownershipEpoch: 2,
        type: 'TAMPER',
        severity: 'critical',
        state: 'OPEN',
        title: 'Tamper alert',
        message: 'Door lock tamper alert',
        messageCode: 'DOOR_TAMPER'
      });

      const spy = vi.spyOn(Incident, 'findOneAndUpdate').mockRejectedValueOnce(new Error('Simulated DB Failure'));

      await expect(
        resolveIncident({
          incidentId: incident.incidentId,
          actorUserId: owner._id,
          expectedOwnershipEpoch: 2,
          pushAdapter: { sendPushToUsers: vi.fn() }
        })
      ).rejects.toThrow('Simulated DB Failure');

      spy.mockRestore();

      const reloadedDevice = await RegisteredDevice.findOne({ deviceId: 'smart-door-lock' }).lean();
      const reloadedIncident = await Incident.findOne({ incidentId: incident.incidentId }).lean();
      expect(reloadedDevice.incidentResolutionVersion).toBe(7);
      expect(reloadedIncident.state).toBe('OPEN');
    });
  });
});
