import { evaluateHomeCheck, homeCheckDevices } from '../../utils/homeCheck.js';
import { getDeviceIcon } from '../../shared/components/AuthIcons.jsx';
import './HomeCheck.css';

const copy = {
  'window-sensor': ['Cửa sổ', 'Window'],
  'smart-door-lock': ['Cửa chính', 'Front door'],
  'environment-sensor': ['Môi trường', 'Environment'],
  urgent: ['Cảnh báo cần chú ý ngay', 'Urgent alerts'],
  action: ['Việc cần xử lý', 'Needs attention'],
  unknown: ['Chưa kiểm tra được', 'Unable to verify'],
  normal: ['Bình thường theo lần đo mới', 'Normal at last fresh reading'],
  paused: ['Chưa có quyền đọc hoặc đang tạm dừng thu thập.', 'Read access or collection is unavailable.'],
  gateway: ['Chưa cập nhật được dữ liệu. Hệ thống sẽ tự thử lại.', 'Readings could not be updated. Another attempt will run automatically.'],
  broker: ['Chưa xác nhận được kết nối với mạng thiết bị.', 'The connection to the device network is unconfirmed.'],
  offline: ['Thiết bị đã báo mất kết nối.', 'The device reported a disconnect.'],
  stale: ['Số đo đã cũ. Cần một lần đo mới.', 'The reading is out of date. Waiting for a new measurement.'],
  empty: ['Chưa nhận được số đo.', 'No reading received yet.'],
  waiting: ['Đang chờ số đo mới được xác nhận.', 'Waiting for a confirmed new reading.'],
  missing: ['Số đo chưa đủ để kết luận.', 'The reading is incomplete.'],
  warmup: ['Cảm biến khí đang làm nóng.', 'The gas sensor is warming up.'],
  gasDanger: ['Cảm biến khí báo mức nguy hiểm.', 'The gas sensor reports danger.'],
  gasWarning: ['Cảm biến khí báo mức cảnh báo.', 'The gas sensor reports a warning.'],
  gasNormal: ['Mức khí trong ngưỡng bình thường của cảm biến.', 'Gas is within the sensor’s normal range.'],
  alarm: ['Thiết bị đang báo động.', 'The device reports an alarm.'],
  open: ['Đang mở. Hãy kiểm tra trước khi đi ngủ hoặc ra ngoài.', 'Open. Check before bed or leaving home.'],
  closed: ['Đã khép.', 'Closed.'],
  bolt: ['Cửa đã khép. Chưa xác nhận chốt khóa.', 'The door is closed. Bolt position is unconfirmed.']
};

const guidance = {
  bolt: ['Kiểm tra chốt khóa trực tiếp trước khi đi ngủ hoặc ra ngoài.', 'Check the lock in person before bed or leaving.'],
  offline: ['Kiểm tra nguồn điện và kết nối của thiết bị.', 'Check the device’s power and connection.'],
  missing: ['Mở trang thiết bị để xem những thông tin còn thiếu.', 'Open the device page to review available readings.'],
  stale: ['Chờ số đo mới hoặc kiểm tra thiết bị trực tiếp.', 'Wait for a new reading or check the device in person.'],
  warmup: ['Chờ cảm biến hoàn tất khởi động để kiểm tra mức khí.', 'Wait for the sensor to finish starting up.'],
  paused: ['Chủ thiết bị có thể kiểm tra quyền chia sẻ và cài đặt thu thập.', 'The owner can review sharing and collection settings.']
};

export default function HomeCheck({ devices, readings, loading, error, isEn }) {
  const label = key => copy[key][isEn ? 1 : 0];
  const rows = devices.filter(device => homeCheckDevices.includes(device.id))
    .map(device => ({
      id: device.id,
      ...evaluateHomeCheck(device, readings.find(item => item.id === device.id), loading, error)
    }));
  if (!rows.length) return null;
  return (
    <section className="home-check" aria-labelledby="home-check-title">
      <header className="home-check-heading">
        <div>
          <h2 id="home-check-title">{isEn ? 'Home check' : 'Kiểm tra nhà'}</h2>
          <p>{isEn ? 'Before bed or heading out, review doors and gas readings from devices you can view.' : 'Trước khi đi ngủ hoặc ra ngoài, xem tình trạng cửa và mức khí từ các thiết bị bạn có quyền theo dõi.'}</p>
        </div>
        <span className="home-check-scope">{rows.length} {isEn ? 'devices in this check' : 'thiết bị trong lần kiểm tra'}</span>
      </header>
      {['urgent', 'action', 'unknown', 'normal'].map(group => {
        const items = rows.filter(row => row.group === group);
        return items.length > 0 && (
          <div key={group} className={`home-check-group home-check-${group}`}>
            <h3>{label(group)}</h3>
            <ul>{items.map(row => (
              <li key={row.id}>
                <span className="home-check-icon" aria-hidden="true">{getDeviceIcon(row.id)}</span>
                <div className="home-check-reading">
                  <strong>{label(row.id)}</strong>
                  <p>{label(row.reason)}</p>
                  {guidance[row.reason] && <p className="home-check-help">{guidance[row.reason][isEn ? 1 : 0]}</p>}
                </div>
                <a className="home-check-link" href={`/devices/${row.id}`}
                  aria-label={`${isEn ? 'View' : 'Xem'} ${label(row.id)}`}>
                  {isEn ? 'View details' : 'Xem chi tiết'} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}</ul>
          </div>
        );
      })}
    </section>
  );
}
