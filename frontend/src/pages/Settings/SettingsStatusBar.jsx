import { useSettings } from '../../context/SettingsContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export default function SettingsStatusBar({ visible }) {
  const { t } = useLanguage();
  const { saveStatus, retrySave, isPreview, reloadSettings, loadStatus } = useSettings();

  if (!visible) return null;

  return (
    <div className="settings-status-bar" role="status" aria-live="polite">
      {isPreview && (
        <div className="status-badge status-preview">
          ℹ️ {t('settings_preview_notice')}
        </div>
      )}

      {!isPreview && loadStatus === 'loading' && (
        <div className="status-badge status-loading">
          <span className="spinner-mini" aria-hidden="true"></span>
          {t('settings_status_loading')}
        </div>
      )}

      {!isPreview && loadStatus === 'error' && (
        <div className="status-badge status-error" role="alert">
          <span>⚠️ {t('settings_status_load_error')}</span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={reloadSettings}
          >
            {t('settings_btn_retry')}
          </button>
        </div>
      )}

      {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'saving' && (
        <div className="status-badge status-saving">
          <span className="spinner-mini" aria-hidden="true"></span>
          {t('settings_status_saving')}
        </div>
      )}

      {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'saved' && (
        <div className="status-badge status-saved">
          ✓ {t('settings_status_saved')}
        </div>
      )}

      {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'error' && (
        <div className="status-badge status-error" role="alert">
          <span>⚠️ {t('settings_status_error')}</span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={retrySave}
          >
            {t('settings_btn_retry')}
          </button>
        </div>
      )}
    </div>
  );
}
