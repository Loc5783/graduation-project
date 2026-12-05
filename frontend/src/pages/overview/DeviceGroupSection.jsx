import LiveDevicePanel from '../../shared/components/LiveDevicePanel.jsx';
import DeviceStatusCard from './DeviceStatusCard.jsx';

export default function DeviceGroupSection({
  group,
  liveDeviceIds,
  access,
  liveDevices,
  hasMyDevicesProvider,
  liveLoading,
  liveError,
  t,
  isEn
}) {
  const shared = access === 'viewer';
  const title = shared
    ? (isEn ? 'Shared with me · View only' : 'Được chia sẻ · Chỉ xem')
    : (isEn ? 'My devices' : 'Thiết bị của tôi');

  return (
    <section className={`overview-device-group ${shared ? 'overview-group-shared' : 'overview-group-owned'}`} aria-label={title}>
      <div className="overview-group-heading">
        <h2 className="section-title">{title} <span className="overview-group-count">{group.length}</span></h2>
        {shared && (
          <p>{isEn ? 'You can view data; only the owner can change device settings.' : 'Bạn chỉ xem dữ liệu; chủ sở hữu mới có thể thay đổi thiết bị.'}</p>
        )}
      </div>

      {group.length > 0 ? (
        <>
          <div className="overview-device-grid overview-grid">
            {group.map((dev) => (
              <DeviceStatusCard
                key={dev.id}
                device={dev}
                live={liveDevices.find((item) => item.id === dev.id)}
                shared={shared}
                hasMyDevicesProvider={hasMyDevicesProvider}
                liveLoading={liveLoading}
                liveError={liveError}
                t={t}
                isEn={isEn}
              />
            ))}
          </div>
          <details className="device-readings">
            <summary>{isEn ? 'View sensor readings' : 'Xem số đo từ thiết bị'}</summary>
            <LiveDevicePanel allowedDeviceIds={liveDeviceIds || group.map((device) => device.id)} />
          </details>
        </>
      ) : (
        <p className="overview-group-empty">
          {shared
            ? (isEn ? 'No devices have been shared with you.' : 'Chưa có thiết bị nào được chia sẻ cho bạn.')
            : (isEn ? 'Add a device to start.' : 'Thêm thiết bị để bắt đầu.')}
        </p>
      )}
    </section>
  );
}
