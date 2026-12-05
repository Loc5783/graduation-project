import { Link } from 'react-router-dom';
import { useLanguage, getDeviceDisplayName } from '../../context/LanguageContext.jsx';
import { useMyDevices } from '../../context/MyDevicesContext.jsx';
import './BundledDevicePage.css';

/**
 * Trang thiết bị gộp: nội dung thiết bị chính, sau đó lần lượt từng thiết bị phụ mà
 * người dùng có quyền xem (ví dụ Khóa cửa + Cảm biến cửa sổ).
 * Quyền riêng tư / chia sẻ / bảo trì của thiết bị phụ vẫn quản lý ở trang riêng của nó.
 */
export default function BundledDevicePage({ primary: Primary, members = [] }) {
  const { lang, t } = useLanguage();
  const en = lang === 'en';
  const myDevices = useMyDevices();

  const visibleMembers = members.filter(({ id }) =>
    !myDevices?.isProvided || Boolean(myDevices.getDeviceAccess(id)));

  return (
    <div className="bundled-device-page">
      <Primary />
      {visibleMembers.map(({ id, Component }) => (
        <section key={id} className="bundled-device-member" aria-label={getDeviceDisplayName(id, t, id)}>
          <Component />
          <p className="bundled-device-member-link">
            <Link to={`/devices/${id}`}>
              {en
                ? `Privacy, sharing and maintenance of ${getDeviceDisplayName(id, t, id)} →`
                : `Quyền riêng tư, chia sẻ và bảo trì của ${getDeviceDisplayName(id, t, id)} →`}
            </Link>
          </p>
        </section>
      ))}
    </div>
  );
}
