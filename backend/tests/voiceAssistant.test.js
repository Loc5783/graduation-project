import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

vi.mock('../src/services/activityLog.js', () => ({ recordActivity: vi.fn(async () => {}) }));
vi.mock('../src/services/houseModeService.js', () => ({ updateHouseMode: vi.fn(async () => {}) }));

import { parseVoiceCommand } from '../src/services/voiceCommandService.js';
import { createAssistantRouter } from '../src/routes/assistantRoutes.js';
import { isAllowedDeviceCommand } from '../src/iot/deviceCommands.js';
import { jexAudioUrl } from '../src/services/jexAudio.js';

const examples = [
  ['hello jex', { kind: 'WAKE_ONLY' }],
  ['hello jex bật đèn phòng ngủ', { kind: 'DEVICE', deviceId: 'lights', command: 'ROOM:4:1' }],
  ['hello jack', { kind: 'WAKE_ONLY' }],
  ['Hello Giắc', { kind: 'WAKE_ONLY' }],
  ['jack', { kind: 'WAKE_ONLY' }],
  ['Hello Jack bật đèn phòng ngủ', { kind: 'DEVICE', deviceId: 'lights', command: 'ROOM:4:1' }],
  ['Hello dép Tắt Đèn phòng ngủ', { kind: 'DEVICE', deviceId: 'lights', command: 'ROOM:4:0' }],
  ['alo dắc bật quạt', { kind: 'DEVICE', deviceId: 'fan', command: 'ON' }],
  ['đẹp', { kind: 'UNKNOWN' }],
  ['tắt đèn phòng ngủ', { kind: 'DEVICE', deviceId: 'lights', command: 'ROOM:4:0' }],
  ['mở cửa', { kind: 'NEEDS_CLARIFICATION' }],
  ['đóng cửa', { kind: 'NEEDS_CLARIFICATION' }],
  ['mở cửa chính', { kind: 'DEVICE', deviceId: 'smart-door-lock', command: 'unlock' }],
  ['khóa cửa chính', { kind: 'DEVICE', deviceId: 'smart-door-lock', command: 'lock' }],
  ['mở cửa sổ', { kind: 'DEVICE', deviceId: 'window-sensor', command: 'open' }],
  ['đóng cửa sổ', { kind: 'DEVICE', deviceId: 'window-sensor', command: 'close' }],
  ['bật quạt', { kind: 'DEVICE', deviceId: 'fan', command: 'ON' }],
  ['chế độ đi vắng', { kind: 'HOUSE_MODE', mode: 'AWAY' }],
  // "tất cả" và "tắt" cùng thành "tat" khi bỏ dấu: "bật tất cả" vẫn phải là bật.
  ['Bật tất cả đèn', { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:1' }],
  ['Hello Jack mở tất cả đèn', { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:1' }],
  ['bat tat ca den', { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:1' }],
  ['Tắt tất cả đèn', { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:0' }],
  ['tat tat ca den', { kind: 'DEVICE', deviceId: 'lights', command: 'ALL:0' }]
];

function makeApp({ canControl = true, publishResult = { sent: true }, deviceState } = {}) {
  const publishCommand = vi.fn(async () => publishResult);
  const getDeviceAccess = vi.fn(async (_userId, deviceId) => ({
    canControl,
    device: { ownerUserId: 'owner', ownershipEpoch: 1, deviceId }
  }));
  const app = express();
  app.use(express.json());
  app.use('/api/ai-assistant', createAssistantRouter({
    auth: (req, _res, next) => { req.user = { _id: 'owner' }; next(); },
    deviceHub: deviceState ? { publishCommand, deviceState } : { publishCommand },
    deviceAccessService: { getDeviceAccess }
  }));
  return { app, publishCommand, getDeviceAccess };
}

describe('web voice assistant', () => {
  it.each(examples)('parses %s', (text, expected) => {
    expect(parseVoiceCommand(text)).toMatchObject(expected);
  });

  it('does not play tones or control devices for a shared viewer', async () => {
    const { app, publishCommand } = makeApp({ canControl: false });
    for (const text of ['hello jex', 'bật đèn phòng ngủ']) {
      const res = await request(app).post('/api/ai-assistant/command')
        .set('Origin', 'http://127.0.0.1:5000').send({ text });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    }
    expect(publishCommand).not.toHaveBeenCalled();
  });

  it('sends Jex speech to the ESP and routes a room command for the owner', async () => {
    const { app, publishCommand } = makeApp();
    const wake = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'hello jex' });
    expect(wake.status).toBe(200);
    expect(publishCommand).toHaveBeenCalledWith('ai-nha', jexAudioUrl('ready'));

    const command = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'bật đèn phòng ngủ' });
    expect(command.status).toBe(200);
    expect(publishCommand).toHaveBeenCalledWith('lights', 'ROOM:4:1');
    expect(publishCommand).toHaveBeenCalledWith('ai-nha', jexAudioUrl('lights-on'));
    expect(command.body.message).toContain('Hãy chờ trạng thái thiết bị cập nhật');
  });

  it('does not unlock either device when the door command is ambiguous', async () => {
    const { app, publishCommand } = makeApp();
    const res = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'mở cửa' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('NEEDS_CLARIFICATION');
    expect(publishCommand).toHaveBeenCalledWith('ai-nha', jexAudioUrl('choose-door'));
    expect(publishCommand).not.toHaveBeenCalledWith('smart-door-lock', 'unlock');
    expect(publishCommand).not.toHaveBeenCalledWith('window-sensor', 'open');
  });

  it('routes explicit main-door and window commands to separate devices', async () => {
    const { app, publishCommand } = makeApp();
    const mainDoor = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'mở cửa chính' });
    expect(mainDoor.status).toBe(200);
    expect(publishCommand).toHaveBeenCalledWith('smart-door-lock', 'unlock');
    expect(publishCommand).not.toHaveBeenCalledWith('window-sensor', 'open');

    publishCommand.mockClear();
    const window = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'mở cửa sổ' });
    expect(window.status).toBe(200);
    expect(publishCommand).toHaveBeenCalledWith('window-sensor', 'open');
    expect(publishCommand).not.toHaveBeenCalledWith('smart-door-lock', 'unlock');
  });

  it('serves only fixed WAV replies to the ESP without a browser cookie', async () => {
    const { app } = makeApp();
    const audio = await request(app).get('/api/ai-assistant/audio/ready');
    expect(audio.status).toBe(200);
    expect(audio.headers['content-type']).toMatch(/audio\/wav/);
    expect(audio.body.subarray(0, 4).toString()).toBe('RIFF');
    expect((await request(app).get('/api/ai-assistant/audio/../voiceCommandService.js')).status).toBe(404);
    expect((await request(app).get('/api/ai-assistant/audio/invalid')).status).toBe(404);
    expect(isAllowedDeviceCommand('ai-nha', jexAudioUrl('ready'))).toBe(true);
    expect(isAllowedDeviceCommand('ai-nha', 'http://evil.invalid/attack')).toBe(false);
  });

  it('does not claim the assistant is listening when the broker is offline', async () => {
    const { app } = makeApp({ publishResult: { sent: false, reason: 'BROKER_OFFLINE' } });
    const res = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'hello jex' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('BROKER_OFFLINE');
  });

  it('says the target device is offline instead of claiming the command was sent', async () => {
    const { app, publishCommand } = makeApp({ deviceState: (id) => ({ device: id, fresh: id !== 'fan' }) });
    const fan = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'bật quạt' });
    expect(fan.status).toBe(503);
    expect(fan.body.code).toBe('DEVICE_OFFLINE');
    expect(fan.body.message).toMatch(/Quạt bếp đang mất kết nối/);
    expect(publishCommand).not.toHaveBeenCalledWith('fan', 'ON');
    expect(publishCommand).toHaveBeenCalledWith('ai-nha', jexAudioUrl('offline'));

    const lights = await request(app).post('/api/ai-assistant/command')
      .set('Origin', 'http://127.0.0.1:5000').send({ text: 'bật tất cả đèn' });
    expect(lights.status).toBe(200);
    expect(publishCommand).toHaveBeenCalledWith('lights', 'ALL:1');
  });
});
