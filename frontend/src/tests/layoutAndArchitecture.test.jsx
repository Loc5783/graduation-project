import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Layout from '../shared/components/Layout.jsx';
import RouteErrorBoundary from '../shared/components/RouteErrorBoundary.jsx';
import { useIsDesktop } from '../shared/hooks/useIsDesktop.js';
import { partitionDevicesByAccess, getDeviceMetadata } from '../utils/deviceGroups.js';
import { safeGetItem, safeSetItem } from '../utils/safeStorage.js';
import { AuthContext } from '../context/AuthContext.jsx';
import { MyDevicesContext } from '../context/MyDevicesContext.jsx';
import { DeviceContext } from '../context/DeviceContext.jsx';
import { NotificationContext } from '../context/NotificationContext.jsx';
import { LiveDeviceContext } from '../context/LiveDeviceContext.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import * as authService from '../services/authService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function ThrowingPage({ shouldThrow }) {
  if (shouldThrow) {
    throw new Error('Simulated route crash');
  }
  return <div data-testid="recovered">Recovered Content</div>;
}

function DesktopHookHarness({ onChange }) {
  const isDesktop = useIsDesktop(920);
  onChange(isDesktop);
  return <span data-testid="desktop-state">{isDesktop ? 'desktop' : 'mobile'}</span>;
}

describe('Frontend Architecture Boundaries & Layout Shell Tests', () => {
  let container;
  let root;

  beforeEach(() => {
    vi.spyOn(authService, 'isPreviewMode').mockReturnValue(false);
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
    vi.restoreAllMocks();
  });

  function renderLayout({ user, devices = [], resolvedUserId, error = null, initialPath = '/overview' }) {
    const authValue = {
      currentUser: user,
      isAuthenticated: Boolean(user),
      logout: vi.fn().mockResolvedValue({ success: true }),
      storageNotice: '',
      handleUnauthorized: vi.fn()
    };

    const myDevicesValue = {
      isProvided: true,
      devices,
      resolvedUserId: resolvedUserId ?? user?.id ?? null,
      loading: false,
      error,
      refreshDevices: vi.fn()
    };

    const deviceValue = {
      preferences: {},
      storageNotice: ''
    };

    const notificationValue = {
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      isRefreshing: false,
      error: null,
      actionError: null,
      refresh: vi.fn().mockResolvedValue({ success: true }),
      markAsRead: vi.fn(),
      markingIds: new Set(),
      clearActionError: vi.fn()
    };

    const liveValue = {
      devices: [],
      loading: false,
      error: false,
      receivedAt: null
    };

    return act(async () => {
      root.render(
        <MemoryRouter initialEntries={[initialPath]}>
          <LanguageProvider>
            <AuthContext.Provider value={authValue}>
              <MyDevicesContext.Provider value={myDevicesValue}>
                <DeviceContext.Provider value={deviceValue}>
                  <NotificationContext.Provider value={notificationValue}>
                    <LiveDeviceContext.Provider value={liveValue}>
                      <Routes>
                        <Route path="/" element={<Layout />}>
                          <Route path="overview" element={<div>Overview Page</div>} />
                          <Route path="settings" element={<div>Settings Page</div>} />
                          <Route path="activity" element={<div>Activity Page</div>} />
                        </Route>
                      </Routes>
                    </LiveDeviceContext.Provider>
                  </NotificationContext.Provider>
                </DeviceContext.Provider>
              </MyDevicesContext.Provider>
            </AuthContext.Provider>
          </LanguageProvider>
        </MemoryRouter>
      );
    });
  }

  it('contains mobile keyboard focus and restores background scrolling on close', async () => {
    await renderLayout({ user: { id: 'menu-user', name: 'Test' } });
    const originalOverflow = document.body.style.overflow;
    const toggle = container.querySelector('.mobile-menu-toggle');
    await act(async () => toggle.click());
    expect(document.body.style.overflow).toBe('hidden');
    expect(container.querySelector('.app-main-area').hasAttribute('inert')).toBe(true);
    const close = container.querySelector('.mobile-close-btn');
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}]);
    close.focus();
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true })));
    const links = container.querySelectorAll('#app-sidebar a[href], #app-sidebar button:not(:disabled)');
    expect(document.activeElement).toBe(links[links.length - 1]);
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(container.querySelector('.app-main-area').hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe(originalOverflow);
    expect(document.activeElement).toBe(toggle);
  });

  it('RouteErrorBoundary catches crashes and recovers on retry button or resetKey change', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = vi.fn();

    await act(async () => {
      root.render(
        <RouteErrorBoundary resetKey="route-1" onReset={onReset}>
          <ThrowingPage shouldThrow={true} />
        </RouteErrorBoundary>
      );
    });

    const alertBox = container.querySelector('[role="alert"]');
    expect(alertBox).not.toBeNull();
    expect(container.textContent).toContain('Thử lại');

    await act(async () => {
      root.render(
        <RouteErrorBoundary resetKey="route-2" onReset={onReset}>
          <ThrowingPage shouldThrow={false} />
        </RouteErrorBoundary>
      );
    });

    expect(container.querySelector('[data-testid="recovered"]')?.textContent).toBe('Recovered Content');
    consoleSpy.mockRestore();
  });

  it('Layout exposes /settings/privacy only when user owns at least one verified device', async () => {
    const ownerUser = { id: 'u-owner', name: 'Owner Name', email: 'owner@test.local', role: 'member' };

    await renderLayout({
      user: ownerUser,
      devices: [
        { id: 'smart-door-lock', access: 'owner', customName: 'Cửa chính' },
        { id: 'window-sensor', access: 'viewer' }
      ],
      resolvedUserId: 'u-owner'
    });

    const sidebarPrivacy = container.querySelector('aside#app-sidebar a[href="/settings/privacy"]');
    const dropdownPrivacy = container.querySelector('.user-account-dropdown a[href="/settings/privacy"]');
    expect(sidebarPrivacy).not.toBeNull();
    expect(dropdownPrivacy).not.toBeNull();
    expect(container.textContent).toContain('Cửa chính');
    expect(container.querySelector('.nav-section-owned')?.textContent).toContain('(1)');
    expect(container.querySelector('.nav-section-shared')?.textContent).toContain('(1)');

    // Viewer-only account must NOT see /settings/privacy in sidebar OR dropdown
    const viewerUser = { id: 'u-viewer', name: 'Viewer Name', email: 'viewer@test.local', role: 'viewer' };
    await renderLayout({
      user: viewerUser,
      devices: [{ id: 'smart-door-lock', access: 'viewer' }],
      resolvedUserId: 'u-viewer'
    });

    expect(container.querySelector('aside#app-sidebar a[href="/settings/privacy"]')).toBeNull();
    expect(container.querySelector('.user-account-dropdown a[href="/settings/privacy"]')).toBeNull();

    // Unresolved user check (stale resolvedUserId) must also hide /settings/privacy fail-closed
    await renderLayout({
      user: ownerUser,
      devices: [{ id: 'smart-door-lock', access: 'owner' }],
      resolvedUserId: 'different-user'
    });
    expect(container.querySelector('aside#app-sidebar a[href="/settings/privacy"]')).toBeNull();
  });

  it('Layout manages user menu & mobile sidebar Escape focus restoration', async () => {
    const user = { id: 'u1', name: 'Focus User', email: 'focus@test.local', role: 'member' };
    await renderLayout({ user, devices: [], resolvedUserId: 'u1' });

    const userMenuBtn = container.querySelector('.user-menu-btn');
    const dropdown = container.querySelector('.user-account-dropdown');
    expect(dropdown.hidden).toBe(true);

    await act(async () => {
      userMenuBtn.click();
    });
    expect(dropdown.hidden).toBe(false);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(dropdown.hidden).toBe(true);
    expect(document.activeElement).toBe(userMenuBtn);

    const toggleBtn = container.querySelector('.mobile-menu-toggle');
    await act(async () => {
      toggleBtn.click();
    });
    expect(container.querySelector('#app-sidebar')?.classList.contains('mobile-open')).toBe(true);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(container.querySelector('#app-sidebar')?.classList.contains('mobile-open')).toBe(false);
    expect(document.activeElement).toBe(toggleBtn);
  });

  it('useIsDesktop subscribes to matchMedia changes and cleans up on unmount', async () => {
    let listener = null;
    const removeListenerSpy = vi.fn();
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation(() => ({
      matches: true,
      addEventListener: (_event, cb) => { listener = cb; },
      removeEventListener: removeListenerSpy
    })));

    const seen = [];
    await act(async () => {
      root.render(<DesktopHookHarness onChange={(v) => seen.push(v)} />);
    });
    expect(container.querySelector('[data-testid="desktop-state"]')?.textContent).toBe('desktop');

    await act(async () => {
      listener({ matches: false });
    });
    expect(container.querySelector('[data-testid="desktop-state"]')?.textContent).toBe('mobile');

    act(() => {
      root.unmount();
    });
    expect(removeListenerSpy).toHaveBeenCalledTimes(1);
    root = null;
    vi.unstubAllGlobals();
  });

  it('deviceGroups & safeStorage handle malformed inputs and blocked storage gracefully', () => {
    expect(partitionDevicesByAccess(null)).toEqual({ ownedDevices: [], sharedDevices: [] });
    expect(getDeviceMetadata('smart-bin').owner).toBe('ESP32');

    const desc = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      }
    });

    try {
      expect(safeGetItem('local', 'k')).toBeNull();
      expect(safeSetItem('local', 'k', 'v')).toBe(false);
    } finally {
      if (desc) {
        Object.defineProperty(window, 'localStorage', desc);
      }
    }
  });
});
