import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { getVisibleSettingsSections } from './settingsSections.js';
import SettingsStatusBar from './SettingsStatusBar.jsx';

export default function SettingsLayout() {
  const { t } = useLanguage();
  const { currentUser } = useAuthContext();
  const location = useLocation();
  const navigate = useNavigate();

  const visibleSections = getVisibleSettingsSections(currentUser);
  const isIndex = location.pathname === '/settings' || location.pathname === '/settings/';
  const activeSection = isIndex
    ? 'appearance'
    : visibleSections.find((section) => location.pathname === `/settings/${section.id}`)?.id || 'appearance';
  const isAppearanceActive = activeSection === 'appearance';

  if (location.pathname === '/settings/privacy') {
    return (
      <div className="settings-container">
        <section className="settings-content-pane">
          <Outlet />
        </section>
      </div>
    );
  }

  return (
    <div className="settings-container">
      <nav className="settings-desktop-nav" aria-label={t('settings_categories')}>
        {visibleSections.map(section => (
          <NavLink key={section.id} to={`/settings/${section.id}`}
            className={activeSection === section.id ? 'selected' : ''}>
            {t(section.titleKey)}
          </NavLink>
        ))}
      </nav>
      <div className="settings-section-picker">
        <label htmlFor="settings-section-select" className="settings-section-picker-label">
          {t('settings_categories')}
        </label>
        <select
          id="settings-section-select"
          className="settings-select settings-section-select"
          value={activeSection}
          onChange={(event) => navigate(`/settings/${event.target.value}`)}
        >
          {visibleSections.map((section) => (
            <option key={section.id} value={section.id}>
              {t(section.titleKey)}
            </option>
          ))}
        </select>
      </div>

      <SettingsStatusBar visible={isAppearanceActive} />

      <section className="settings-content-pane">
        <Outlet />
      </section>
    </div>
  );
}
