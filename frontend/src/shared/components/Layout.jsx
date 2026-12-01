import { Outlet } from 'react-router-dom';
import { useMyDevices } from '../../context/MyDevicesContext.jsx';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { useDeviceContext } from '../../context/DeviceContext.jsx';
import { useLanguage, getErrorMessage } from '../../context/LanguageContext.jsx';
import { deviceRegistry } from '../../modules/registry.js';
import { isPreviewMode } from '../../services/authService.js';
import { partitionDevicesByAccess } from '../../utils/deviceGroups.js';
import RouteErrorBoundary from './RouteErrorBoundary.jsx';
import AppSidebar from './layout/AppSidebar.jsx';
import AppHeader from './layout/AppHeader.jsx';
import { getPageTitle } from './layout/getPageTitle.js';
import { useLayoutShell } from './layout/useLayoutShell.js';

export default function Layout() {
  const myDevices = useMyDevices();
  const { currentUser, logout, storageNotice: authStorageNotice } = useAuthContext();
  const { storageNotice: deviceStorageNotice } = useDeviceContext();
  const { t, lang } = useLanguage();
  const preview = isPreviewMode();

  const {
    location,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    logoutNotice,
    isLoggingOut,
    isUserMenuOpen,
    setIsUserMenuOpen,
    menuToggleRef,
    closeBtnRef,
    userMenuBtnRef,
    userMenuContainerRef,
    handleLogout
  } = useLayoutShell({ logout });

  const visibleDevices = myDevices?.isProvided
    ? myDevices.devices
    : [{ id: 'smart-bin', access: 'owner' }, ...deviceRegistry.map((dev) => ({ id: dev.id, access: 'owner' }))];
  const { ownedDevices } = partitionDevicesByAccess(visibleDevices);
  const canManagePrivacy = preview || (myDevices.resolvedUserId === currentUser?.id && !myDevices.error && ownedDevices.length > 0);
  const pageTitle = getPageTitle(location.pathname, t, lang);

  return (
    <div className="app-layout">
      <a className="skip-content" href="#app-content">{lang === 'en' ? 'Skip to content' : 'Chuyển đến nội dung'}</a>
      <AppSidebar
        isMobileMenuOpen={isMobileMenuOpen}
        onCloseMobileMenu={() => setIsMobileMenuOpen(false)}
        closeBtnRef={closeBtnRef}
        canManagePrivacy={canManagePrivacy}
        myDevices={myDevices}
        pathname={location.pathname}
        t={t}
        lang={lang}
      />

      <div className="app-main-area">
        <AppHeader
          pageTitle={pageTitle}
          isMobileMenuOpen={isMobileMenuOpen}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          menuToggleRef={menuToggleRef}
          currentUser={currentUser}
          preview={preview}
          isUserMenuOpen={isUserMenuOpen}
          onToggleUserMenu={() => setIsUserMenuOpen((prev) => !prev)}
          onCloseUserMenu={() => setIsUserMenuOpen(false)}
          userMenuBtnRef={userMenuBtnRef}
          userMenuContainerRef={userMenuContainerRef}
          canManagePrivacy={canManagePrivacy}
          isLoggingOut={isLoggingOut}
          onLogout={handleLogout}
          t={t}
          lang={lang}
        />

        <main className="app-content" id="app-content" tabIndex={-1}>
          {logoutNotice && (
            <div className="alert alert-danger logout-error-notice" role="alert">
              ⚠️ <strong>{t('err_logout_title')}</strong> {getErrorMessage(logoutNotice, t)}
            </div>
          )}

          {authStorageNotice && (
            <div className="alert alert-warning auth-storage-notice" role="alert">
              ⚠️ <strong>{t('notice_storage_title')}</strong> {getErrorMessage(authStorageNotice, t)}
            </div>
          )}

          {deviceStorageNotice && (
            <div className="alert alert-warning device-storage-notice" role="alert">
              ⚠️ <strong>{t('notice_device_config_title')}</strong> {getErrorMessage(deviceStorageNotice, t)}
            </div>
          )}

          <RouteErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
