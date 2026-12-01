import { Link } from 'react-router-dom';
import { LogoutIcon, UserIcon } from '../AuthIcons.jsx';

function getRoleLabel(role, t) {
  switch (role) {
    case 'admin':
      return t('user_role_admin');
    case 'member':
      return t('user_role_member');
    default:
      return t('user_role_viewer');
  }
}

export default function UserMenu({
  currentUser,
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
  if (!currentUser) return null;

  return (
    <div className="topbar-user-area" ref={userMenuContainerRef}>
      <button
        ref={userMenuBtnRef}
        type="button"
        className="user-menu-btn"
        onClick={onToggleUserMenu}
        aria-expanded={isUserMenuOpen}
        aria-haspopup="true"
        aria-label={t('user_menu_aria')}
      >
        <span className="user-icon" aria-hidden="true">
          <UserIcon />
        </span>
        <span className="user-name">{currentUser.name}</span>
        <span className="user-role-badge">
          {getRoleLabel(currentUser.role, t)}
        </span>
        <span className="user-menu-chevron" aria-hidden="true">
          {isUserMenuOpen ? '▴' : '▾'}
        </span>
      </button>

      <div
        className="user-account-dropdown"
        hidden={!isUserMenuOpen}
      >
        <div className="dropdown-user-info">
          <div className="dropdown-user-name">{currentUser.name}</div>
          <div className="dropdown-user-email">{currentUser.email}</div>
        </div>
        <div className="dropdown-divider" />
        <Link
          to="/activity"
          className="dropdown-item"
          onClick={onCloseUserMenu}
        >
          <span aria-hidden="true">◷</span>
          <span>{lang === 'en' ? 'Activity & sessions' : 'Nhật ký & phiên hoạt động'}</span>
        </Link>
        {canManagePrivacy && (
          <Link
            to="/settings/privacy"
            className="dropdown-item"
            onClick={onCloseUserMenu}
          >
            <span aria-hidden="true">🔒</span>
            <span>{t('settings_cat_privacy')}</span>
          </Link>
        )}
        <Link
          to="/settings"
          className="dropdown-item settings-link-item"
          onClick={onCloseUserMenu}
        >
          <span aria-hidden="true">⚙️</span>
          <span>{t('nav_settings')}</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            onCloseUserMenu();
            onLogout();
          }}
          disabled={isLoggingOut}
          className="btn btn-outline btn-sm logout-btn dropdown-item"
        >
          <span className="logout-icon" aria-hidden="true">
            <LogoutIcon />
          </span>
          <span>{isLoggingOut ? t('btn_logging_out') : t('btn_logout')}</span>
        </button>
      </div>
    </div>
  );
}
