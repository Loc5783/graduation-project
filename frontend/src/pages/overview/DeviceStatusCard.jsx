import { Link } from 'react-router-dom';
import { getDeviceDisplayName } from '../../context/LanguageContext.jsx';
import { getDeviceIcon, SignalIcon } from '../../shared/components/AuthIcons.jsx';
import { getDeviceMetadata } from '../../utils/deviceGroups.js';

function getLiveStatusText(live, liveLoading, liveError, t, isEn) {
  if (liveLoading) return isEn ? 'Connecting…' : 'Đang kết nối…';
  if (liveError) return isEn ? 'Gateway unavailable' : 'Không đọc được gateway';
  if (live?.collectionEnabled === false) return isEn ? 'Collection paused' : 'Đã tắt thu thập';
  // Dữ liệu từ script giả lập: không phải phần cứng thật, không được trình bày như "Trực tuyến".
  if (live?.simulated && live.fresh) return isEn ? 'Simulated data' : 'Dữ liệu giả lập';
  if (live?.fresh) return isEn ? 'Online' : 'Trực tuyến';
  if (live?.data) return isEn ? 'Disconnected · Last reading' : 'Mất kết nối · Dữ liệu cũ';
  return t('overview_status_no_data');
}

export default function DeviceStatusCard({
  device,
  live,
  shared,
  hasMyDevicesProvider,
  liveLoading,
  liveError,
  t,
  isEn
}) {
  const config = getDeviceMetadata(device.id);
  const status = getLiveStatusText(live, liveLoading, liveError, t, isEn);
  const tone = liveLoading || liveError || live?.collectionEnabled === false ? ''
    : live?.fresh ? (live.simulated ? 'is-simulated' : 'is-online')
      : 'is-offline';

  return (
    <div className="overview-card module-card">
      <div className="module-card-header">
        <span className="module-icon-wrap" aria-hidden="true">{getDeviceIcon(device.id)}</span>
        <div className="module-badges-wrap">
          <span className="module-id-badge"><code>{device.code || device.id}</code></span>
          <span className={`device-role-pill ${shared ? 'pill-viewer' : 'pill-owner'}`}>
            {shared ? (isEn ? 'Viewer' : 'Chỉ xem') : (isEn ? 'Owner' : 'Chủ sở hữu')}
          </span>
        </div>
      </div>

      <h3 className="module-name">{device.customName || getDeviceDisplayName(device.id, t, config.name)}</h3>
      <p className="module-owner-info">
        {shared
          ? (isEn ? 'Shared with you (read only)' : 'Được chia sẻ cho bạn (chỉ xem)')
          : hasMyDevicesProvider
            ? (isEn ? 'Your device' : 'Thiết bị của bạn')
            : <>{t('overview_owner_prefix')} <strong>{config.owner}</strong></>}
      </p>

      <div className={`card-status-badge ${tone}`}>
        <span className="status-indicator-icon" aria-hidden="true"><SignalIcon /></span>
        <span>{status}</span>
      </div>

      <div className="module-card-footer">
        <Link to={`/devices/${device.id}`} className="btn btn-outline btn-sm">{t('overview_btn_details')}</Link>
      </div>
    </div>
  );
}
