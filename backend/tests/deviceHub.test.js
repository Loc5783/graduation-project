import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import { EventEmitter } from 'node:events';
import { createDeviceHub, HUB_TOPICS } from '../src/iot/deviceHub.js';
import { isAllowedDeviceCommand } from '../src/iot/deviceCommands.js';
import { startEmbeddedBroker } from '../src/iot/embeddedBroker.js';
import { normalizeLiveDevices, fetchGatewayDevices, setLiveDeviceSource } from '../src/adapters/iotGatewayAdapter.js';
import { createLiveDeviceRouter } from '../src/routes/liveDeviceRoutes.js';

const quiet = { log: () => {}, warn: () => {} };
const buf = (doc) => Buffer.from(typeof doc === 'string' ? doc : JSON.stringify(doc));

function fakeMqtt() {
  const client = new EventEmitter();
  client.subscribe = vi.fn((_topics, _opts, cb) => cb(null, []));
  client.publish = vi.fn((_topic, _msg, _opts, cb) => cb?.(null));
  client.end = vi.fn((_force, _opts, cb) => cb?.());
  const connect = vi.fn(() => client);
  return { client, connect };
}

function connectedHub(clock = { t: 1_000_000 }) {
  const { client, connect } = fakeMqtt();
  const hub = createDeviceHub({ env: {}, connect, logger: quiet, now: () => clock.t });
  hub.start();
  client.emit('connect');
  return { hub, client, connect, clock };
}

afterEach(() => setLiveDeviceSource(null));

describe('DeviceHub MQTT bridge', () => {
  it('connects to the local broker by default and subscribes to every home/+ kind', () => {
    const { connect, client } = connectedHub();
    expect(connect.mock.calls[0][0]).toBe('mqtt://127.0.0.1:1883');
    expect(client.subscribe.mock.calls[0][0]).toEqual([...HUB_TOPICS]);
  });

  it('keeps the latest message per kind with its age, and fresh only under 15 s', () => {
    const { hub, client, clock } = connectedHub();
    client.emit('message', 'home/fan/status', buf({ deviceId: 'fan', online: true }));
    client.emit('message', 'home/fan/telemetry', buf({ deviceId: 'fan', on: true, mode: 'auto' }));
    clock.t += 4000;
    let state = hub.allStates().fan;
    expect(state).toMatchObject({ brokerConnected: true, fresh: true, telemetryAgeSeconds: 4, status: { online: true } });
    clock.t += 11001;
    state = hub.deviceState('fan');
    expect(state.fresh).toBe(false);
  });

  it('reports homeCheckSource like the Python gateway (retained replay and offline are not new samples)', () => {
    const { hub, client } = connectedHub();
    const t = 'home/window-sensor/telemetry';
    client.emit('message', t, buf({ doorOpen: false, alarm: false }), { retain: true });
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('waiting');
    client.emit('message', t, buf({ doorOpen: false, alarm: false }), { retain: false });
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('sample');
    client.emit('message', 'home/window-sensor/status', buf({ online: false }));
    client.emit('message', t, buf({ doorOpen: false }), { retain: false });
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('offline');
    client.emit('message', 'home/window-sensor/status', buf({ online: true }));
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('waiting');
    client.emit('message', t, buf({ doorOpen: true }), { retain: false });
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('sample');
    client.emit('close');
    expect(hub.deviceState('window-sensor').homeCheckSource).toBe('waiting');
    expect(hub.deviceState('smart-door-lock').homeCheckSource).toBe('empty');
    client.emit('message', 'home/fan/telemetry', buf({ on: true }));
    expect(hub.deviceState('fan').homeCheckSource).toBeUndefined();
  });

  it('ignores malformed topics, invalid ids, non-JSON and arrays', () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/fan/telemetry/extra', buf({ on: true }));
    client.emit('message', 'home/Fan$/telemetry', buf({ on: true }));
    client.emit('message', 'home/fan/command', buf({ on: true }));
    client.emit('message', 'home/fan/telemetry', buf('not json'));
    client.emit('message', 'home/fan/telemetry', buf([1, 2]));
    client.emit('message', 'home/fan/telemetry', Buffer.alloc(9000, 0x20));
    expect(hub.allStates()).toEqual({});
  });

  it('caps the number of tracked devices', () => {
    const { hub, client } = connectedHub();
    for (let i = 0; i < 40; i += 1) client.emit('message', `home/dev-${i}/telemetry`, buf({ i }));
    expect(Object.keys(hub.allStates())).toHaveLength(32);
  });

  it('marks devices not fresh while the broker is disconnected', () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/lights/telemetry', buf({ rooms: [] }));
    client.emit('close');
    expect(hub.deviceState('lights')).toMatchObject({ brokerConnected: false, fresh: false });
  });

  it('publishes only allowlisted commands, and refuses while offline', async () => {
    const { hub, client } = connectedHub();
    await expect(hub.publishCommand('lights', 'ROOM:2:1')).resolves.toMatchObject({ sent: true, topic: 'home/lights/command' });
    expect(client.publish).toHaveBeenCalledWith('home/lights/command', 'ROOM:2:1', { qos: 1, retain: false }, expect.any(Function));
    await expect(hub.publishCommand('lights', 'ROOM:9:1')).resolves.toEqual({ sent: false, reason: 'COMMAND_NOT_ALLOWED' });
    client.emit('offline');
    await expect(hub.publishCommand('fan', 'ON')).resolves.toEqual({ sent: false, reason: 'BROKER_OFFLINE' });
  });
});

describe('device command allowlist', () => {
  it.each([
    ['fan', 'ON'], ['fan', 'OFF'], ['fan', 'auto'],
    ['lights', 'ROOM:0:1'], ['lights', 'ROOM:4:0'], ['lights', 'ALL:1'],
    ['window-sensor', 'open'], ['window-sensor', 'close'],
    ['ai-nha', 'TONE:ready'], ['ai-nha', 'TONE:timeout']
  ])('allows %s %s', (id, cmd) => expect(isAllowedDeviceCommand(id, cmd)).toBe(true));

  it.each([
    ['fan', 'on'], ['fan', 'ON\n'], ['lights', 'ROOM:5:1'], ['lights', 'ALL:2'],
    ['window-sensor', 'OPEN'], ['ai-nha', 'abc123'], ['environment-sensor', 'ON'],
    ['smart-door-lock', 'open'], ['smart-bin', 'open'], ['smart-bin', 'auto'], ['__proto__', 'ON'], ['fan', 42]
  ])('rejects %s %s', (id, cmd) => expect(isAllowedDeviceCommand(id, cmd)).toBe(false));
});

describe('live device normalization for the new ESP firmware', () => {
  it('reads hub states for fan, lights, ai-nha and the new window fields', () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/fan/telemetry', buf({ deviceId: 'fan', on: true, mode: 'auto', reason: 'gas', gasRaw: 1300, sensorOnline: true }));
    client.emit('message', 'home/lights/telemetry', buf({
      deviceId: 'lights',
      rooms: [{ index: 0, id: 'living-room', name: 'Phòng khách', pins: [32, 23], on: true, extra: 'x' }, { bad: true }]
    }));
    client.emit('message', 'home/ai-nha/telemetry', buf({ deviceId: 'ai-nha', state: 'listening', lastText: 'bật đèn phòng khách', noiseFloor: 190 }));
    client.emit('message', 'home/window-sensor/telemetry', buf({ deviceId: 'window-sensor', windowOpen: true, servo: 'open', closeFailed: false, alertText: '' }));

    const byId = Object.fromEntries(normalizeLiveDevices(hub.allStates()).map((d) => [d.id, d]));
    expect(byId.fan).toMatchObject({ fresh: true, data: { on: true, mode: 'auto', reason: 'gas', gasRaw: 1300 } });
    expect(byId.lights.data.rooms).toEqual([{ index: 0, id: 'living-room', name: 'Phòng khách', on: true }]);
    expect(byId['ai-nha'].data).toEqual({ state: 'listening', noiseFloor: 190 });
    expect(byId['window-sensor'].data).toMatchObject({ windowOpen: true, servo: 'open', closeFailed: false });
  });

  it('passes the simulator tag through and never treats it as a data field', () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/fan/telemetry', buf({ deviceId: 'fan', on: true, simulated: true }));
    client.emit('message', 'home/lights/telemetry', buf({ deviceId: 'lights', rooms: [] }));
    const byId = Object.fromEntries(normalizeLiveDevices(hub.allStates()).map((d) => [d.id, d]));
    expect(byId.fan).toMatchObject({ simulated: true, data: { on: true } });
    expect(byId.fan.data.simulated).toBeUndefined();
    expect(byId.lights.simulated).toBe(false);
  });

  it('drops leftover simulator readings once the simulator stops', () => {
    const { hub, client, clock } = connectedHub();
    client.emit('message', 'home/smart-bin/telemetry', buf({ fillPercent: 40, simulated: true }));
    clock.t += 20000;
    const bin = normalizeLiveDevices(hub.allStates()).find((d) => d.id === 'smart-bin');
    expect(bin).toMatchObject({ fresh: false, simulated: true, data: null, ageSeconds: 20 });
  });

  it('reports the offline LWT as not fresh even with recent telemetry', () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/fan/telemetry', buf({ on: false }));
    client.emit('message', 'home/fan/status', buf({ deviceId: 'fan', online: false }));
    expect(normalizeLiveDevices(hub.allStates()).find((d) => d.id === 'fan').fresh).toBe(false);
  });

  it('fetchGatewayDevices reads the registered hub instead of calling HTTP', async () => {
    const { hub, client } = connectedHub();
    client.emit('message', 'home/smart-bin/telemetry', buf({ sensorOk: true, fillPercent: 40 }));
    setLiveDeviceSource(hub);
    const fetchImpl = vi.fn();
    const devices = await fetchGatewayDevices({ fetchImpl });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(devices.find((d) => d.id === 'smart-bin').data).toEqual({ sensorOk: true, fillPercent: 40 });
  });
});

describe('POST /api/live-devices/:deviceId/command', () => {
  const ORIGIN = 'http://localhost:5000';

  function appWith({ role = 'owner', hub } = {}) {
    const recordActivity = vi.fn();
    const deviceAccessService = {
      getAccessibleDeviceIds: async () => new Set(),
      getDeviceAccess: async () => ({
        canControl: role === 'owner',
        canView: role !== null,
        device: { ownerUserId: 'owner-1', ownershipEpoch: 2 }
      })
    };
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { _id: role === 'owner' ? 'owner-1' : 'viewer-1' }; next(); });
    app.use('/api/live-devices', createLiveDeviceRouter({
      auth: (_req, _res, next) => next(), deviceAccessService, deviceHub: hub, recordActivity
    }));
    return { app, recordActivity };
  }

  const send = (app, id, body, origin = ORIGIN) =>
    request(app).post(`/api/live-devices/${id}/command`).set('Origin', origin).set('Content-Type', 'application/json').send(body);

  it('lets the owner send a valid command and records it in the activity log', async () => {
    const { hub, client } = connectedHub();
    const { app, recordActivity } = appWith({ hub });
    const res = await send(app, 'fan', { command: 'ON' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ deviceId: 'fan', command: 'ON', sent: true });
    expect(client.publish).toHaveBeenCalledWith('home/fan/command', 'ON', expect.any(Object), expect.any(Function));
    expect(recordActivity).toHaveBeenCalledWith(expect.objectContaining({
      action: 'DEVICE_COMMAND_SENT', actorId: 'owner-1', ownerId: 'owner-1', deviceId: 'fan', ownershipEpoch: 2, detail: 'ON'
    }));
  });

  it('forbids viewers from controlling a device', async () => {
    const { hub, client } = connectedHub();
    const { app } = appWith({ role: 'viewer', hub });
    const res = await send(app, 'lights', { command: 'ALL:1' });
    expect(res.status).toBe(403);
    expect(client.publish).not.toHaveBeenCalled();
  });

  it('rejects invalid commands and non-controllable devices before touching MQTT', async () => {
    const { hub, client } = connectedHub();
    const { app } = appWith({ hub });
    expect((await send(app, 'lights', { command: 'ROOM:7:1' })).status).toBe(400);
    expect((await send(app, 'environment-sensor', { command: 'ON' })).status).toBe(404);
    expect((await send(app, 'fan', {})).status).toBe(400);
    expect(client.publish).not.toHaveBeenCalled();
  });

  it('rejects a foreign Origin (CSRF)', async () => {
    const { hub } = connectedHub();
    const { app } = appWith({ hub });
    expect((await send(app, 'fan', { command: 'ON' }, 'http://evil.invalid')).status).toBe(403);
  });

  it('returns 503 when the broker is offline or the hub is disabled', async () => {
    const { hub, client } = connectedHub();
    client.emit('offline');
    expect((await send(appWith({ hub }).app, 'fan', { command: 'OFF' })).status).toBe(503);
    expect((await send(appWith({ hub: null }).app, 'fan', { command: 'OFF' })).status).toBe(503);
  });
});

describe('embedded broker', () => {
  it('is skipped when disabled', async () => {
    const loadAedes = vi.fn();
    await expect(startEmbeddedBroker({ env: { MQTT_BROKER_EMBEDDED: 'false' }, logger: quiet, loadAedes })).resolves.toBeNull();
    expect(loadAedes).not.toHaveBeenCalled();
  });

  it('falls back to an external broker when aedes is not installed', async () => {
    const logger = { log: vi.fn(), warn: vi.fn() };
    const result = await startEmbeddedBroker({
      env: {}, logger, probePort: async () => false,
      loadAedes: async () => { throw new Error('Cannot find package'); }
    });
    expect(result).toBeNull();
    expect(logger.warn.mock.calls[0][0]).toMatch(/aedes/);
  });

  it('does not open a second broker when the port already has one (mosquitto)', async () => {
    const loadAedes = vi.fn();
    const logger = { log: vi.fn(), warn: vi.fn() };
    const result = await startEmbeddedBroker({ env: {}, logger, loadAedes, probePort: async () => true });
    expect(result).toBeNull();
    expect(loadAedes).not.toHaveBeenCalled();
    expect(logger.warn.mock.calls[0][0]).toMatch(/mosquitto/);
  });
});
