import { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useLiveDevices } from '../../context/LiveDeviceContext.jsx';
import AlertGuidanceModal from './AlertGuidanceModal.jsx';
import './LiveDevicePanel.css';

const NAMES = {
  'smart-door-lock': ['Khóa cửa', 'Door lock'], 'window-sensor': ['Cửa sổ', 'Window'],
  'smart-bin': ['Thùng rác', 'Smart bin'], 'environment-sensor': ['Môi trường', 'Environment'],
  'smart-plug': ['Hẹn giờ thiết bị thông minh', 'Smart Device Timer'], 'smart-speaker': ['Loa thông minh', 'Smart speaker'],
  'ai-nha': ['Trợ lý Jack', 'Jack Assistant'], fan: ['Quạt bếp', 'Kitchen fan'], lights: ['Đèn 5 khu vực', 'Lights (5 zones)']
};
export const DEVICE_FIELD_LABELS = {
  doorOpen: ['Cửa mở', 'Door open'], locked: ['Đã khóa', 'Locked'], lockState: ['Khóa', 'Lock'],
  tamper: ['Can thiệp', 'Tamper'], alarm: ['Cảnh báo', 'Alarm'], state: ['Trạng thái', 'State'],
  boltCommand: ['Lệnh chốt khóa', 'Bolt command'], boltCommandCompleted: ['Đã chạy lệnh servo', 'Servo command completed'],
  boltFeedbackAvailable: ['Có cảm biến xác nhận chốt', 'Bolt feedback sensor available'],
  fingerprintOnline: ['Đầu đọc vân tay kết nối', 'Fingerprint reader connected'],
  fingerprintBusy: ['Đầu đọc vân tay đang xử lý', 'Fingerprint reader busy'],
  fingerprintCount: ['Số vân tay được cấp quyền', 'Authorized fingerprint count'],
  forcedOpen: ['Cạy cửa', 'Forced open'], heldOpen: ['Cửa mở lâu', 'Held open'],
  motion: ['Chuyển động', 'Motion'], alarmReason: ['Lý do', 'Reason'],
  sensorOk: ['Cảm biến hoạt động', 'Sensor ready'], dhtOk: ['Cảm biến nhiệt/ẩm', 'Temperature sensor'],
  distanceCm: ['Khoảng cách (cm)', 'Distance (cm)'], fillPercent: ['Mức đầy (%)', 'Fill (%)'],
  lidOpen: ['Nắp mở', 'Lid open'], mode: ['Chế độ', 'Mode'], temperature: ['Nhiệt độ (°C)', 'Temperature (°C)'],
  humidity: ['Độ ẩm (%)', 'Humidity (%)'], gasRaw: ['Gas (ADC)', 'Gas (ADC)'],
  alertLevel: ['Mức cảnh báo', 'Alert level'], alertLevelText: ['Cảnh báo gas', 'Gas alert'],
  isWarmingUp: ['Đang sấy cảm biến', 'Sensor warming up'], buzzerOn: ['Còi báo', 'Buzzer'],
  rssi: ['Wi-Fi (dBm)', 'Wi-Fi (dBm)'], wifiRssi: ['Wi-Fi (dBm)', 'Wi-Fi (dBm)'],
  relay: ['Rơ-le đèn', 'Light relay'], fan: ['Rơ-le quạt', 'Fan relay'],
  auto: ['Tự động', 'Automatic'], auto_mode: ['Tự động', 'Automatic'],
  light: ['Ánh sáng', 'Light'], overload: ['Quá tải', 'Overload'],
  command: ['Lệnh giọng nói', 'Voice command'], result: ['Kết quả lệnh', 'Command result'], time: ['Thời gian', 'Time'],
  windowOpen: ['Cửa sổ mở', 'Window open'], servo: ['Động cơ cửa sổ', 'Window servo'], closeFailed: ['Đóng thất bại', 'Close failed'],
  alertText: ['Cảnh báo', 'Alert'], warmupRemainingMs: ['Còn sấy (ms)', 'Warm-up left (ms)'], on: ['Đang chạy', 'Running'],
  reason: ['Lý do', 'Reason'], sensorOnline: ['Cảm biến bếp kết nối', 'Kitchen sensor online'], noiseFloor: ['Mức ồn nền', 'Noise floor'],
  uptimeMs: ['Thời gian chạy (ms)', 'Uptime (ms)'], rooms: ['Đèn đang bật', 'Lights on']
};

function formatRooms(rooms, en) {
  const lit = rooms.filter((room) => room.on).map((room) => room.name || room.id || `#${room.index}`);
  return lit.length ? lit.join(', ') : (en ? 'All off' : 'Tắt hết');
}

function guideForReading(device) {
  if (!device || device.collectionEnabled === false || device.awaitingNewReading) return null;
  if (!device.fresh) return device.data ? 'device_offline' : null;
  const data = device.data;
  if (!data) return null;
  switch (device.id) {
    case 'environment-sensor': {
      const levels = [data.alertLevel, data.alertLevelText].map(value => String(value).trim().toUpperCase());
      if (levels.includes('3') || levels.includes('DANGER')) return 'gas_danger';
      if (levels.includes('2') || levels.includes('WARNING')) return 'gas_warning';
      return null;
    }
    case 'smart-plug': return data.overload === true ? 'power_overload' : null;
    case 'smart-door-lock': return data.tamper === true || data.forcedOpen === true ? 'door_tamper' : null;
    case 'window-sensor': return data.alarm === true ? 'window_alarm' : null;
    case 'smart-bin': return data.sensorOk === true && Number.isFinite(data.fillPercent) && data.fillPercent >= 85 ? 'bin_full' : null;
    default: return null;
  }
}

export default function LiveDevicePanel({ deviceId, allowedDeviceIds, title }) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const { devices, loading, error } = useLiveDevices();
  const [guidanceTarget, setGuidanceTarget] = useState(null);

  // Xác định danh sách ID thiết bị được phép hiển thị:
  // 1. Nếu có deviceId cụ thể: dùng [deviceId]
  // 2. Nếu có allowedDeviceIds (từ Overview): lọc đúng danh sách quyền thật
  // 3. Nếu không truyền: fallback về Object.keys(NAMES)
  let ids;
  if (deviceId) {
    ids = [deviceId];
  } else if (Array.isArray(allowedDeviceIds)) {
    ids = allowedDeviceIds;
  } else {
    ids = Object.keys(NAMES);
  }

  // Không hiển thị khối LiveDevicePanel nếu không có thiết bị nào
  if (!ids || ids.length === 0) {
    return null;
  }
  const word = (vi, english) => en ? english : vi;
  return <section className="live-device-panel" aria-label={word('Dữ liệu thiết bị thật', 'Live device data')}>
    <header className="live-panel-heading"><h2>{title || word('Thiết bị trực tiếp', 'Live devices')}</h2>
      <span>{loading ? word('Đang kết nối…', 'Connecting…') : word('Kiểm tra cập nhật mỗi giây', 'Checks for updates every second')}</span></header>
    {error && <p role="status" className="live-warning">{word('Chưa đọc được gateway. Dữ liệu cũ không còn được coi là trực tuyến.', 'Gateway unavailable. Previous readings are not live.')}</p>}
    <div className="live-device-grid">{ids.map(id => {
      const device = devices.find(d => d.id === id);
      const hasData = device?.data && Object.keys(device.data).length > 0;
      const guideType = loading || error ? null : guideForReading(device);
      let status = word('Mất kết nối', 'Disconnected');
      if (device?.collectionEnabled === false) status = word('Tạm dừng thu thập', 'Collection paused');
      else if (loading) status = word('Đang tải…', 'Loading…');
      else if (error) status = word('Chưa xác nhận', 'Unconfirmed');
      else if (device?.simulated && device.fresh) status = word('Giả lập', 'Simulated');
      else if (device?.fresh) status = word('Trực tuyến', 'Online');
      else if (hasData) status = word('Mất kết nối · Dữ liệu cũ', 'Disconnected · Last reading');
      return <article key={id} className="live-device-card">
        <div className="live-device-heading"><h3>{NAMES[id]?.[en ? 1 : 0] || id}</h3>
          <span className={`live-device-badge ${device?.simulated && device.fresh ? 'is-simulated' : device?.fresh && !loading && !error && device.collectionEnabled !== false ? 'is-live' : ''}`}>{status}</span></div>
        {device?.collectionEnabled === false ? <p>{word('Chủ sở hữu đã tắt thu thập dữ liệu trên máy chủ.', 'The owner paused server-side data collection.')}</p>
          : device?.awaitingNewReading ? <p>{word('Đang chờ bản tin mới sau khi nhận thiết bị.', 'Waiting for a new reading after device pairing.')}</p>
          : hasData ? <dl>{Object.entries(device.data).map(([key, value]) => <div key={key}>
          <dt>{DEVICE_FIELD_LABELS[key]?.[en ? 1 : 0] || key}</dt><dd>{typeof value === 'boolean' ? (value ? word('Có', 'Yes') : word('Không', 'No')) : Array.isArray(value) ? formatRooms(value, en) : typeof value === 'number' ? new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', { maximumFractionDigits: 2 }).format(value) : String(value)}</dd>
        </div>)}</dl> : <p>{word('Chưa nhận được dữ liệu từ thiết bị.', 'No device readings received.')}</p>}
        {device?.ageSeconds !== null && device?.ageSeconds !== undefined && <small>{word('Cập nhật cách đây', 'Last update')} {Math.floor(device.ageSeconds)} {word('giây', 'seconds')}{!device.fresh && hasData ? word(' · Dữ liệu cũ', ' · Stale data') : ''}</small>}
        {device?.simulated && device.fresh && <small className="live-device-simulated-note">{word('Số liệu do script giả lập tạo ra, không phải thiết bị thật. Không được lưu vào lịch sử hay cảnh báo.', 'Readings come from the simulator script, not a real device. They are not stored in history or alerts.')}</small>}
        {id === 'environment-sensor' && <small>{word('Gas là giá trị ADC, chưa phải ppm đã hiệu chuẩn.', 'Gas is an ADC reading, not calibrated ppm.')}</small>}
        {id === 'smart-door-lock' && <small>{word('Lệnh servo không xác nhận chốt khóa đã chuyển động thực tế.', 'Servo commands do not confirm physical bolt movement.')}</small>}
        {id === 'smart-plug' && <small>{word('Trạng thái rơ-le không xác nhận tải hoặc thiết bị đang chạy thực tế.', 'Relay status does not confirm physical load or running appliance.')}</small>}
        {guideType && <div className="live-card-actions">
          <button
            type="button"
            className="btn-live-guidance"
            onClick={() => setGuidanceTarget({ id, guideType })}
          >
            💡 {word('Tôi cần làm gì?', 'What should I do?')}
          </button>
        </div>}
      </article>;
    })}</div>
    {guidanceTarget && (
      <AlertGuidanceModal
        alertType={guidanceTarget.guideType}
        deviceId={guidanceTarget.id}
        onClose={() => setGuidanceTarget(null)}
      />
    )}
  </section>;
}
