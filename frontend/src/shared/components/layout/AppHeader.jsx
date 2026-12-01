import HubStatusIndicator from '../HubStatusIndicator.jsx';
import LanguageToggle from '../LanguageToggle.jsx';
import NotificationBell from '../NotificationBell.jsx';
import UserMenu from './UserMenu.jsx';

export default function AppHeader({
  pageTitle,
  isMobileMenuOpen,
  onToggleMobileMenu,
  menuToggleRef,
  currentUser,
  preview,
  isUserMenuOpen,
  onToggleUserMenu,
  onCloseUserMenu,
  userMenuBtnRef,
  userMenuContainerRef,
  canManagePrivacy,
  isLoggingOut,
  onLogout,
  t,
  lang
}) {
  return (
    <header className="app-topbar">
      <div className="topbar-left">
        <button
          ref={menuToggleRef}
          type="button"
          className="mobile-menu-toggle"
          onClick={onToggleMobileMenu}
          aria-expanded={isMobileMenuOpen}
          aria-controls="app-sidebar"
          aria-label={t('nav_open_aria')}
        >
          <span className="hamburger-bar"></span>
          <span className="hamburger-bar"></span>
          <span className="hamburger-bar"></span>
        </button>
        <span className="topbar-system-name">{pageTitle}</span>
      </div>

      <div className="topbar-right">
        <HubStatusIndicator className="topbar-hub-status" />
        <LanguageToggle />
        {currentUser && <NotificationBell />}

        {preview && !currentUser && (
          <span className="preview-mode-badge" title="Chế độ xem trước giao diện nội bộ">
            {t('preview_mode')}
          </span>
        )}

        <UserMenu
          currentUser={currentUser}
          isUserMenuOpen={isUserMenuOpen}
          onToggleUserMenu={onToggleUserMenu}
          onCloseUserMenu={onCloseUserMenu}
          userMenuBtnRef={userMenuBtnRef}
          userMenuContainerRef={userMenuContainerRef}
          canManagePrivacy={canManagePrivacy}
          isLoggingOut={isLoggingOut}
          onLogout={onLogout}
          t={t}
          lang={lang}
        />
      </div>
    </header>
  );
}
