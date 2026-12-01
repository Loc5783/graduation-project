import { useId, useRef } from 'react';
import { useLanguage, getErrorMessage } from '../../context/LanguageContext.jsx';
import { useMyDevices } from '../../context/MyDevicesContext.jsx';
import { usePrivacySettings } from './usePrivacySettings.js';
import PrivacyDataActions from './PrivacyDataActions.jsx';
import './PrivacyReport.css';

export default function PrivacySettings({ onHookReady } = {}) {
  const { t } = useLanguage();
  const hook = usePrivacySettings();

  if (typeof onHookReady === 'function') {
    onHookReady(hook);
  }

  const {
    retentionDays,
    loadStatus,
    saveStatus,
    saveError,
    isPreview,
    changeRetentionDays,
    retrySave,
    reloadSettings
  } = hook;

  const isBlocked = loadStatus === 'loading' && !isPreview;

  const retentionGroupLabelId = useId();
  const radioRefs = useRef({});

  const RETENTION_OPTIONS = [
    { val: 7, labelKey: 'privacy_retention_7d' },
    { val: 30, labelKey: 'privacy_retention_30d' },
    { val: 90, labelKey: 'privacy_retention_90d' }
  ];

  // Hỗ trợ điều hướng bằng bàn phím (phím mũi tên Trái / Phải / Lên / Xuống)
  // Khi dùng phím mũi tên: chuyển cả lựa chọn và focus tới radio tương ứng
  const handleKeyDown = (e, currentVal) => {
    if (isBlocked) return;

    const currentIndex = RETENTION_OPTIONS.findIndex((opt) => opt.val === currentVal);
    if (currentIndex === -1) return;

    let targetIndex = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      targetIndex = (currentIndex + 1) % RETENTION_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      targetIndex = (currentIndex - 1 + RETENTION_OPTIONS.length) % RETENTION_OPTIONS.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetIndex = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      targetIndex = RETENTION_OPTIONS.length - 1;
    }

    if (targetIndex !== -1) {
      const nextVal = RETENTION_OPTIONS[targetIndex].val;
      if (nextVal !== currentVal) {
        changeRetentionDays(nextVal);
      }
      const targetEl = radioRefs.current[nextVal];
      if (targetEl && typeof targetEl.focus === 'function') {
        targetEl.focus();
      }
    }
  };

  const myDevices = useMyDevices();
  const devicesList = myDevices?.devices || [];
  const ownedDevices = devicesList.filter(d => d.access === 'owner');
  const isOnlyViewer = myDevices?.isProvided && devicesList.length > 0 && ownedDevices.length === 0;

  return (
    <div className="privacy-settings-page">
      <div className="settings-page-header">
        <h2 className="settings-page-title">{t('privacy_title')}</h2>
        <p className="settings-page-desc">{t('privacy_subtitle')}</p>
      </div>

      {isOnlyViewer && (
        <div className="alert alert-warning" role="note" style={{ marginBottom: '1.25rem' }}>
          ℹ️ <strong>{t('user_role_viewer')}:</strong>{' '}
          {t('user_role_viewer') === 'Viewer'
            ? 'You have Viewer access to shared devices. Under privacy policies, only the device Owner can change retention periods or delete data.'
            : 'Tài khoản của bạn chỉ có quyền Người xem đối với các thiết bị được chia sẻ. Theo chính sách quyền riêng tư, chỉ Chủ sở hữu mới có quyền thay đổi thời hạn lưu trữ hoặc xóa dữ liệu.'}
        </div>
      )}

      {/* Thanh trạng thái lưu và thông báo lỗi tải */}
      <div className="settings-status-bar" role="status" aria-live="polite" style={{ marginBottom: '1.25rem' }}>
        {isPreview && (
          <div className="status-badge status-preview">
            ℹ️ {t('privacy_preview_notice')}
          </div>
        )}

        {!isPreview && loadStatus === 'loading' && (
          <div className="status-badge status-loading">
            <span className="spinner-mini" aria-hidden="true"></span>
            {t('privacy_status_loading')}
          </div>
        )}

        {!isPreview && loadStatus === 'error' && (
          <div className="status-badge status-error" role="alert">
            <span>⚠️ {t('privacy_status_load_error')}</span>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={reloadSettings}
            >
              {t('privacy_btn_retry')}
            </button>
          </div>
        )}

        {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'saving' && (
          <div className="status-badge status-saving">
            <span className="spinner-mini" aria-hidden="true"></span>
            {t('privacy_status_saving')}
          </div>
        )}

        {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'saved' && (
          <div className="status-badge status-saved">
            ✓ {t('privacy_status_saved')}
          </div>
        )}

        {!isPreview && loadStatus !== 'loading' && loadStatus !== 'error' && saveStatus === 'error' && (
          <div className="status-badge status-error" role="alert">
            <span>
              ⚠️ {t('privacy_status_error')}
              {saveError && ` (${getErrorMessage(saveError, t)})`}
            </span>
            <button
              type="button"
              className="btn btn-outline btn-xs btn-retry-save"
              onClick={retrySave}
            >
              {t('privacy_btn_retry')}
            </button>
          </div>
        )}
      </div>

      <div className="settings-card privacy-main-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Thẻ 1: Thời gian lưu giữ */}
        <section className="settings-section-group" aria-labelledby={retentionGroupLabelId}>
          <div style={{ marginBottom: '0.75rem' }}>
            <h3 id={retentionGroupLabelId} className="settings-group-heading" style={{ marginBottom: '0.25rem' }}>
              {t('privacy_retention_card_title')}
            </h3>
            <p className="settings-group-desc" style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 }}>
              {t('privacy_retention_card_desc')}
            </p>
          </div>

          <div
            className="btn-toggle-row"
            role="radiogroup"
            aria-labelledby={retentionGroupLabelId}
            style={{ marginTop: '0.75rem' }}
          >
            {RETENTION_OPTIONS.map((opt) => {
              const isSelected = retentionDays === opt.val;
              return (
                <button
                  key={opt.val}
                  ref={(el) => {
                    if (el) {
                      radioRefs.current[opt.val] = el;
                    } else {
                      delete radioRefs.current[opt.val];
                    }
                  }}
                  type="button"
                  role="radio"
                  disabled={isBlocked}
                  aria-checked={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  className={`btn-choice ${isSelected ? 'active' : ''}`}
                  onClick={() => changeRetentionDays(opt.val)}
                  onKeyDown={(e) => handleKeyDown(e, opt.val)}
                >
                  {t(opt.labelKey)}
                </button>
              );
            })}
          </div>

          {/* Chú thích quan trọng: chỉ lưu lựa chọn, chưa bật chức năng tự dọn */}
          <div
            className="settings-disclaimer-note"
            role="note"
            style={{
              marginTop: '1rem',
              padding: '0.75rem 1rem',
              backgroundColor: 'var(--color-bg-subtle)',
              border: '1px solid var(--color-border)',
              borderRadius: '8px',
              fontSize: '0.85rem',
              color: 'var(--color-text-muted)'
            }}
          >
            ℹ️ {t('privacy_retention_disclaimer')}
          </div>
          {/* Mô tả chi tiết chính sách lưu trữ hệ thống */}
          <PrivacyDataActions kind="retention" />
        </section>

        {/* Báo cáo và xóa dữ liệu thật của tài khoản */}
        <PrivacyDataActions kind="export" />
        <PrivacyDataActions kind="delete" />
      </div>
    </div>
  );
}
