import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import HomeControlPanel from '../modules/home-controls/HomeControlPanel.jsx';

const live = vi.hoisted(() => ({ value: { devices: [], loading: false, error: false } }));
vi.mock('../context/LiveDeviceContext.jsx', () => ({ useLiveDevices: () => live.value }));
vi.mock('../services/authService.js', () => ({ apiRequest: vi.fn(), isPreviewMode: () => false }));
import { apiRequest } from '../services/authService.js';

const rooms = [
  { index: 0, id: 'living-room', name: 'Phòng khách', on: true },
  { index: 1, id: 'kitchen', name: 'Bếp', on: false }
];

describe('HomeControlPanel (ai-nha, fan, lights)', () => {
  let host, root;
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    apiRequest.mockReset();
    host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
  const render = (deviceId) => act(async () => root.render(<HomeControlPanel deviceId={deviceId} />));
  const button = (text) => [...host.querySelectorAll('button')].find((b) => b.textContent === text);

  it('lists rooms and toggles one room with the matching command', async () => {
    live.value = { devices: [{ id: 'lights', fresh: true, brokerConnected: true, ageSeconds: 1, data: { rooms, wifiRssi: -50 } }] };
    apiRequest.mockResolvedValue({ success: true });
    await render('lights');
    expect(host.textContent).toContain('Phòng khách');
    expect(host.textContent).toContain('Đang sáng');
    // Mỗi khu là một nút gạt (role="switch"); gạt là đổi ngay trên giao diện trong lúc chờ ESP xác nhận.
    const kitchen = host.querySelector('[role="switch"][aria-label="Bếp"]');
    expect(kitchen.getAttribute('aria-checked')).toBe('false');
    await act(async () => kitchen.click());
    expect(apiRequest).toHaveBeenCalledWith('/api/live-devices/lights/command', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ command: 'ROOM:1:1' })
    }));
    expect(kitchen.getAttribute('aria-checked')).toBe('true');
  });

  it('shows fan mode as pressed and explains a 403 for non-owners', async () => {
    live.value = { devices: [{ id: 'fan', fresh: true, brokerConnected: true, ageSeconds: 1, data: { on: true, mode: 'auto', reason: 'gas', gasRaw: 1400 } }] };
    apiRequest.mockResolvedValue({ success: false, status: 403 });
    await render('fan');
    expect(host.textContent).toContain('Có gas');
    expect(button('Tự động').getAttribute('aria-pressed')).toBe('true');
    await act(async () => button('Tắt').click());
    expect(apiRequest.mock.calls[0][1].body).toBe(JSON.stringify({ command: 'OFF' }));
    expect(host.textContent).toContain('Chỉ chủ thiết bị');
  });

  it('sends AI Nhà test tones', async () => {
    live.value = { devices: [{ id: 'ai-nha', fresh: true, brokerConnected: true, ageSeconds: 1, data: { state: 'listening', noiseFloor: 190 } }] };
    apiRequest.mockResolvedValue({ success: true });
    await render('ai-nha');
    expect(host.textContent).toContain('Đang nghe');
    await act(async () => button('OK').click());
    expect(apiRequest.mock.calls[0][1].body).toBe(JSON.stringify({ command: 'TONE:ok' }));
  });

  it('sends a voice assistant command from the web and shows the server reply', async () => {
    live.value = { devices: [{ id: 'ai-nha', fresh: true, brokerConnected: true, ageSeconds: 1, data: { state: 'speaker' } }] };
    apiRequest.mockResolvedValue({ success: true, message: 'Đã gửi lệnh. Chờ thiết bị cập nhật.' });
    await render('ai-nha');
    await act(async () => button('Bật đèn phòng ngủ').click());
    expect(apiRequest).toHaveBeenCalledWith('/api/ai-assistant/command', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ text: 'Bật đèn phòng ngủ' })
    }));
    expect(host.textContent).toContain('Đã gửi lệnh. Chờ thiết bị cập nhật.');
    expect(button('Mở cửa chính')).toBeTruthy();
    expect(button('Mở cửa sổ')).toBeTruthy();
    expect(button('Mở cửa')).toBeFalsy();
  });

  it('labels simulator data so it is never mistaken for real hardware', async () => {
    live.value = { devices: [{ id: 'fan', fresh: true, simulated: true, brokerConnected: true, ageSeconds: 1, data: { on: false, mode: 'auto', reason: 'idle' } }] };
    await render('fan');
    expect(host.querySelector('.hc-sim-badge').textContent).toBe('Giả lập');
    expect(host.textContent).toContain('không phải thiết bị thật');
  });

  it('says when the device is not paired, offline or has no data, without control buttons', async () => {
    live.value = { devices: [] };
    await render('fan');
    expect(host.textContent).toContain('chưa ghép nối');
    expect(host.querySelectorAll('button')).toHaveLength(0);

    live.value = { devices: [{ id: 'fan', fresh: false, brokerConnected: true, ageSeconds: null, data: null }] };
    await render('fan');
    expect(host.textContent).toContain('Mất kết nối');
    expect(host.textContent).toContain('đang mất kết nối');
  });
});
