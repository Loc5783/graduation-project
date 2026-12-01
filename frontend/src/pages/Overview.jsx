import { useState } from 'react';
import ClaimDeviceModal from '../shared/components/ClaimDeviceModal.jsx';
import { deviceConfigs } from '../modules/configs.js';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useMyDevices } from '../context/MyDevicesContext.jsx';
import { useLiveDevices } from '../context/LiveDeviceContext.jsx';
import { partitionDevicesByAccess } from '../utils/deviceGroups.js';
import DailyBriefingCard from '../shared/components/DailyBriefingCard.jsx';
import HouseModeSelector from '../shared/components/HouseModeSelector.jsx';
import AiAnomalyCard from '../shared/components/AiAnomalyCard.jsx';
import ActiveIncidentsBanner from '../shared/components/ActiveIncidentsBanner.jsx';
import HubStatusIndicator from '../shared/components/HubStatusIndicator.jsx';
import DeviceGroupSection from './overview/DeviceGroupSection.jsx';
import './Overview.css';

export default function Overview() {
  const { t, lang } = useLanguage();
  const isEn = lang === 'en';
  const myDevices = useMyDevices();
  const { devices: liveDevices, loading: liveLoading, error: liveError } = useLiveDevices();
  const hasMyDevicesProvider = Boolean(myDevices?.isProvided);
  const devices = hasMyDevicesProvider
    ? myDevices.devices
    : deviceConfigs.map((c) => ({ id: c.id, code: c.id, access: 'owner' }));
  const loading = hasMyDevicesProvider ? myDevices.loading : false;
  const { ownedDevices, sharedDevices } = partitionDevicesByAccess(devices);
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);

  return (
    <div className="overview-page">
      <header className="overview-header">
        <div className="overview-header-main">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h1 className="overview-title">{t('overview_title')}</h1>
              <HubStatusIndicator />
            </div>
            <p className="overview-subtitle">
              {devices.length === 0
                ? (isEn ? 'No devices in your home yet.' : 'Chưa có thiết bị nào trong nhà bạn.')
                : (isEn
                  ? `Monitor and manage privacy data for ${devices.length} device${devices.length === 1 ? '' : 's'} in your home.`
                  : `Theo dõi và quản lý dữ liệu riêng tư của ${devices.length} thiết bị trong nhà bạn.`)}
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
      <DailyBriefingCard />
      <HouseModeSelector />

      {loading && devices.length === 0 && (
        <div className="overview-loading-state" role="status">
          <div className="auth-spinner" aria-hidden="true"></div>
          <p>{isEn ? 'Loading your devices…' : 'Đang tải danh sách thiết bị của bạn…'}</p>
        </div>
      )}

      {!loading && devices.length === 0 && (
        <section className="overview-empty-state" aria-label={isEn ? 'No devices' : 'Chưa có thiết bị'}>
          <div className="empty-state-card">
            <div className="empty-state-icon" aria-hidden="true">📡</div>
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

      {devices.length > 0 && (
        <div className="overview-device-groups">
          <DeviceGroupSection
            group={ownedDevices}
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
