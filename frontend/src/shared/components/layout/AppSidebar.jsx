import { NavLink } from 'react-router-dom';
import { BrandHeader, BellIcon, CloseIcon, LockIcon } from '../AuthIcons.jsx';
import { ClockIcon, HomeIcon, SlidersIcon } from '../StatusIcons.jsx';
import DeviceNavigation from './DeviceNavigation.jsx';

export default function AppSidebar({
  isMobileMenuOpen,
  onCloseMobileMenu,
  closeBtnRef,
  canManagePrivacy,
  myDevices,
  pathname,
  t,
  lang
}) {
  return (
    <>
      {isMobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobileMenu}
          aria-hidden="true"
        />
      )}

      <aside
        id="app-sidebar"
        className={`app-sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}
        aria-label={t('nav_main_aria')}
      >
        <div className="sidebar-brand">
          <BrandHeader subtitle={t('brand_subtitle')} />
          <button
            ref={closeBtnRef}
            type="button"
            className="mobile-close-btn"
            onClick={onCloseMobileMenu}
            aria-label={t('nav_close_aria')}
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-title">{lang === 'en' ? 'Daily life' : 'Sinh hoạt hằng ngày'}</div>
          <NavLink
            to="/overview"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            end
          >
            <span className="nav-icon" aria-hidden="true">
              <HomeIcon />
            </span>
            <span className="nav-title">{t('nav_overview')}</span>
          </NavLink>

          <NavLink
            to="/notifications"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon" aria-hidden="true">
              <BellIcon />
            </span>
            <span className="nav-title">{t('nav_notifications_inbox')}</span>
          </NavLink>

          <DeviceNavigation myDevices={myDevices} t={t} lang={lang} />

          <div className="nav-section-title">{lang === 'en' ? 'Account & preferences' : 'Tài khoản và tùy chọn'}</div>
          <NavLink to="/activity" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <span className="nav-icon" aria-hidden="true"><ClockIcon /></span>
            <span className="nav-title">{lang === 'en' ? 'Activity & sessions' : 'Nhật ký & phiên hoạt động'}</span>
          </NavLink>

          {canManagePrivacy && (
            <NavLink to="/settings/privacy" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon" aria-hidden="true"><LockIcon /></span>
              <span className="nav-title">{t('settings_cat_privacy')}</span>
            </NavLink>
          )}

          <NavLink
            to="/settings"
            end={pathname === '/settings/privacy'}
            className={({ isActive }) => `nav-link ${isActive && pathname !== '/settings/privacy' ? 'active' : ''}`}
          >
            <span className="nav-icon" aria-hidden="true">
              <SlidersIcon />
            </span>
            <span className="nav-title">{t('nav_settings')}</span>
          </NavLink>

        </nav>
      </aside>
    </>
  );
}
