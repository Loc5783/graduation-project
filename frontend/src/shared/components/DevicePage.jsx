import { Link } from 'react-router-dom';
import { useLanguage, getDeviceDisplayName } from '../../context/LanguageContext.jsx';
import { getDeviceIcon } from './AuthIcons.jsx';

/**
 * Khung trang chi tiết thiết bị (Giai đoạn 2 - Cấu trúc làm việc nhóm)
 * Cung cấp thông tin nhận diện cơ bản của thiết bị và vị trí chèn OwnerArea
 * để từng thành viên phát triển tính năng độc lập.
 */
export default function DevicePage({ config, ownerArea, hideHeader = false, hideDescription = false }) {
  const { t, lang } = useLanguage();

  if (!config) {
    return (
      <div className="device-page-error">
        <h2>{t('device_not_found_title')}</h2>
        <Link to="/overview" className="btn btn-primary btn-sm">
          {t('btn_back_overview')}
        </Link>
      </div>
    );
  }

  const displayName = getDeviceDisplayName(config.id, t, config.name);

  return (
    <div className="device-page-container">
      {/* Header thiết bị */}
      <header
        className="device-page-header"
        style={hideHeader ? { display: 'none' } : undefined}
      >
        <div className="device-header-main">
          <div className="device-title-wrap">
            <span className="device-title-icon" aria-hidden="true">
              {getDeviceIcon(config.id)}
            </span>
            <h1 className="device-title">{displayName}</h1>
          </div>
          <Link to="/overview" className="device-back-link">{t('btn_back_overview')}</Link>
        </div>

        {!hideDescription && (
          <p className="device-description">
            {lang === 'en'
              ? 'Review the device status and readings available to your account.'
              : 'Xem tình trạng thiết bị và những dữ liệu tài khoản của bạn được phép theo dõi.'}
          </p>
        )}

        {/* Thông tin kỹ thuật dạng khối thu gọn theo yêu cầu */}
        <details className="device-tech-details">
          <summary className="device-tech-summary">
            <span>{t('device_tech_details_summary')}</span>
          </summary>
          <div className="device-tech-content">
            <p>{lang === 'en' ? 'Device reference' : 'Mã thiết bị'} · <code>{config.id}</code></p>
            <p>{lang === 'en' ? 'Development contact' : 'Thành viên phát triển'} · {config.owner}</p>
            <span className="mqtt-title">{t('device_mqtt_notice')}</span>
            <div className="mqtt-topic-list">
              <code>{config.mqtt?.command || `home/${config.id}/command`}</code>
              <code>{config.mqtt?.status || `home/${config.id}/status`}</code>
              <code>{config.mqtt?.telemetry || `home/${config.id}/telemetry`}</code>
            </div>
          </div>
        </details>
      </header>

      {/* Khu vực phát triển riêng của thành viên phụ trách (giữ nguyên vẹn) */}
      <section
        className="device-owner-section"
        aria-label={t('device_owner_section_aria', { owner: config.owner })}
      >
        {ownerArea}
      </section>
    </div>
  );
}
