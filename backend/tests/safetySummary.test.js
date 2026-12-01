import { describe, it, expect } from 'vitest';
import { deriveSafetySummary, evaluateMonitoredAreas } from '../../mobile/src/utils/safetySummary.js';

describe('Safety Summary Logic Tests (Single Source of Truth)', () => {
  const freshDevice = { id: 'environment-sensor', deviceId: 'environment-sensor' };
  const freshLiveData = {
    'environment-sensor': {
      fresh: true,
      telemetryAgeSeconds: 2,
      data: { gasRaw: 200, alertLevel: 'SAFE' }
    }
  };

  it('1. Đang tải (loading=true) -> status loading', () => {
    const res = deriveSafetySummary({
      loading: true,
      hubConnected: true,
      devices: [freshDevice],
      liveData: freshLiveData
    });
    expect(res.status).toBe('loading');
    expect(res.title).toContain('Đang kiểm tra an ninh');
  });

  it('2. Hub disconnected + danh sách cảnh báo rỗng -> KHÔNG ĐƯỢC BÁO SAFE, trả về offline', () => {
    const res = deriveSafetySummary({
      hubConnected: false,
      loading: false,
      devices: [freshDevice],
      activeAlerts: [],
      liveData: freshLiveData
    });
    expect(res.status).toBe('offline');
    expect(res.title).toBe('Không thể xác nhận trạng thái an toàn');
    expect(res.description).toContain('mất kết nối với Hub');
    expect(res.severity).toBe('WARNING');
  });

  it('3. Lỗi mạng / requestError -> trả về offline kèm nguyên nhân', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      requestError: 'Mạng Wi-Fi bị ngắt quãng',
      devices: [freshDevice],
      activeAlerts: []
    });
    expect(res.status).toBe('offline');
    expect(res.reasons).toContain('Mạng Wi-Fi bị ngắt quãng');
  });

  it('4. Hub connected + tất cả dữ liệu tươi và an toàn -> safe', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      loading: false,
      devices: [freshDevice],
      activeAlerts: [],
      liveData: freshLiveData
    });
    expect(res.status).toBe('safe');
    expect(res.title).toBe('Hệ thống an toàn');
    expect(res.severity).toBe('SAFE');
  });

  it('5. Hub connected + một thiết bị offline -> unknown "Chưa thể xác nhận an toàn toàn bộ"', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      loading: false,
      devices: [
        freshDevice,
        { id: 'smart-door-lock', deviceId: 'smart-door-lock' }
      ],
      activeAlerts: [],
      liveData: {
        ...freshLiveData,
        'smart-door-lock': { fresh: false, telemetryAgeSeconds: 45, data: {} }
      }
    });
    expect(res.status).toBe('unknown');
    expect(res.title).toBe('Chưa thể xác nhận an toàn toàn bộ');
    expect(res.counts.offlineDevices).toBe(1);
  });

  it('6. Có sự cố khẩn cấp (CRITICAL / Gas DANGER) -> danger', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      loading: false,
      devices: [freshDevice],
      activeAlerts: [
        { id: 'gas-1', severity: 'CRITICAL', title: '🚨 Rò rỉ khí gas nguy hiểm', message: 'Vượt ngưỡng' }
      ],
      liveData: freshLiveData
    });
    expect(res.status).toBe('danger');
    expect(res.title).toBe('PHÁT HIỆN SỰ CỐ KHẨN CẤP!');
    expect(res.severity).toBe('CRITICAL');
  });

  it('7. Có sự cố chú ý (WARNING) -> warning', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      loading: false,
      devices: [freshDevice],
      activeAlerts: [
        { id: 'gas-warn-1', severity: 'WARNING', title: '⚠️ Khí gas tăng nhẹ', message: 'Cần chú ý' }
      ],
      liveData: freshLiveData
    });
    expect(res.status).toBe('warning');
    expect(res.title).toBe('Cần chú ý an toàn');
    expect(res.severity).toBe('WARNING');
  });

  it('8. Tài khoản không sở hữu thiết bị nào -> unknown "Chưa kết nối thiết bị nào"', () => {
    const res = deriveSafetySummary({
      hubConnected: true,
      loading: false,
      devices: [],
      activeAlerts: []
    });
    expect(res.status).toBe('unknown');
    expect(res.title).toBe('Chưa kết nối thiết bị nào');
  });

  describe('evaluateMonitoredAreas', () => {
    it('Chỉ đánh giá thiết bị người dùng thực sự có trong danh sách', () => {
      const areas = evaluateMonitoredAreas({
        devices: [{ id: 'environment-sensor', deviceId: 'environment-sensor' }],
        liveData: freshLiveData,
        hubConnected: true
      });
      expect(areas.length).toBe(1);
      expect(areas[0].key).toBe('gas');
      expect(areas[0].statusText).toBe('An toàn');
    });

    it('Khi Hub offline, khu vực phải hiển thị "Mất kết nối", KHÔNG ĐƯỢC báo "An toàn"', () => {
      const areas = evaluateMonitoredAreas({
        devices: [{ id: 'environment-sensor', deviceId: 'environment-sensor' }],
        liveData: freshLiveData,
        hubConnected: false
      });
      expect(areas[0].statusText).toBe('Mất kết nối');
      expect(areas[0].isOffline).toBe(true);
    });

    it('Khi telemetry không tươi, khu vực phải hiển thị "Dữ liệu cũ"', () => {
      const areas = evaluateMonitoredAreas({
        devices: [{ id: 'environment-sensor', deviceId: 'environment-sensor' }],
        liveData: {
          'environment-sensor': { fresh: false, telemetryAgeSeconds: 30, data: { gasRaw: 200 } }
        },
        hubConnected: true
      });
      expect(areas[0].statusText).toBe('Dữ liệu cũ');
      expect(areas[0].isOffline).toBe(true);
    });
  });
});
