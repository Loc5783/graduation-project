import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { deriveHubStatus } from '../utils/hubStatusHelper.js';
import HubStatusIndicator from '../shared/components/HubStatusIndicator.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('HubStatusSafety - Thuật toán trạng thái Hub và An toàn Viễn trắc', () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    vi.restoreAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    root = null;
  });

  it('1. Broker true + telemetry fresh (< 15s) -> online', () => {
    const devices = [
      { id: 'env-01', fresh: true, brokerConnected: true, ageSeconds: 4.5 }
    ];
    const res = deriveHubStatus(devices, false, false);
    expect(res.status).toBe('online');
    expect(res.isOnline).toBe(true);
    expect(res.freshCount).toBe(1);
    expect(res.staleCount).toBe(0);
    expect(res.minAgeSeconds).toBe(4.5);
  });

  it('2. Broker true + tất cả fresh false (age >= 15s) -> stale (KHÔNG BÁO ONLINE)', () => {
    const devices = [
      { id: 'env-01', fresh: false, brokerConnected: true, ageSeconds: 45.0 },
      { id: 'bin-01', fresh: false, brokerConnected: true, ageSeconds: 120.0 }
    ];
    const res = deriveHubStatus(devices, false, false);
    expect(res.status).toBe('stale');
    expect(res.isOnline).toBe(false);
    expect(res.isStale).toBe(true);
    expect(res.freshCount).toBe(0);
    expect(res.staleCount).toBe(2);
    expect(res.minAgeSeconds).toBe(45.0);
  });

  it('3. API error -> unreachable', () => {
    const devices = [
      { id: 'env-01', fresh: true, brokerConnected: true, ageSeconds: 2.0 }
    ];
    const res = deriveHubStatus(devices, false, true);
    expect(res.status).toBe('unreachable');
    expect(res.isOnline).toBe(false);
  });

  it('4. Devices rỗng / chưa từng nhận dữ liệu -> not_connected', () => {
    const res = deriveHubStatus([], false, false);
    expect(res.status).toBe('not_connected');
    expect(res.isOnline).toBe(false);
  });

  it('5. Loading lần đầu tiên khi chưa có dữ liệu -> connecting', () => {
    const res = deriveHubStatus([], true, false);
    expect(res.status).toBe('connecting');
    expect(res.isOnline).toBe(false);
  });

  it('6. Một thiết bị tươi, hai thiết bị stale -> online nhưng thể hiện đúng số lượng stale', () => {
    const devices = [
      { id: 'env-01', fresh: true, brokerConnected: true, ageSeconds: 3.0 },
      { id: 'bin-01', fresh: false, brokerConnected: false, ageSeconds: 50.0 },
      { id: 'door-01', fresh: false, brokerConnected: true, ageSeconds: 90.0 }
    ];
    const res = deriveHubStatus(devices, false, false);
    expect(res.status).toBe('online');
    expect(res.isOnline).toBe(true);
    expect(res.isStale).toBe(true);
    expect(res.freshCount).toBe(1);
    expect(res.staleCount).toBe(2);
    expect(res.totalCount).toBe(3);
    expect(res.minAgeSeconds).toBe(3.0);
  });

  it('7. HubStatusIndicator render đúng tooltip phân biệt lần API cập nhật và tuổi telemetry', async () => {
    await act(async () => {
      root.render(
        <LanguageProvider>
          <HubStatusIndicator status="stale" lastSeen="10:30:00" />
        </LanguageProvider>
      );
    });

    const indicator = container.querySelector('.hub-status-indicator');
    expect(indicator).not.toBeNull();
    expect(indicator.className).toContain('status-stale');
    expect(indicator.textContent).toContain('Dữ liệu cũ');
    expect(indicator.getAttribute('title')).toContain('10:30:00');
  });
});
