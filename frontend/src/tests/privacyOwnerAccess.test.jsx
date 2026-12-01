import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { MyDevicesContext } from '../context/MyDevicesContext.jsx';
import { DeviceContext } from '../context/DeviceContext.jsx';
import { NotificationContext } from '../context/NotificationContext.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import Layout from '../shared/components/Layout.jsx';
import PrivacyOwnerRoute from '../shared/components/PrivacyOwnerRoute.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('PrivacyOwnerAccess - Phân quyền truy cập trang Quyền riêng tư', () => {
  let container = null;
  let root = null;
  const mockOwnerUser = { id: 'user-owner', name: 'Chủ sở hữu', email: 'owner@example.com', role: 'member' };
  const mockViewerUser = { id: 'user-viewer', name: 'Người xem', email: 'viewer@example.com', role: 'viewer' };
  const dummyDeviceVal = { preferences: {}, getPreferences: () => ({}), updatePreference: vi.fn() };
  const dummyNotifVal = { unreadCount: 0, notifications: [], refreshNotifications: vi.fn() };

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

  it('1. Viewer thuần không thấy link "Quyền riêng tư" ở sidebar', async () => {
    const authVal = {
      currentUser: mockViewerUser,
      isAuthenticated: true,
      isCheckingSession: false
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'user-viewer',
      error: null,
      loading: false,
      devices: [{ id: 'env-sensor-01', access: 'viewer', name: 'Cảm biến' }]
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/overview']}>
          <LanguageProvider>
            <AuthContext.Provider value={authVal}>
              <DeviceContext.Provider value={dummyDeviceVal}>
                <NotificationContext.Provider value={dummyNotifVal}>
                  <MyDevicesContext.Provider value={myDevicesVal}>
                    <Layout />
                  </MyDevicesContext.Provider>
                </NotificationContext.Provider>
              </DeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    const sidebar = container.querySelector('.sidebar-nav');
    expect(sidebar).not.toBeNull();
    const privacyLinks = sidebar.querySelectorAll('a[href="/settings/privacy"]');
    expect(privacyLinks.length).toBe(0);
  });

  it('2. Viewer thuần không thấy link "Quyền riêng tư" trong avatar dropdown', async () => {
    const authVal = {
      currentUser: mockViewerUser,
      isAuthenticated: true,
      isCheckingSession: false
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'user-viewer',
      error: null,
      loading: false,
      devices: [{ id: 'env-sensor-01', access: 'viewer', name: 'Cảm biến' }]
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/overview']}>
          <LanguageProvider>
            <AuthContext.Provider value={authVal}>
              <DeviceContext.Provider value={dummyDeviceVal}>
                <NotificationContext.Provider value={dummyNotifVal}>
                  <MyDevicesContext.Provider value={myDevicesVal}>
                    <Layout />
                  </MyDevicesContext.Provider>
                </NotificationContext.Provider>
              </DeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    const dropdown = container.querySelector('.user-account-dropdown');
    expect(dropdown).not.toBeNull();
    const dropdownPrivacyLinks = dropdown.querySelectorAll('a[href="/settings/privacy"]');
    expect(dropdownPrivacyLinks.length).toBe(0);
  });

  it('3. Viewer nhập trực tiếp /settings/privacy bị chặn và điều hướng về /overview bằng PrivacyOwnerRoute thật', async () => {
    const authVal = {
      currentUser: mockViewerUser,
      isAuthenticated: true,
      isCheckingSession: false,
      sessionError: null
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'user-viewer',
      error: null,
      loading: false,
      devices: [{ id: 'env-sensor-01', access: 'viewer', name: 'Cảm biến' }],
      refreshDevices: vi.fn()
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/settings/privacy']}>
          <LanguageProvider>
            <AuthContext.Provider value={authVal}>
              <DeviceContext.Provider value={dummyDeviceVal}>
                <NotificationContext.Provider value={dummyNotifVal}>
                  <MyDevicesContext.Provider value={myDevicesVal}>
                    <Routes>
                      <Route path="overview" element={<div data-testid="overview-page">Trang Tổng quan</div>} />
                      <Route
                        path="settings/privacy"
                        element={
                          <PrivacyOwnerRoute>
                            <div data-testid="privacy-content">Nội dung quyền riêng tư nhạy cảm</div>
                          </PrivacyOwnerRoute>
                        }
                      />
                    </Routes>
                  </MyDevicesContext.Provider>
                </NotificationContext.Provider>
              </DeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    expect(container.querySelector('[data-testid="privacy-content"]')).toBeNull();
    expect(container.querySelector('[data-testid="overview-page"]')).not.toBeNull();
  });

  it('4. Owner có ít nhất một thiết bị được truy cập bình thường', async () => {
    const authVal = {
      currentUser: mockOwnerUser,
      isAuthenticated: true,
      isCheckingSession: false
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'user-owner',
      error: null,
      loading: false,
      devices: [
        { id: 'env-sensor-01', access: 'owner', name: 'Cảm biến của tôi' },
        { id: 'door-lock-01', access: 'viewer', name: 'Khóa cửa hàng xóm' }
      ]
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/overview']}>
          <LanguageProvider>
            <AuthContext.Provider value={authVal}>
              <DeviceContext.Provider value={dummyDeviceVal}>
                <NotificationContext.Provider value={dummyNotifVal}>
                  <MyDevicesContext.Provider value={myDevicesVal}>
                    <Layout />
                  </MyDevicesContext.Provider>
                </NotificationContext.Provider>
              </DeviceContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });

    const sidebar = container.querySelector('.sidebar-nav');
    const privacyLinks = sidebar.querySelectorAll('a[href="/settings/privacy"]');
    expect(privacyLinks.length).toBe(1);

    const dropdown = container.querySelector('.user-account-dropdown');
    const dropdownPrivacyLinks = dropdown.querySelectorAll('a[href="/settings/privacy"]');
    expect(dropdownPrivacyLinks.length).toBe(1);
  });

  it('5. Đang tải quyền không render chớp nội dung nhạy cảm trong PrivacyOwnerRoute thật', async () => {
    const authVal = {
      currentUser: mockOwnerUser,
      isAuthenticated: true,
      isCheckingSession: false
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'other-user', // Chưa khớp userId -> đang kiểm tra
      error: null,
      loading: true,
      devices: [],
      refreshDevices: vi.fn()
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/settings/privacy']}>
          <AuthContext.Provider value={authVal}>
            <MyDevicesContext.Provider value={myDevicesVal}>
              <Routes>
                <Route
                  path="settings/privacy"
                  element={
                    <PrivacyOwnerRoute>
                      <div data-testid="privacy-content">Dữ liệu riêng tư</div>
                    </PrivacyOwnerRoute>
                  }
                />
              </Routes>
            </MyDevicesContext.Provider>
          </AuthContext.Provider>
        </MemoryRouter>
      );
    });

    expect(container.querySelector('[data-testid="privacy-content"]')).toBeNull();
    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(container.textContent).toContain('Đang kiểm tra quyền thiết bị...');
  });

  it('6. Lỗi GET quyền hiển thị thông báo lỗi và nút Thử lại trong PrivacyOwnerRoute thật', async () => {
    const mockRetry = vi.fn();
    const authVal = {
      currentUser: mockOwnerUser,
      isAuthenticated: true,
      isCheckingSession: false
    };

    const myDevicesVal = {
      isProvided: true,
      resolvedUserId: 'user-owner',
      error: 'Lỗi mạng khi tải thiết bị',
      loading: false,
      devices: [],
      refreshDevices: mockRetry
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/settings/privacy']}>
          <AuthContext.Provider value={authVal}>
            <MyDevicesContext.Provider value={myDevicesVal}>
              <Routes>
                <Route
                  path="settings/privacy"
                  element={
                    <PrivacyOwnerRoute>
                      <div data-testid="privacy-content">Dữ liệu riêng tư</div>
                    </PrivacyOwnerRoute>
                  }
                />
              </Routes>
            </MyDevicesContext.Provider>
          </AuthContext.Provider>
        </MemoryRouter>
      );
    });

    expect(container.querySelector('[data-testid="privacy-content"]')).toBeNull();
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain('Không thể kiểm tra quyền thiết bị.');

    const retryBtn = container.querySelector('button');
    expect(retryBtn).not.toBeNull();
    await act(async () => {
      retryBtn.click();
    });
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });
});
