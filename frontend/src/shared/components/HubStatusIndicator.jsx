import { useLanguage } from '../../context/LanguageContext.jsx';
import { useLiveDevices } from '../../context/LiveDeviceContext.jsx';
import { deriveHubStatus } from '../../utils/hubStatusHelper.js';

/**
 * Chỉ báo trạng thái kết nối Hub Trung tâm
 * Trạng thái hỗ trợ: 'online' | 'connecting' | 'stale' | 'unreachable' | 'not_connected'
 * Tự động đọc dữ liệu từ LiveDeviceContext nếu không truyền prop status.
 */
export default function HubStatusIndicator({ status: statusProp, className = '', lastSeen: lastSeenProp }) {
  const { t, lang } = useLanguage();
  const isEn = lang === 'en';

  let liveContext = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    liveContext = useLiveDevices();
  } catch {
    // Fallback nếu component render ngoài LiveDeviceProvider
  }

  let status = statusProp;
  let lastSeen = lastSeenProp;
  let derived = null;
  let lastApiUpdate = null;

  if (liveContext) {
    const { devices = [], loading = false, error = false, receivedAt } = liveContext;
    derived = deriveHubStatus(devices, loading, error);
    if (!status) {
      status = derived.status;
    }
    if (receivedAt) {
      lastApiUpdate = new Date(receivedAt).toLocaleTimeString(isEn ? 'en-US' : 'vi-VN');
      if (!lastSeen) {
        lastSeen = lastApiUpdate;
      }
    }
  } else if (!status) {
    status = 'not_connected';
  }

  const labels = {
    online: t('hub_status_online') || (isEn ? 'Online' : 'Đang kết nối'),
    connecting: t('hub_status_connecting') || (isEn ? 'Connecting…' : 'Đang kết nối…'),
    stale: isEn ? 'Stale Data' : 'Dữ liệu cũ',
    unreachable: isEn ? 'Unreachable' : 'Mất kết nối',
    offline: t('hub_status_offline') || (isEn ? 'Offline' : 'Mất kết nối'),
    not_connected: t('hub_status_not_connected') || (isEn ? 'Not Connected' : 'Chưa kết nối')
  };

  const labelText = labels[status] || labels.not_connected;

  // Xây dựng tooltip phân biệt rõ lần API cập nhật và tuổi telemetry của thiết bị
  let tooltipParts = [];
  if (lastSeenProp) {
    tooltipParts.push(`${isEn ? 'Last update' : 'Cập nhật cuối'}: ${lastSeenProp}`);
  } else if (lastApiUpdate) {
    tooltipParts.push(`${isEn ? 'Last API sync' : 'Lần API cập nhật cuối'}: ${lastApiUpdate}`);
  }
  if (derived?.minAgeSeconds !== null && derived?.minAgeSeconds !== undefined) {
    tooltipParts.push(`${isEn ? 'Last reading age' : 'Nhận số đo cách đây'}: ~${Math.round(derived.minAgeSeconds)}s`);
  }
  if (derived && derived.totalCount > 1 && derived.staleCount > 0) {
    tooltipParts.push(`(${derived.freshCount}/${derived.totalCount} ${isEn ? 'fresh' : 'tươi'}, ${derived.staleCount} ${isEn ? 'stale' : 'cũ'})`);
  }

  const tooltipText = tooltipParts.length > 0
    ? `${labelText} (${tooltipParts.join(' · ')})`
    : labelText;

  // Lớp CSS chuẩn hóa
  const statusClass = (status === 'online') ? 'status-online'
    : (status === 'connecting') ? 'status-connecting'
    : (status === 'stale') ? 'status-stale'
    : (status === 'unreachable' || status === 'offline') ? 'status-offline'
    : 'status-not_connected';

  return (
    <div
      className={`hub-status-indicator ${statusClass} ${className}`.trim()}
      role="status"
      title={tooltipText}
      aria-label={`${t('hub_status_aria') || (isEn ? 'Hub Status' : 'Trạng thái Hub')}: ${labelText}`}
    >
      <span className="hub-status-dot-wrapper" aria-hidden="true">
        <span className="hub-status-dot" />
        {status === 'online' && <span className="hub-status-pulse" />}
      </span>
      <span className="hub-status-label">{labelText}</span>
    </div>
  );
}
