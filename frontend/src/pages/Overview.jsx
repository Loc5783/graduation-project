import { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';
import ClaimDeviceModal from '../shared/components/ClaimDeviceModal.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useMyDevices } from '../context/MyDevicesContext.jsx';
import { useLiveDevices } from '../context/LiveDeviceContext.jsx';
import { partitionDevicesByAccess } from '../utils/deviceGroups.js';
import { bundleDeviceList, HIDDEN_DEVICE_IDS, DEVICE_DISPLAY_ORDER } from '../utils/deviceBundles.js';
import DailyBriefingCard from '../shared/components/DailyBriefingCard.jsx';
import HouseModeSelector from '../shared/components/HouseModeSelector.jsx';
import AiAnomalyCard from '../shared/components/AiAnomalyCard.jsx';
import ActiveIncidentsBanner from '../shared/components/ActiveIncidentsBanner.jsx';
import HubStatusIndicator from '../shared/components/HubStatusIndicator.jsx';
import { HomeIcon } from '../shared/components/StatusIcons.jsx';
import DeviceGroupSection from './overview/DeviceGroupSection.jsx';
import HomeCheck from './overview/HomeCheck.jsx';
import './Overview.css';

export default function Overview() {
  const { t, lang } = useLanguage();
  const isEn = lang === 'en';
  const myDevices = useMyDevices();
  const accountId = useContext(AuthContext)?.currentUser?.id;
  const { devices: liveDevices, loading: liveLoading, error: liveError } = useLiveDevices();
  const hasMyDevicesProvider = Boolean(myDevices?.isProvided);
  // Gộp thiết bị phụ vào mục chính và ẩn hẹn giờ thiết bị (xem utils/deviceBundles.js)
  const rawDevices = (hasMyDevicesProvider
    ? myDevices.devices
    : DEVICE_DISPLAY_ORDER.map((id) => ({ id, code: id, access: 'owner' }))).filter((d) => !HIDDEN_DEVICE_IDS.has(d?.id));
  const devices = bundleDeviceList(rawDevices);
  // Số đo trực tiếp vẫn lọc theo từng ESP thật mà người dùng có quyền (kể cả thiết bị phụ đã gộp)
  const rawByAccess = partitionDevicesByAccess(rawDevices);
  const loading = hasMyDevicesProvider ? myDevices.loading : false;
  const listUnavailable = hasMyDevicesProvider && Boolean(myDevices.error);
  const { ownedDevices, sharedDevices } = partitionDevicesByAccess(devices);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);

  return (
    <div className="overview-page">
      <header className="overview-header">
        <div className="overview-header-main">
          <HubStatusIndicator className="overview-hub-status" />
          <div>
            <h1 className="overview-title">{t('overview_title')}</h1>
            <p className="overview-subtitle">
              {listUnavailable
                ? (isEn ? 'Your device list could not be updated.' : 'Chưa cập nhật được danh sách thiết bị của bạn.')
                : loading && devices.length === 0
                ? (isEn ? 'Loading your devices…' : 'Đang tải thiết bị…')
                : devices.length === 0
                ? (isEn ? 'No devices in your home yet.' : 'Chưa có thiết bị nào trong nhà bạn.')
                : (isEn
                  ? `Review alerts and recent activity from ${devices.length} device${devices.length === 1 ? '' : 's'} you can view.`
                  : `Xem cảnh báo và hoạt động gần đây của ${devices.length} thiết bị bạn có quyền theo dõi.`)}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-add-device"
            onClick={() => setIsClaimModalOpen(true)}
          >
            + {isEn ? 'Add Device' : 'Thêm thiết bị'}
          </button>
        </div>
      </header>

      <ActiveIncidentsBanner />
      {accountId && myDevices?.resolvedUserId === accountId && !loading && !listUnavailable && (
        <HomeCheck devices={devices} readings={liveDevices} loading={liveLoading} error={liveError} isEn={isEn} />
      )}
      {listUnavailable && (
        <div className="alert alert-warning" role="alert">
          <span>{isEn ? 'Device access could not be confirmed.' : 'Chưa xác nhận được quyền truy cập thiết bị.'}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={myDevices.refreshDevices}>{isEn ? 'Try again' : 'Thử lại'}</button>
        </div>
      )}
      <div className="overview-briefing-grid">
        <DailyBriefingCard />
        <HouseModeSelector />
      </div>

      {loading && devices.length === 0 && (
        <div className="overview-loading-state" role="status">
          <div className="auth-spinner" aria-hidden="true"></div>
          <p>{isEn ? 'Loading your devices…' : 'Đang tải danh sách thiết bị của bạn…'}</p>
        </div>
      )}

      {!loading && !listUnavailable && devices.length === 0 && (
        <section className="overview-empty-state" aria-label={isEn ? 'No devices' : 'Chưa có thiết bị'}>
          <div className="empty-state-card">
            <div className="empty-state-icon" aria-hidden="true"><HomeIcon /></div>
            <h2 className="empty-state-title">
              {isEn ? 'No devices in your home yet' : 'Chưa có thiết bị nào trong nhà của bạn'}
            </h2>
            <p className="empty-state-desc">
              {isEn
                ? 'Your home is currently empty. Enter the Device Code (e.g. TRTM01) and private Pairing Secret to claim your first smart device.'
                : 'Tài khoản của bạn chưa kết nối thiết bị nào. Nhập mã nhận diện (VD: TRTM01) và mã ghép nối bí mật dán trên thiết bị để nhận quyền sở hữu.'}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-claim-cta"
              onClick={() => setIsClaimModalOpen(true)}
            >
              + {isEn ? 'Add Device' : 'Thêm thiết bị'}
            </button>
          </div>
        </section>
      )}

      {!listUnavailable && devices.length > 0 && (
        <div className="overview-device-groups">
          <DeviceGroupSection
            group={ownedDevices}
            liveDeviceIds={rawByAccess.ownedDevices.map((d) => d.id)}
            access="owner"
            liveDevices={liveDevices}
            hasMyDevicesProvider={hasMyDevicesProvider}
            liveLoading={liveLoading}
            liveError={liveError}
            t={t}
            isEn={isEn}
          />
          <DeviceGroupSection
            group={sharedDevices}
            liveDeviceIds={rawByAccess.sharedDevices.map((d) => d.id)}
            access="viewer"
            liveDevices={liveDevices}
            hasMyDevicesProvider={hasMyDevicesProvider}
            liveLoading={liveLoading}
            liveError={liveError}
            t={t}
            isEn={isEn}
          />
        </div>
      )}

      {devices.length > 0 && <AiAnomalyCard />}

      <ClaimDeviceModal
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
      />
    </div>
  );
}
