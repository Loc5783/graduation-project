import { formatMeasurement } from './formatMeasurement';

const LABELS = {
  sensorOk: 'Cảm biến', distanceCm: 'Khoảng cách', fillPercent: 'Mức đầy', lidOpen: 'Nắp', mode: 'Chế độ', level: 'Mức rác', full: 'Đầy',
  doorOpen: 'Cửa', motion: 'Chuyển động', alarm: 'Báo động', forcedOpen: 'Mở cưỡng bức', heldOpen: 'Mở lâu',
  windowOpen: 'Cảm biến cửa (MC-38)', servo: 'Khóa servo', locked: 'Khóa servo',
  temperature: 'Nhiệt độ', humidity: 'Độ ẩm', gasRaw: 'Cảm biến gas', alertLevel: 'Mức cảnh báo',
  alertLevelText: 'Trạng thái gas', isWarmingUp: 'Đang làm nóng', buzzerOn: 'Còi', wifiRssi: 'Tín hiệu Wi-Fi',
  relay: 'Rơ-le', fan: 'Quạt', auto: 'Tự động', auto_mode: 'Chế độ tự động', light: 'Đèn', overload: 'Quá tải',
  on: 'Đang chạy', reason: 'Lý do', sensorOnline: 'Cảm biến bếp', state: 'Trạng thái', noiseFloor: 'Mức ồn nền'
};

const UNITS = { distanceCm: ' cm', fillPercent: '%', temperature: '°C', humidity: '%', gasRaw: ' ADC', wifiRssi: ' dBm' };
const BOOLEAN_TEXT = {
  sensorOk: ['Lỗi', 'Hoạt động'], lidOpen: ['Đóng', 'Mở'], doorOpen: ['Đóng', 'Mở'],
  motion: ['Không phát hiện', 'Có người/chuyển động'], alarm: ['Không', 'Có'],
  forcedOpen: ['Không', 'Có'], heldOpen: ['Không', 'Có'], isWarmingUp: ['Không', 'Có'],
  windowOpen: ['Đóng', 'Mở'], locked: ['Đang mở khóa', 'Đã khóa'],
  buzzerOn: ['Tắt', 'Bật'], relay: ['Tắt', 'Bật'], fan: ['Tắt', 'Bật'], overload: ['Không', 'Có'],
  on: ['Không', 'Có'], sensorOnline: ['Mất kết nối', 'Đang kết nối']
};

export function telemetryEntries(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  return Object.entries(data).filter(([key, value]) => LABELS[key] && value !== null && value !== undefined)
    .map(([key, value]) => {
      let display;
      if (typeof value === 'boolean') display = BOOLEAN_TEXT[key]?.[Number(value)] || (value ? 'Có' : 'Không');
      else if (key === 'alertLevelText') display = ({ SAFE: 'An toàn', WARNING: 'Cảnh báo', DANGER: 'Nguy hiểm', WARMUP: 'Đang làm nóng' })[value] || String(value);
      else if (key === 'alertLevel') display = ({ 0: 'Đang làm nóng', 1: 'An toàn', 2: 'Cảnh báo', 3: 'Nguy hiểm' })[value] || String(value);
      else if (key === 'servo') display = value === 'close' ? 'Đã khóa' : value === 'open' ? 'Đang mở khóa' : String(value);
      else if (typeof value === 'number') display = `${formatMeasurement(value)}${UNITS[key] || ''}`;
      else display = `${String(value)}${UNITS[key] || ''}`;
      return { key, label: LABELS[key], value: display };
    });
}

export function historySummary(data) {
  const entries = telemetryEntries(data);
  return entries.length ? entries.slice(0, 4).map(({ label, value }) => `${label}: ${value}`).join(' · ') : 'Không có dữ liệu đo được';
}
