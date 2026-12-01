import { useState, useEffect } from 'react';
import { getDevicePrivacySummary } from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './DevicePrivacyCard.css';

export default function DevicePrivacyCard({ deviceId, onOpenShareManager }) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadSummary() {
      try {
        setLoading(true);
        const res = await getDevicePrivacySummary(deviceId);
        if (isMounted && res.success && res.data) {
          setSummary(res.data);
        } else if (isMounted) {
          setError(res.message || (isEn ? 'Failed to load privacy summary.' : 'Không thể tải tóm tắt quyền riêng tư.'));
        }
      } catch (err) {
        if (isMounted) setError(err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    if (deviceId) {
      loadSummary();
    }
    return () => { isMounted = false; };
  }, [deviceId, isEn]);

  if (loading) {
    return (
      <div className="privacy-card-loading" aria-live="polite">
        {isEn ? 'Loading privacy summary…' : 'Đang tải thông tin quyền riêng tư…'}
      </div>
    );
  }

  if (error || !summary) {
    return null;
  }

  const { access, collectedData = [], notCollected = [], viewers = [], retentionPolicy } = summary;
  const isOwner = access === 'owner';

  return (
    <div className="device-privacy-card" data-testid="device-privacy-card">
      <div className="privacy-card-header">
        <div className="header-left">
          <span className="privacy-shield-icon" aria-hidden="true">🛡️</span>
          <div>
            <h4 className="privacy-title">{isEn ? 'Transparent Privacy Card' : 'Bảng Quyền Riêng Tư Minh Bạch'}</h4>
            <span className="privacy-role-badge">
              {isOwner ? (isEn ? 'Owner' : 'Chủ sở hữu') : (isEn ? 'Shared Viewer (Read-only)' : 'Được chia sẻ (Chỉ xem)')}
            </span>
          </div>
        </div>
        {isOwner && onOpenShareManager && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onOpenShareManager}>
            👥 {isEn ? 'Manage Sharing' : 'Quản lý chia sẻ'}
          </button>
        )}
      </div>

      <div className="privacy-grid">
        {/* Cột 1: Thu thập gì */}
        <div className="privacy-column">
          <h5 className="column-title">📡 {isEn ? 'What is collected?' : 'Thu thập những gì?'}</h5>
          <ul className="privacy-data-list">
            {collectedData.map((item) => (
              <li key={item.key} className="data-item">
                <div className="data-item-header">
                  <strong>{item.label}</strong>
                  <span className="hw-tag">{item.hardwareType}</span>
                </div>
                <p className="item-desc">{item.description}</p>
              </li>
            ))}
          </ul>
          <div className="not-collected-box">
            <h6>🚫 {isEn ? 'Never collected:' : 'Tuyệt đối KHÔNG thu thập:'}</h6>
            <ul>
              {notCollected.map((nc, idx) => (
                <li key={idx}>{nc}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Cột 2: Ai có quyền xem */}
        <div className="privacy-column">
          <h5 className="column-title">👥 {isEn ? 'Who can view?' : 'Ai có thể xem?'}</h5>
          {viewers.length > 0 ? (
            <ul className="viewer-list">
              {viewers.map((v, idx) => (
                <li key={idx} className="viewer-item">
                  <div className="viewer-info">
                    <span className="viewer-name">{v.name || (isEn ? 'You (Current User)' : 'Bạn (Tài khoản hiện tại)')}</span>
                    {/* Chỉ hiển thị email nếu người xem là owner hoặc chính tài khoản đó */}
                    {v.email && (isOwner || v.isSelf) && (
                      <span className="viewer-email">{v.email}</span>
                    )}
                  </div>
                  <span className="viewer-scope">{v.scope}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-viewers-text">
              {isEn ? 'No external users shared. Only you have access.' : 'Chưa chia sẻ cho ai. Chỉ mình bạn có quyền xem thiết bị này.'}
            </p>
          )}
        </div>

        {/* Cột 3: Giữ bao lâu */}
        <div className="privacy-column">
          <h5 className="column-title">⏳ {isEn ? 'Retention Policy' : 'Lưu giữ bao lâu?'}</h5>
          <div className="retention-policies">
            <div className="retention-box">
              <span className="retention-badge">30 {isEn ? 'Days' : 'Ngày'}</span>
              <strong>{isEn ? 'Telemetry History' : 'Nhật ký quan sát cảm biến'}</strong>
              <p>{isEn ? retentionPolicy?.telemetryHistory?.enDescription : retentionPolicy?.telemetryHistory?.description}</p>
            </div>
            <div className="retention-box">
              <span className="retention-badge">{retentionPolicy?.notifications?.days || 30} {isEn ? 'Days' : 'Ngày'}</span>
              <strong>{isEn ? 'Inbox Notifications' : 'Thông báo hộp thư'}</strong>
              <p>{isEn ? retentionPolicy?.notifications?.enDescription : retentionPolicy?.notifications?.description}</p>
            </div>
            <div className="retention-box">
              <span className="retention-badge">15s</span>
              <strong>{isEn ? 'Gateway RAM Cache' : 'Bộ nhớ đệm Gateway tức thời'}</strong>
              <p>{isEn ? retentionPolicy?.gatewayCache?.enDescription : retentionPolicy?.gatewayCache?.description}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
