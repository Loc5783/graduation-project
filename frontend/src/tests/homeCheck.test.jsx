import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { LiveDeviceProvider, useLiveDevices } from '../context/LiveDeviceContext.jsx';
import { apiRequest } from '../services/authService.js';

const auth = vi.hoisted(() => ({ currentUser: { id: 'home-check-user' }, handleUnauthorized: vi.fn() }));
vi.mock('../context/AuthContext.jsx', () => ({ useAuthContext: () => auth }));
vi.mock('../services/authService.js', () => ({ apiRequest: vi.fn(), isPreviewMode: () => false }));
import { renderToStaticMarkup } from 'react-dom/server';
import HomeCheck from '../pages/overview/HomeCheck.jsx';
import { evaluateHomeCheck } from '../utils/homeCheck.js';

const windowDevice = { id: 'window-sensor' };
const reading = { id: windowDevice.id, fresh: true, ageSeconds: 1, brokerConnected: true, homeCheckSource: 'sample', data: { doorOpen: true } };
const evaluate = (changes, device = windowDevice) => evaluateHomeCheck(device, { ...reading, ...changes }, false, false);

function ConnectedCheck() {
  const live = useLiveDevices();
  return <HomeCheck devices={[windowDevice]} readings={live.devices} loading={live.loading} error={live.error} />;
}

describe('Home check', () => {
  it('updates the window through polling, disconnect, recovery and an expired pending request', async () => {
    vi.useFakeTimers();
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement('div');
    const root = createRoot(host);
    const respond = changes => apiRequest.mockResolvedValue({
      success: true, data: { devices: [{ ...reading, ...changes }] }
    });
    try {
      respond({});
      await act(async () => root.render(<LiveDeviceProvider><ConnectedCheck /></LiveDeviceProvider>));
      expect(host.textContent).toContain('Đang mở');
      respond({ data: { doorOpen: false, alarm: false } });
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(host.textContent).toContain('Đã khép');
      respond({ fresh: false, homeCheckSource: 'offline' });
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(host.textContent).toContain('đã báo mất kết nối');
      respond({ homeCheckSource: 'waiting' });
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(host.textContent).toContain('Đang chờ');
      expect(host.textContent).not.toContain('Đã khép');
      respond({});
      await act(async () => vi.advanceTimersByTimeAsync(3000));
      expect(host.textContent).toContain('Đang mở');
      apiRequest.mockImplementation(() => new Promise(() => {}));
      await act(async () => vi.advanceTimersByTimeAsync(15000));
      expect(host.textContent).toContain('Chưa kiểm tra được');
      expect(host.textContent).not.toContain('Đang mở');
    } finally {
      await act(async () => root.unmount());
      vi.useRealTimers();
      apiRequest.mockReset();
    }
  });
  it.each([
    [{}, 'open'], [{ data: { doorOpen: false, alarm: false } }, 'closed'], [{ data: { doorOpen: 'false' } }, 'missing'],
    [{ data: { doorOpen: false } }, 'missing'], [{ data: { doorOpen: false, alarm: 'false' } }, 'missing'],
    [{ data: {} }, 'missing'], [{ data: null }, 'missing'], [{ ageSeconds: 15 }, 'stale'],
    [{ fresh: false }, 'stale'], [{ brokerConnected: false }, 'broker'],
    [{ homeCheckSource: 'offline' }, 'offline'], [{ homeCheckSource: 'waiting' }, 'waiting'],
    [{ homeCheckSource: 'empty' }, 'empty'], [{ awaitingNewReading: true }, 'waiting'],
    [{ collectionEnabled: false }, 'paused'], [{ homeCheckSource: undefined }, 'waiting']
  ])('classifies window evidence %o', (changes, reason) => expect(evaluate(changes).reason).toBe(reason));

  it('keeps closure separate from lock confirmation', () => {
    expect(evaluate({ data: { doorOpen: false, boltCommand: 'locked' } }, { id: 'smart-door-lock' }))
      .toEqual({ group: 'unknown', reason: 'bolt' });
  });
  it.each([
    [{ isWarmingUp: false, alertLevel: 1, alertLevelText: 'DANGER' }, 'missing'],
    [{ isWarmingUp: false, alertLevel: 1, alertLevelText: 'SAFE' }, 'gasNormal'],
    [{ alertLevel: 1 }, 'missing'], [{ isWarmingUp: true, alertLevel: 1 }, 'warmup'],
    [{ isWarmingUp: false, alertLevel: 1 }, 'gasNormal'], [{ isWarmingUp: false, alertLevel: 2 }, 'gasWarning'],
    [{ isWarmingUp: false, alertLevel: 3 }, 'gasDanger'], [{ isWarmingUp: false, alertLevel: '1' }, 'missing']
  ])('validates gas sensor evidence %o', (data, reason) => {
    expect(evaluate({ data }, { id: 'environment-sensor' }).reason).toBe(reason);
  });
  it('orders urgent ahead of open windows, respects the device list and offers no controls', () => {
    const env = { id: 'environment-sensor' };
    const readings = [reading, { ...reading, ...env, data: { isWarmingUp: false, alertLevel: 3 } }];
    const render = devices => renderToStaticMarkup(<HomeCheck devices={devices} readings={readings} />);
    const html = render([windowDevice, env, { id: 'smart-plug' }]);
    expect(html.indexOf('Cảnh báo cần chú ý ngay')).toBeLessThan(html.indexOf('Việc cần xử lý'));
    expect(html).not.toMatch(/<button|Ổ cắm/);
    expect(render([windowDevice])).not.toContain('Môi trường');
    expect(render([])).toBe('');
    expect(evaluateHomeCheck(windowDevice, reading, false, true).reason).toBe('gateway');
  });
});
