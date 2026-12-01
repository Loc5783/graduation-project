import { useState, useEffect } from 'react';
import { getHouseMode, updateHouseMode, explainAlertReason } from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { HomeIcon, AwayIcon, MoonIcon, InfoIcon, AlertTriangleIcon, CheckIcon, LockIcon, CloseIcon, AlertCircleIcon } from './StatusIcons.jsx';
import './HouseModeSelector.css';

const MODES = [
  { id: 'HOME', Icon: HomeIcon, label: 'Ở nhà', enLabel: 'Home' },
  { id: 'AWAY', Icon: AwayIcon, label: 'Đi vắng', enLabel: 'Away' },
  { id: 'SLEEP', Icon: MoonIcon, label: 'Đang ngủ', enLabel: 'Sleep' }
];

export default function HouseModeSelector() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [modeData, setModeData] = useState(null);
  const currentMode = modeData?.currentMode;
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [explanationData, setExplanationData] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadMode() {
      try {
        setLoading(true);
        const res = await getHouseMode();
        if (isMounted && res.success && MODES.some(mode => mode.id === res.data?.currentMode)) {
          setModeData(res.data);
        }
      } catch {
        if (isMounted) setModeData(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadMode();
    return () => { isMounted = false; };
  }, [loadAttempt]);

  useEffect(() => {
    if (!showExplanation) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowExplanation(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showExplanation]);

  const handleSelectMode = async (modeId) => {
    if (modeId === currentMode || updating || modeData?.canChange !== true) return;
    setError(null);
    setUpdating(true);

    try {
      const res = await updateHouseMode(modeId);
      if (res.success && MODES.some(mode => mode.id === res.data?.currentMode)) {
        setModeData(res.data);
      } else {
        setError(res.message || (isEn ? 'Failed to save house mode.' : 'Không thể lưu chế độ nhà.'));
      }
    } catch (err) {
      setError(err.message || (isEn ? 'Network error saving house mode.' : 'Lỗi mạng khi lưu chế độ nhà.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenExplanation = async () => {
    try {
      const res = await explainAlertReason('general');
      if (res.success && res.data) {
        setExplanationData(res.data);
      }
    } catch {
      setExplanationData({
        explanation: isEn
          ? 'Alert priorities adjust based on living context (Home, Away, Sleep).'
          : 'Quy tắc cảnh báo thay đổi theo chế độ Ở nhà / Đi vắng / Đang ngủ.',
        ruleApplied: 'QUY_TAC_CHUNG'
      });
    }
    setShowExplanation(true);
  };

  if (loading) {
    return (
      <div className="house-mode-skeleton" aria-live="polite">
        {isEn ? 'Loading house mode…' : 'Đang tải chế độ nhà…'}
      </div>
    );
  }

  if (!modeData) {
    return (
      <div className="house-mode-selector-card">
        <p role="status">{isEn ? 'Current house mode unavailable.' : 'Chưa xác nhận được chế độ sinh hoạt hiện tại.'}</p>
        <button className="btn btn-outline btn-sm" type="button" onClick={() => setLoadAttempt(value => value + 1)}>
          {isEn ? 'Reload house mode' : 'Tải lại chế độ'}
        </button>
      </div>
    );
  }
  const canChange = modeData.canChange === true;

  return (
    <div className="house-mode-selector-card" data-testid="house-mode-selector">
      <div className="mode-selector-header">
        <div className="mode-label-group">
          <h2 className="mode-section-title">{isEn ? 'House mode' : 'Chế độ sinh hoạt'}</h2>
          <span className="mode-impact-desc">
            {isEn ? modeData?.enDescription || modeData?.impact : modeData?.description || modeData?.impact}
          </span>
        </div>
        <button
          type="button"
          className="btn-why-alert"
          onClick={handleOpenExplanation}
          title={isEn ? 'How do alert rules work?' : 'Quy tắc cảnh báo hoạt động thế nào?'}
          aria-haspopup="dialog"
        >
          <InfoIcon className="inline-icon" /> {isEn ? 'Rules explainer' : 'Quy tắc cảnh báo'}
        </button>
      </div>

      {updating && <p role="status">{isEn ? 'Saving house mode…' : 'Đang lưu chế độ…'}</p>}
      {error && (
        <div className="mode-error-banner" role="alert">
          <AlertTriangleIcon className="inline-icon" /> {error}
        </div>
      )}

      <div className="mode-buttons-row" role="radiogroup" aria-label={isEn ? 'Select house mode' : 'Chọn chế độ sinh hoạt'}>
        {MODES.map((mode) => {
          const isActive = currentMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              className={`mode-btn ${isActive ? 'mode-btn-active' : ''}`}
              onClick={() => handleSelectMode(mode.id)}
              disabled={updating || !canChange}
              title={!canChange ? (isEn ? 'Viewers cannot change mode' : 'Người chỉ xem không được đổi chế độ') : ''}
            >
              <mode.Icon className="mode-btn-icon" />
              <span className="mode-btn-text">{isEn ? mode.enLabel : mode.label}</span>
              {isActive && <CheckIcon className="active-dot" />}
            </button>
          );
        })}
      </div>

      {!canChange && (
        <p className="viewer-mode-notice">
          <LockIcon className="inline-icon" /> {isEn ? 'You have read-only access; only the device owner can switch house modes.' : 'Bạn chỉ có quyền xem; chỉ chủ sở hữu mới có thể thay đổi chế độ nhà.'}
        </p>
      )}

      {/* Modal giải thích quy tắc cảnh báo */}
      {showExplanation && (
        <div
          className="house-mode-modal-backdrop"
          onClick={() => setShowExplanation(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="house-mode-modal-title"
        >
          <div className="house-mode-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4 id="house-mode-modal-title">{isEn ? 'How Alert Rules Work' : 'Quy tắc cảnh báo theo hoàn cảnh sống'}</h4>
              <button
                type="button"
                className="close-btn"
                onClick={() => setShowExplanation(false)}
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="modal-body">
              {explanationData && explanationData.explanation && (
                <div className="current-explanation-highlight">
                  <p>{explanationData.explanation}</p>
                </div>
              )}
              <div className="rule-explain-item">
                <strong><HomeIcon className="inline-icon" /> {isEn ? 'Home Mode:' : 'Chế độ Ở nhà:'}</strong>
                <p>{isEn ? 'Normal activity is only logged, not flagged as urgent.' : 'Hoạt động bình thường chỉ ghi nhật ký, không báo khẩn.'}</p>
              </div>
              <div className="rule-explain-item">
                <strong><AwayIcon className="inline-icon" /> {isEn ? 'Away Mode:' : 'Chế độ Đi vắng:'}</strong>
                <p>{isEn ? 'Any door, window, or motion event alerts you instantly.' : 'Mọi chuyển động, cửa/cửa sổ mở đều báo ngay lập tức.'}</p>
              </div>
              <div className="rule-explain-item">
                <strong><MoonIcon className="inline-icon" /> {isEn ? 'Sleep Mode:' : 'Chế độ Đang ngủ:'}</strong>
                <p>{isEn ? 'Routine alerts are muted at night; emergencies still alert.' : 'Thông báo thường tắt tiếng ban đêm; khẩn cấp vẫn báo.'}</p>
              </div>
              <div className="rule-highlight-safety">
                <strong><AlertCircleIcon className="inline-icon" /> {isEn ? 'Always-On Safety:' : 'An toàn luôn bật:'}</strong>
                <p>{isEn ? 'Gas, electrical, and tamper alerts are never silenced, in any mode.' : 'Cảnh báo Gas, chập điện, cạy cửa không bao giờ bị tắt, dù ở chế độ nào.'}</p>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowExplanation(false)}
              >
                {isEn ? 'Understood' : 'Đã hiểu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
