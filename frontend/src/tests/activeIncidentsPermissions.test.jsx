import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ActiveIncidentsBanner from '../shared/components/ActiveIncidentsBanner.jsx';
import { AuthContext } from '../context/AuthContext.jsx';
import { LiveDeviceContext } from '../context/LiveDeviceContext.jsx';
import { MyDevicesContext } from '../context/MyDevicesContext.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import * as incidentService from '../services/incidentService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('ActiveIncidentsPermissions - Phân quyền và Ma trận an toàn Alert Center', () => {
  let container = null;
  let root = null;
  const mockOwnerUser = { id: 'user-owner', name: 'Chủ nhà', email: 'owner@example.com' };
  const mockViewerUser = { id: 'user-viewer', name: 'Người xem', email: 'viewer@example.com' };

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

  it('1. Owner nhìn thấy nút "Đánh dấu đã xử lý" cho thiết bị mình sở hữu', async () => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: [{
        incidentId: 'INC-GAS-01',
        deviceId: 'env-sensor-01',
        type: 'GAS_LEAK',
        severity: 'critical',
        state: 'OPEN',
        title: 'Rò rỉ khí gas nguy hiểm',
        message: 'Nồng độ gas vượt ngưỡng',
        openedAt: new Date().toISOString()
      }]
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: true, brokerConnected: true, ageSeconds: 2 }],
      loading: false,
      error: false
    };

    const myDevicesVal = {
      isOwner: (id) => id === 'env-sensor-01',
      isViewer: () => false
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockOwnerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={myDevicesVal}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Rò rỉ khí gas nguy hiểm');
    expect(container.textContent).toContain('Xem chi tiết');
    const resolveBtn = container.querySelector('button.btn-resolve');
    expect(resolveBtn).not.toBeNull();
    expect(resolveBtn.textContent).toContain('Đánh dấu đã xử lý');
  });

  it('2. Viewer KHÔNG nhìn thấy nút "Đánh dấu đã xử lý", chỉ xem chi tiết và hướng dẫn', async () => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: [{
        incidentId: 'INC-GAS-02',
        deviceId: 'env-sensor-01',
        type: 'GAS_LEAK',
        severity: 'critical',
        state: 'OPEN',
        title: 'Cảnh báo rò rỉ gas',
        message: 'Nồng độ gas cao',
        openedAt: new Date().toISOString()
      }]
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: true, brokerConnected: true, ageSeconds: 2 }],
      loading: false,
      error: false
    };

    const myDevicesVal = {
      isOwner: () => false, // Viewer thuần
      isViewer: () => true
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockViewerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={myDevicesVal}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Cảnh báo rò rỉ gas');
    expect(container.textContent).toContain('Xem chi tiết');
    expect(container.textContent).toContain('hướng dẫn');

    // TUYỆT ĐỐI KHÔNG render nút "Đánh dấu đã xử lý"
    const resolveBtn = container.querySelector('button.btn-resolve');
    expect(resolveBtn).toBeNull();
  });

  it('3. Khi resolve trả về 403 (bị từ chối quyền), hiển thị thông báo lỗi quyền trung thực', async () => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: [{
        incidentId: 'INC-GAS-03',
        deviceId: 'env-sensor-01',
        type: 'GAS_LEAK',
        severity: 'critical',
        state: 'OPEN',
        title: 'Sự cố cần xử lý',
        message: 'Chi tiết sự cố',
        openedAt: new Date().toISOString()
      }]
    });

    vi.spyOn(incidentService, 'resolveIncidentApi').mockResolvedValue({
      success: false,
      status: 403,
      message: 'Chỉ chủ sở hữu hiện tại mới có quyền đánh dấu xử lý sự cố.'
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: true, brokerConnected: true, ageSeconds: 2 }],
      loading: false,
      error: false
    };

    const myDevicesVal = {
      isOwner: () => true,
      isViewer: () => false
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockOwnerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={myDevicesVal}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    const resolveBtn = container.querySelector('button.btn-resolve');
    expect(resolveBtn).not.toBeNull();

    await act(async () => {
      resolveBtn.click();
    });

    expect(container.textContent).toContain('Chỉ chủ sở hữu thiết bị mới có quyền giải quyết sự cố');
  });

  it('4. Khi không có sự cố nhưng dữ liệu stale (cũ), TUYỆT ĐỐI KHÔNG báo "Hệ thống an toàn"', async () => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: []
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: false, brokerConnected: true, ageSeconds: 50 }],
      loading: false,
      error: false
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockOwnerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={{ isOwner: () => true }}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Dữ liệu cảm biến đã cũ');
    expect(container.textContent).not.toContain('Hệ thống an toàn');
  });

  it('5. Khi Hub mất kết nối (unreachable), hiển thị cảnh báo không thể xác minh an toàn', async () => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: []
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: true, ageSeconds: 2 }],
      loading: false,
      error: true
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockOwnerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={{ isOwner: () => true }}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.textContent).toContain('Mất kết nối với Hub điều khiển');
    expect(container.textContent).not.toContain('Hệ thống an toàn');
  });

  it.each([
    [[], 'Chưa ghi nhận sự cố đang mở'],
    [[{ id: 'window-sensor', fresh: false, ageSeconds: 30 }], 'Chỉ một phần thiết bị có dữ liệu mới']
  ])('cho biết phạm vi dữ liệu hiện có khi danh sách sự cố trống (%j)', async (otherDevices, expectedTitle) => {
    vi.spyOn(incidentService, 'getIncidentsApi').mockResolvedValue({
      success: true,
      data: []
    });

    const liveVal = {
      devices: [{ id: 'env-sensor-01', fresh: true, brokerConnected: true, ageSeconds: 3 }, ...otherDevices],
      loading: false,
      error: false
    };

    await act(async () => {
      root.render(
        <MemoryRouter>
          <LanguageProvider>
            <AuthContext.Provider value={{ currentUser: mockOwnerUser }}>
              <LiveDeviceContext.Provider value={liveVal}>
                <MyDevicesContext.Provider value={{ isOwner: () => true }}>
                  <ActiveIncidentsBanner />
                </MyDevicesContext.Provider>
              </LiveDeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.querySelector('.incident-title').textContent).toBe(expectedTitle);
  });
});
