import User from '../models/User.js';
import { hasDeviceControl, hasDeviceView } from './deviceAccess.js';

export const DETAILED_DATA_CATALOG = Object.freeze({
  'environment-sensor': [
    { key: 'temperature', label: 'Nhiệt độ (°C)', description: 'Nhiệt độ không khí từ cảm biến DHT11.', hardwareType: 'Cảm biến vật lý DHT11' },
    { key: 'humidity', label: 'Độ ẩm (% RH)', description: 'Độ ẩm không khí từ cảm biến DHT11.', hardwareType: 'Cảm biến vật lý DHT11' },
    { key: 'gasRaw', label: 'Khí gas / khói (ADC thô)', description: 'Chỉ số điện áp thô (0-4095) từ cảm biến MQ-2. Không phải giá trị ppm chuẩn.', hardwareType: 'Cảm biến khí MQ-2' },
    { key: 'wifiRssi', label: 'Tín hiệu Wi-Fi (dBm)', description: 'Cường độ sóng kết nối của mạch ESP32.', hardwareType: 'Mô-đun Wi-Fi ESP32' }
  ],
  'smart-door-lock': [
    { key: 'doorOpen', label: 'Trạng thái cánh cửa', description: 'Phát hiện cửa mở/đóng qua tiếp điểm từ.', hardwareType: 'Công tắc từ Reed Switch' },
    { key: 'boltCommand', label: 'Lệnh điều khiển chốt', description: 'Trạng thái phần mềm điều khiển mô-tơ chốt khóa (chưa có cảm biến chốt cơ khí phản hồi).', hardwareType: 'Động cơ servo chốt' },
    { key: 'tamper', label: 'Cảnh báo cạy phá', description: 'Phát hiện rung chấn hoặc mở cưỡng bức.', hardwareType: 'Cảm biến rung an ninh' },
    { key: 'wifiRssi', label: 'Tín hiệu Wi-Fi', description: 'Cường độ sóng Wi-Fi của khóa cửa.', hardwareType: 'Mô-đun Wi-Fi ESP32' }
  ],
  'window-sensor': [
    { key: 'doorOpen', label: 'Trạng thái cửa sổ', description: 'Đóng hoặc mở qua cảm biến từ.', hardwareType: 'Công tắc từ Reed Switch' },
    { key: 'motion', label: 'Chuyển động quanh cửa sổ', description: 'Phát hiện người qua cảm biến hồng ngoại PIR.', hardwareType: 'Cảm biến PIR' },
    { key: 'alarm', label: 'Báo động đột nhập', description: 'Trạng thái kích hoạt còi khi mở trong chế độ an ninh.', hardwareType: 'Còi báo động' }
  ],
  'smart-plug': [
    { key: 'relay', label: 'Trạng thái rơ-le', description: 'Kênh đóng/cắt nguồn điện cấp cho tải.', hardwareType: 'Rơ-le cơ điện tử' },
    { key: 'overload', label: 'Cảnh báo quá tải', description: 'Tự động ngắt khi dòng điện vượt ngưỡng.', hardwareType: 'Mạch bảo vệ quá tải' },
    { key: 'fan', label: 'Quạt tản nhiệt', description: 'Trạng thái quạt làm mát phụ trợ.', hardwareType: 'Quạt mini' }
  ],
  'smart-bin': [
    { key: 'distanceCm', label: 'Khoảng cách tới rác', description: 'Khoảng cách đo bằng sóng siêu âm (cm).', hardwareType: 'Cảm biến siêu âm HC-SR04' },
    { key: 'fillPercent', label: 'Mức đầy ước tính', description: 'Tỷ lệ % đầy tính từ khoảng cách đáy thùng.', hardwareType: 'Thuật toán nội suy hình học' },
    { key: 'lidOpen', label: 'Nắp thùng rác', description: 'Trạng thái mở/đóng nắp bằng mô-tơ servo.', hardwareType: 'Động cơ servo' }
  ],
  'smart-speaker': [
    { key: 'command', label: 'Lệnh điều khiển loa', description: 'Lệnh văn bản hoặc âm thanh đã xử lý qua Gateway.', hardwareType: 'Bộ phát âm thanh DAC/I2S' },
    { key: 'result', label: 'Kết quả phát âm thanh', description: 'Trạng thái phát thành công hoặc lỗi.', hardwareType: 'Phần mềm phát thanh' }
  ],
  'ai-nha': [
    { key: 'state', label: 'Trạng thái trợ lý', description: 'Đang khởi động, đang nghe hay đang phát tiếng. Không lưu nội dung câu nói.', hardwareType: 'ESP32-S3 + mic INMP441' },
    { key: 'noiseFloor', label: 'Mức ồn nền', description: 'Một con số mức ồn trung bình của micro, không phải bản ghi âm.', hardwareType: 'Micro I2S INMP441' },
    { key: 'wifiRssi', label: 'Tín hiệu Wi-Fi (dBm)', description: 'Cường độ sóng Wi-Fi của mạch.', hardwareType: 'Mô-đun Wi-Fi ESP32-S3' }
  ],
  fan: [
    { key: 'on', label: 'Quạt đang chạy', description: 'Trạng thái rơ-le cấp điện cho quạt.', hardwareType: 'Rơ-le' },
    { key: 'mode', label: 'Chế độ', description: 'Tự động theo cảm biến bếp, hoặc bật/tắt tay.', hardwareType: 'Phần mềm ESP32' },
    { key: 'reason', label: 'Lý do bật/tắt', description: 'Ví dụ có gas hoặc nhiệt độ cao, lấy từ cảm biến bếp.', hardwareType: 'Phần mềm ESP32' }
  ],
  lights: [
    { key: 'rooms', label: 'Trạng thái đèn từng khu', description: 'Đèn của 5 khu vực đang sáng hay tắt.', hardwareType: 'Đầu ra GPIO ESP32' },
    { key: 'wifiRssi', label: 'Tín hiệu Wi-Fi (dBm)', description: 'Cường độ sóng Wi-Fi của mạch.', hardwareType: 'Mô-đun Wi-Fi ESP32' }
  ]
});

export const WHAT_IS_NOT_COLLECTED = Object.freeze([
  'Hình ảnh hoặc video (Không có camera trên thiết bị)',
  'Âm thanh nghe lén hoặc ghi âm liên tục (Không lưu luồng micro)',
  'Vị trí địa lý GPS chính xác (Không có chip GPS)',
  'Dữ liệu sinh trắc học vân tay gốc (Chỉ lưu mã định danh nội bộ trên chip cảm biến)'
]);

/**
 * Trả về báo cáo tóm tắt quyền riêng tư minh bạch cho một thiết bị
 */
export async function getDevicePrivacySummary(device, currentUserId) {
  const isOwner = hasDeviceControl(device, currentUserId);
  const isViewer = hasDeviceView(device, currentUserId);

  if (!isViewer && !isOwner) {
    return null;
  }

  // 1. Dữ liệu thu thập thực tế
  const catalog = DETAILED_DATA_CATALOG[device.deviceId] || [];

  // 2. Danh sách người có quyền xem
  let viewers = [];
  if (isOwner) {
    const users = await User.find({ _id: { $in: device.viewerUserIds || [] } })
      .select('name email')
      .lean();
    viewers = users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: 'viewer',
      scope: 'Chỉ xem dữ liệu trực tiếp và lịch sử trong lần sở hữu này',
      expiresAt: null
    }));
  } else {
    // Nếu là Viewer, chỉ thấy quyền của chính mình, KHÔNG thấy danh sách/email người khác
    viewers = [
      {
        role: 'viewer',
        myAccess: true,
        scope: 'Bạn có quyền xem trực tiếp và lịch sử telemetry thuộc lần sở hữu hiện tại',
        canManage: false
      }
    ];
  }

  // 3. Chính sách lưu trữ dữ liệu thực tế
  const currentUser = await User.findById(currentUserId).select('settings.privacy.retentionDays').lean();
  const notifDays = currentUser?.settings?.privacy?.retentionDays || 30;

  const retentionPolicy = {
    telemetryHistory: {
      days: 30,
      description: 'Lưu trữ tối đa 30 ngày trong bảng dữ liệu quan sát hệ thống (DeviceObservation), tự động xóa bằng MongoDB TTL Index.',
      enDescription: 'Retained for 30 days in system observations, automatically purged by MongoDB TTL Index.'
    },
    notifications: {
      days: notifDays,
      description: `Hộp thư thông báo lưu ${notifDays} ngày theo tùy chọn quyền riêng tư cá nhân của bạn (hỗ trợ 7 / 30 / 90 ngày).`,
      enDescription: `Notifications retained for ${notifDays} days per your personal privacy setting.`
    },
    gatewayCache: {
      seconds: 15,
      description: 'Dữ liệu trực tiếp tức thời trong RAM của Gateway chỉ tồn tại dưới 15 giây, sau 15 giây nếu không có bản tin mới sẽ chuyển sang Ngoại tuyến.',
      enDescription: 'Live gateway RAM cache expires in 15 seconds; marked offline if no fresh ping.'
    }
  };

  return {
    deviceId: device.deviceId,
    code: device.code,
    customName: device.customName,
    access: isOwner ? 'owner' : 'viewer',
    collectionEnabled: device.collectionEnabled !== false,
    collectedData: catalog,
    notCollected: WHAT_IS_NOT_COLLECTED,
    viewers,
    retentionPolicy,
    ownerInfo: isOwner ? 'Bạn là chủ sở hữu thiết bị này' : 'Thiết bị được chia sẻ bởi chủ sở hữu'
  };
}
