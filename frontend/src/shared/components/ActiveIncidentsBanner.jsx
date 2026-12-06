import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getIncidentsApi, resolveIncidentApi } from '../../services/incidentService.js';
import { useLiveDevices } from '../../context/LiveDeviceContext.jsx';
import { useMyDevices } from '../../context/MyDevicesContext.jsx';
import { useAuthContext } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { deriveHubStatus } from '../../utils/hubStatusHelper.js';
import { ClockIcon, CheckIcon, AlertTriangleIcon, AlertCircleIcon, SignalOffIcon, InfoIcon, ShieldCheckIcon } from './StatusIcons.jsx';
import './ActiveIncidentsBanner.css';
import AlertGuidanceModal from './AlertGuidanceModal.jsx';

const INCIDENT_GUIDES = {
  GAS_WARNING: 'gas_warning', POWER_OVERLOAD: 'power_overload', FORCED_OPEN: 'door_tamper',
  TAMPER: 'door_tamper', WINDOW_ALARM: 'window_alarm', DEVICE_OFFLINE: 'device_offline', DEVICE_DISCONNECTED: 'device_offline', BIN_FULL: 'bin_full'
};

export default function ActiveIncidentsBanner() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  let authContext = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    authContext = useAuthContext();
  } catch {
    // Fallback nếu render ngoài AuthProvider trong test cô lập
  }
  const currentUser = authContext?.currentUser;

  let liveContext = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    liveContext = useLiveDevices();
  } catch {
    // Fallback nếu render ngoài LiveDeviceProvider
  }

  let myDevices = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    myDevices = useMyDevices();
  } catch {
    // Fallback nếu render ngoài MyDevicesProvider
  }

  const { devices = [], loading: liveLoading = false, error: liveError = false } = liveContext || {};
  const hubStatus = deriveHubStatus(devices, liveLoading, liveError);

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);
  const [showGuideMap, setShowGuideMap] = useState({});
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [actionNotice, setActionNotice] = useState('');
  const [noticeType, setNoticeType] = useState('info'); // 'info' | 'error' | 'success'
  const latestReqIdRef = useRef(0);
  const activeUserIdRef = useRef(currentUser?.id);

  useEffect(() => {
    activeUserIdRef.current = currentUser?.id;
  }, [currentUser?.id]);

  const fetchIncidents = async () => {
    const reqId = ++latestReqIdRef.current;
    try {
      const res = await getIncidentsApi();
      if (reqId === latestReqIdRef.current) {
        if (res.success) {
          setIncidents(res.data || []);
          setFetchError(null);
        } else {
          setFetchError(res.message || (isEn ? 'Failed to fetch incidents.' : 'Lỗi tải danh sách sự cố'));
        }
        setLoading(false);
      }
    } catch (err) {
      if (reqId === latestReqIdRef.current) {
        setFetchError(err?.message || (isEn ? 'Cannot connect to server.' : 'Không thể kết nối máy chủ'));
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchIncidents();
    const interval = setInterval(fetchIncidents, 10000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResolve = async (incidentId, _deviceId) => {
    if (resolvingId) return;
    const requestUserId = currentUser?.id;
    setResolvingId(incidentId);
    setActionNotice('');

    try {
      const res = await resolveIncidentApi(incidentId);

      // Chống ô nhiễm trạng thái nếu tài khoản người dùng đã thay đổi trong lúc chờ phản hồi
      if (activeUserIdRef.current !== requestUserId) {
        return;
      }

      if (res.success) {
        setNoticeType('success');
        if (res.code === 'ALREADY_RESOLVED') {
          setActionNotice(isEn ? `Incident ${incidentId} was already resolved.` : `Sự cố ${incidentId} đã được đánh dấu xử lý trước đó.`);
        } else {
          setActionNotice(isEn ? `Incident ${incidentId} resolved.` : `Đã đánh dấu xử lý sự cố ${incidentId}.`);
        }
        await fetchIncidents();
      } else {
        setNoticeType('error');
        // Phản ánh trung thực các mã lỗi HTTP từ server
        if (res.status === 401) {
          setActionNotice(isEn ? 'Session expired. Please log in again.' : 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
        } else if (res.status === 403) {
          setActionNotice(isEn ? 'Permission denied: Only the device owner can resolve incidents.' : 'Bạn không có quyền thực hiện thao tác này (Chỉ chủ sở hữu thiết bị mới có quyền giải quyết sự cố).');
        } else if (res.status === 404) {
          setActionNotice(isEn ? 'Incident or linked device not found.' : 'Không tìm thấy sự cố hoặc thiết bị liên kết.');
        } else if (res.status === 409) {
          setActionNotice(isEn ? 'Incident status conflict. Please reload.' : 'Xung đột dữ liệu: Trạng thái sự cố đã thay đổi.');
        } else if (res.status === 429) {
          setActionNotice(isEn ? 'Too many requests. Please wait a moment.' : 'Quá nhiều yêu cầu. Vui lòng thử lại sau giây lát.');
        } else {
          setActionNotice(res.message || (isEn ? 'Failed to resolve incident.' : 'Lỗi khi đánh dấu xử lý sự cố.'));
        }
      }
    } catch (err) {
      if (activeUserIdRef.current === requestUserId) {
        setNoticeType('error');
        setActionNotice(err?.message || (isEn ? 'Network error occurred.' : 'Lỗi kết nối mạng khi xử lý.'));
      }
    } finally {
      if (activeUserIdRef.current === requestUserId) {
        setResolvingId(null);
        setTimeout(() => setActionNotice(''), 6000);
      }
    }
  };

  // 1. Khi đang tải ban đầu
  if (loading) {
    return (
      <div className="incident-banner incident-loading" role="status" aria-live="polite">
        <ClockIcon className="incident-icon" />
        <p className="incident-desc">{isEn ? 'Checking system incidents…' : 'Đang kiểm tra sự cố hệ thống…'}</p>
      </div>
    );
  }

  const openIncidents = incidents.filter(inc => inc.state === 'OPEN');

  // 2. CẢNH BÁO SỰ CỐ ĐANG MỞ (Ưu tiên hiển thị cao nhất ngay cả khi Hub mất kết nối)
  if (openIncidents.length > 0) {
    return (
      <div className="active-incidents-container" aria-label="Active Incidents">
        {fetchError && <p className="incident-banner incident-stale" role="status">
          {isEn ? 'The incident list could not be refreshed. Showing the last update.' : 'Chưa cập nhật được danh sách sự cố. Đang hiển thị lần tải gần nhất.'}
        </p>}
        {actionNotice && (
          <div className={`incident-action-notice notice-${noticeType}`} role="status">
            {noticeType === 'success' ? <CheckIcon className="inline-icon" /> : noticeType === 'error' ? <AlertTriangleIcon className="inline-icon" /> : <InfoIcon className="inline-icon" />}
            {' '}{actionNotice}
          </div>
        )}

        {/* Cảnh báo phụ nếu dữ liệu telemetry hiện tại đang cũ hoặc mất kết nối trong khi có sự cố */}
        {hubStatus.status !== 'online' && (
          <div className="incident-banner incident-stale" role="alert" style={{ padding: '10px 14px', fontSize: '13px' }}>
            <strong>{isEn ? 'Notice:' : 'Lưu ý:'}</strong>{' '}
            {hubStatus.status === 'stale'
              ? (isEn ? 'Device telemetry is currently stale. The following open incidents require immediate attention.' : 'Dữ liệu đo lường cảm biến hiện đã cũ. Các sự cố đang mở dưới đây cần được kiểm tra xử lý.')
              : (isEn ? 'Control Hub is unreachable. Displaying cached open incidents.' : 'Hub điều khiển đang mất kết nối. Đang hiển thị danh sách sự cố chưa đóng trên máy chủ.')}
          </div>
        )}

        {openIncidents.map(inc => {
          const isCritical = inc.severity === 'critical' || inc.severity === 'urgent';
          const isGasEmergency = inc.type === 'GAS_DANGER' || inc.type === 'GAS_LEAK';
          const isGuideOpen = isGasEmergency && (showGuideMap[inc.incidentId] ?? true);
          const guideType = INCIDENT_GUIDES[String(inc.type).toUpperCase()];
          // Kiểm tra quyền Owner thực tế: Chỉ chủ sở hữu thiết bị mới thấy nút resolve
          const isOwnerOfDevice = myDevices?.isOwner ? myDevices.isOwner(inc.deviceId) : false;

          return (
            <div
              key={inc.incidentId}
              className={`incident-banner ${isCritical ? 'incident-critical' : 'incident-warning'}`}
              role="alert"
            >
              <div className="incident-banner-header">
                <span className="incident-icon">{isCritical ? <AlertCircleIcon /> : <AlertTriangleIcon />}</span>
                <div className="incident-info">
                  <div className="incident-tag-row">
                    <span className={`incident-badge ${isCritical ? 'badge-critical' : 'badge-warning'}`}>
                      {isCritical ? (isEn ? 'CRITICAL INCIDENT' : 'SỰ CỐ NGUY HIỂM') : (isEn ? 'WARNING' : 'CẢNH BÁO')}
                    </span>
                    <span className="incident-id-tag">ID: {inc.incidentId}</span>
                    <span className="incident-device-tag">{inc.deviceId}</span>
                  </div>
                  <h4 className="incident-title">{inc.title}</h4>
                  <p className="incident-desc">{inc.message}</p>
                  <span className="incident-time">
                    {new Date(inc.openedAt).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
                  </span>
                </div>
              </div>

              {/* Hướng dẫn an toàn khẩn cấp chuẩn hóa */}
              {isGuideOpen && (
                <div className="incident-emergency-box">
                  <strong>{isEn ? 'Emergency Safety Procedure:' : 'Quy trình xử lý an toàn khẩn cấp:'}</strong>
                  <ol>
                    <li>{isEn ? 'Evacuate immediately to a well-ventilated safe area outside.' : 'Rời khỏi khu vực nguy hiểm ngay lập tức. Sơ tán người già, trẻ nhỏ ra nơi an toàn.'}</li>
                    <li>{isEn ? 'Do NOT touch electrical switches, plugs, or create flames/sparks.' : 'Tuyệt đối KHÔNG bật/tắt công tắc điện, không cắm rút phích cắm hoặc tạo tia lửa.'}</li>
                    <li>{isEn ? 'Open windows/doors ONLY IF it can be done safely along your escape path.' : 'Mở cửa sổ và cửa thông gió CHỈ KHI có thể thực hiện an toàn trên lối thoát hiểm.'}</li>
                    <li>{isEn ? 'Shut off the main gas valve ONLY IF accessible safely and you know how.' : 'Khóa van bình gas CHỈ KHI tiếp cận an toàn và biết rõ thao tác.'}</li>
                    <li>{isEn ? 'Call emergency services (114) or gas supplier from outside the building.' : 'Gọi lực lượng cứu hộ 114 hoặc đơn vị gas từ khoảng cách an toàn bên ngoài.'}</li>
                  </ol>
                  <small className="incident-adc-note">
                    {isEn
                      ? 'Note: MQ-2 provides a raw ADC reading, not calibrated lab ppm. Always prioritize personal safety.'
                      : 'Lưu ý: Cảm biến MQ-2 cung cấp số đọc ADC thô, chưa hiệu chuẩn thành ppm phòng thí nghiệm. Luôn ưu tiên an toàn thực tế.'}
                  </small>
                </div>
              )}

              {/* Thanh hành động thực tế */}
              <div className="incident-actions-row">
                <Link
                  to={`/devices/${inc.deviceId}`}
                  className="btn btn-outline btn-sm incident-btn"
                >
                  {isEn ? 'View Details' : 'Xem chi tiết'}
                </Link>
                {(isGasEmergency || guideType) && <button
                  type="button"
                  className="btn btn-outline btn-sm incident-btn"
                  aria-expanded={isGasEmergency ? isGuideOpen : undefined}
                  aria-haspopup={guideType ? 'dialog' : undefined}
                  onClick={() => isGasEmergency
                    ? setShowGuideMap(prev => ({ ...prev, [inc.incidentId]: !isGuideOpen }))
                    : setSelectedGuide({ deviceId: inc.deviceId, type: guideType })}
                >
                  {isGuideOpen ? (isEn ? 'Hide Guide' : 'Ẩn hướng dẫn') : (isEn ? 'Safety Guide' : 'Xem hướng dẫn an toàn')}
                </button>}

                {/* NÚT RESOLVE CHỈ HIỂN THỊ VỚI CHỦ SỞ HỮU (OWNER) */}
                {isOwnerOfDevice && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm incident-btn btn-resolve"
                    disabled={resolvingId === inc.incidentId}
                    onClick={() => handleResolve(inc.incidentId, inc.deviceId)}
                  >
                    {resolvingId === inc.incidentId
                      ? (isEn ? 'Resolving…' : 'Đang xử lý…')
                      : (isEn ? 'Mark as Handled' : 'Đánh dấu đã xử lý')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {selectedGuide && <AlertGuidanceModal deviceId={selectedGuide.deviceId} alertType={selectedGuide.type} onClose={() => setSelectedGuide(null)} />}
      </div>
    );
  }

  // 3. KHI KHÔNG CÓ INCIDENT ĐANG MỞ: Kiểm tra ma trận an toàn Hub & Telemetry

  // 3.1. API Incident bị lỗi
  if (fetchError) {
    return (
      <div className="incident-banner incident-fetch-error" role="alert">
        <div className="incident-banner-header">
          <AlertTriangleIcon className="incident-icon" />
          <div className="incident-info">
            <h4 className="incident-title">
              {isEn ? 'Incident Data Unavailable' : 'Không tải được dữ liệu sự cố'}
            </h4>
            <p className="incident-desc">
              {isEn
                ? `Could not sync active incidents (${fetchError}). Safety status is UNKNOWN.`
                : `Không thể đồng bộ danh sách sự cố từ máy chủ (${fetchError}). Trạng thái an toàn: KHÔNG RÕ.`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3.2. Hub/Gateway mất kết nối (unreachable)
  if (hubStatus.status === 'unreachable') {
    return (
      <div className="incident-banner incident-hub-offline" role="alert">
        <div className="incident-banner-header">
          <SignalOffIcon className="incident-icon" />
          <div className="incident-info">
            <h4 className="incident-title">
              {isEn ? 'Control Hub Disconnected' : 'Mất kết nối với Hub điều khiển'}
            </h4>
            <p className="incident-desc">
              {isEn
                ? 'Cannot verify home safety because the IoT Hub or Gateway is currently unreachable. Safety status is UNKNOWN.'
                : 'Không thể xác định mức độ an toàn do Hub điều khiển hoặc Gateway đang ngoại tuyến. Trạng thái an toàn: KHÔNG THỂ XÁC MINH.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3.3. Dữ liệu đã cũ (stale)
  if (hubStatus.status === 'stale') {
    return (
      <div className="incident-banner incident-stale" role="alert">
        <div className="incident-banner-header">
          <AlertTriangleIcon className="incident-icon" />
          <div className="incident-info">
            <h4 className="incident-title">
              {isEn ? 'Telemetry Data is Stale' : 'Dữ liệu cảm biến đã cũ'}
            </h4>
            <p className="incident-desc">
              {isEn
                ? 'No fresh telemetry received in the last 15 seconds. Cannot confirm home safety status until devices resume publishing.'
                : 'Không nhận được dữ liệu mới trong 15 giây qua. Không thể xác nhận an toàn cho đến khi các thiết bị gửi bản tin đo lường tiếp theo.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3.4. Chưa kết nối thiết bị nào
  if (hubStatus.status === 'not_connected') {
    return (
      <div className="incident-banner incident-hub-offline" role="status">
        <div className="incident-banner-header">
          <InfoIcon className="incident-icon" />
          <div className="incident-info">
            <h4 className="incident-title">
              {isEn ? 'No sensor readings yet' : 'Chưa nhận được số đo từ thiết bị'}
            </h4>
            <p className="incident-desc">
              {isEn
                ? 'When a paired device sends a reading, its status will appear here.'
                : 'Khi thiết bị đã ghép nối gửi số đo, trạng thái sẽ hiển thị ở đây.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3.5. Đang tải lần đầu
  if (hubStatus.status === 'connecting') {
    return (
      <div className="incident-banner incident-loading" role="status">
        <ClockIcon className="incident-icon" />
        <p className="incident-desc">
          {isEn ? 'Syncing sensor status…' : 'Đang đồng bộ trạng thái cảm biến…'}
        </p>
      </div>
    );
  }

  const missingDevices = (myDevices?.devices || []).filter(device => !devices.some(live => live.id === device.id));
  if (hubStatus.status === 'online' && (hubStatus.isStale || missingDevices.length || myDevices?.error)) {
    return (
      <div className="incident-banner incident-stale" role="status">
        <div className="incident-banner-header">
          <InfoIcon className="incident-icon" />
          <div className="incident-info">
            <h2 className="incident-title">{isEn ? 'Only part of the home has current readings' : 'Chỉ một phần thiết bị có dữ liệu mới'}</h2>
            <p className="incident-desc">{isEn ? 'No open incidents were reported. Check each device’s latest reading below.' : 'Chưa ghi nhận sự cố đang mở. Xem trạng thái và lần cập nhật của từng thiết bị bên dưới.'}</p>
          </div>
        </div>
      </div>
    );
  }

  if (hubStatus.status === 'online' && openIncidents.length === 0 && !fetchError) {
    return (
      <div className="incident-banner incident-safe" role="status" aria-live="polite">
        <div className="incident-banner-header">
          <ShieldCheckIcon className="incident-icon" />
          <div className="incident-info">
            <h4 className="incident-title">
              {isEn ? 'No open incidents reported' : 'Chưa ghi nhận sự cố đang mở'}
            </h4>
            <p className="incident-desc">
              {isEn
                ? 'No active security or environmental incidents in the latest fresh telemetry.'
                : 'Không có sự cố an ninh hoặc môi trường nào trong dữ liệu viễn trắc nhận được gần nhất.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
