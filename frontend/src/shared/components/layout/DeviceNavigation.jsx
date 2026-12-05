import { NavLink } from 'react-router-dom';
import { getDeviceDisplayName } from '../../../context/LanguageContext.jsx';
import { deviceRegistry } from '../../../modules/registry.js';
import { partitionDevicesByAccess } from '../../../utils/deviceGroups.js';
import { bundleDeviceList } from '../../../utils/deviceBundles.js';
import { getDeviceIcon } from '../AuthIcons.jsx';

const NAVIGATION_DEVICES = [{ id: 'smart-bin', path: '/devices/smart-bin' }, ...deviceRegistry];

export default function DeviceNavigation({ myDevices, t, lang }) {
  const isProvided = Boolean(myDevices?.isProvided);
  // Gộp thiết bị phụ vào mục chính (cửa sổ → khóa cửa, loa → trợ lý AI, quạt → nhà bếp)
  const visibleDevices = bundleDeviceList(isProvided
    ? myDevices.devices
    : [{ id: 'smart-bin', access: 'owner' }, ...deviceRegistry.map((dev) => ({ id: dev.id, access: 'owner' }))]);

  const { ownedDevices, sharedDevices } = partitionDevicesByAccess(visibleDevices);

  if (isProvided && (myDevices.error || (myDevices.loading && !visibleDevices.length))) {
    return (
      <div className="nav-section-title">
        {myDevices.error
          ? (lang === 'en' ? 'Device list unavailable' : 'Chưa tải được thiết bị')
          : (lang === 'en' ? 'Loading devices…' : 'Đang tải thiết bị…')}
      </div>
    );
  }

  const renderDeviceLinks = (group) =>
    NAVIGATION_DEVICES.filter((dev) => group.some((item) => item.id === dev.id)).map((dev) => {
      const paired = group.find((item) => item.id === dev.id);
      const pillLabel = dev.id === 'smart-bin' && !isProvided
        ? 'ESP32'
        : !isProvided
          ? dev.owner
          : paired.access === 'owner'
            ? (lang === 'en' ? 'Owner' : 'Chủ sở hữu')
            : (lang === 'en' ? 'Viewer' : 'Chỉ xem');

      return (
        <NavLink key={dev.id} to={dev.path} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <span className="nav-dev-icon" aria-hidden="true">{getDeviceIcon(dev.id)}</span>
          <span className="nav-dev-name">
            {paired?.customName || (dev.id === 'smart-bin' ? t('nav_smart_bin') : getDeviceDisplayName(dev.id, t, dev.name))}
          </span>
          <span className="nav-owner-pill">{pillLabel}</span>
        </NavLink>
      );
    });

  return (
    <>
      <div className="nav-section-title nav-section-owned">
        {lang === 'en' ? 'My devices' : 'Thiết bị của tôi'} ({ownedDevices.length})
      </div>
      {ownedDevices.length
        ? renderDeviceLinks(ownedDevices)
        : <div className="nav-empty-devices-hint">{lang === 'en' ? 'No devices paired' : 'Chưa thêm thiết bị'}</div>}

      <div className="nav-section-title nav-section-shared">
        {lang === 'en' ? 'Shared with me · View only' : 'Được chia sẻ · Chỉ xem'} ({sharedDevices.length})
      </div>
      {sharedDevices.length
        ? renderDeviceLinks(sharedDevices)
        : <div className="nav-empty-devices-hint">{lang === 'en' ? 'No shared devices' : 'Chưa có thiết bị được chia sẻ'}</div>}
    </>
  );
}
