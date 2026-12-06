/**
 * Cấu hình 3 thiết bị của firmware mới (esp-firmware/): AI Nhà, Quạt bếp, Đèn 5 khu vực.
 * Dữ liệu đọc từ /api/live-devices, lệnh gửi qua POST /api/live-devices/:id/command
 * (backend kiểm tra quyền chủ sở hữu và danh sách lệnh cho phép).
 */
export const aiNhaConfig = {
  id: 'ai-nha',
  name: 'Trợ lý Jack',
  nameEn: 'Jack Assistant',
  owner: 'Hệ thống IoT',
  icon: 'speaker',
  description: 'Micro trình duyệt nhận lệnh, loa ESP32-S3 phát lời đáp của Jack. Web chỉ hiện trạng thái, không lưu nội dung câu nói.',
  mqtt: { status: 'home/ai-nha/status', telemetry: 'home/ai-nha/telemetry', command: 'home/ai-nha/command' }
};

export const fanConfig = {
  id: 'fan',
  name: 'Quạt bếp',
  nameEn: 'Kitchen Fan',
  owner: 'Hệ thống IoT',
  icon: 'fan',
  description: 'Quạt hút qua rơ-le, tự bật khi cảm biến bếp báo gas hoặc nhiệt độ cao, có thể bật/tắt tay.',
  mqtt: { status: 'home/fan/status', telemetry: 'home/fan/telemetry', command: 'home/fan/command' }
};

export const lightsConfig = {
  id: 'lights',
  name: 'Đèn 5 khu vực',
  nameEn: 'Lights (5 zones)',
  owner: 'Hệ thống IoT',
  icon: 'light',
  description: 'Mỗi khu vực 2 đèn: phòng khách, bếp, cầu thang, phòng học, phòng ngủ.',
  mqtt: { status: 'home/lights/status', telemetry: 'home/lights/telemetry', command: 'home/lights/command' }
};
