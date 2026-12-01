/**
 * Thuật toán xác định trạng thái Hub Trung tâm thống nhất cho Web và Mobile
 *
 * Các trạng thái chuẩn hóa:
 * - 'connecting': Request đầu tiên đang tải và chưa có dữ liệu thiết bị.
 * - 'unreachable': API/Gateway không truy cập được hoặc request gặp lỗi.
 * - 'not_connected': Chưa từng có dữ liệu hoặc không có thiết bị nào trong tài khoản.
 * - 'online': Gateway/broker phản hồi VÀ có ít nhất một telemetry tươi (fresh < 15s).
 * - 'stale': Toàn bộ telemetry đã quá hạn (stale >= 15s), Gateway/broker có thể còn hoặc mất kết nối.
 *
 * Tuyệt đối không dùng brokerConnected === true một mình để kết luận Online.
 */

export function deriveHubStatus(devices = [], loading = false, error = false) {
  // 1. Đang tải lần đầu và chưa có dữ liệu thiết bị
  if (loading && (!devices || devices.length === 0)) {
    return {
      status: 'connecting',
      isOnline: false,
      isStale: false,
      freshCount: 0,
      staleCount: 0,
      totalCount: 0,
      minAgeSeconds: null
    };
  }

  // 2. Lỗi kết nối mạng hoặc lỗi API Gateway
  if (error) {
    return {
      status: 'unreachable',
      isOnline: false,
      isStale: false,
      freshCount: 0,
      staleCount: 0,
      totalCount: devices?.length || 0,
      minAgeSeconds: null
    };
  }

  // 3. Danh sách thiết bị rỗng (chưa từng nhận dữ liệu)
  if (!devices || devices.length === 0) {
    return {
      status: 'not_connected',
      isOnline: false,
      isStale: false,
      freshCount: 0,
      staleCount: 0,
      totalCount: 0,
      minAgeSeconds: null
    };
  }

  const totalCount = devices.length;

  // Lọc các thiết bị có telemetry tươi (fresh: true, ageSeconds < 15s)
  const freshDevices = devices.filter(d => Boolean(d && d.fresh));
  const freshCount = freshDevices.length;
  const staleCount = totalCount - freshCount;

  // Tính tuổi nhỏ nhất của telemetry trong số các thiết bị có dữ liệu
  const validAges = devices
    .map(d => (typeof d?.ageSeconds === 'number' && Number.isFinite(d.ageSeconds) ? d.ageSeconds : null))
    .filter(age => age !== null);
  const minAgeSeconds = validAges.length > 0 ? Math.min(...validAges) : null;

  // 4. Trực tuyến (Online): Có ít nhất một thiết bị gửi telemetry tươi
  if (freshCount > 0) {
    return {
      status: 'online',
      isOnline: true,
      isStale: staleCount > 0,
      freshCount,
      staleCount,
      totalCount,
      minAgeSeconds
    };
  }

  // 5. Dữ liệu cũ (Stale): Toàn bộ telemetry đều đã ngừng cập nhật
  return {
    status: 'stale',
    isOnline: false,
    isStale: true,
    freshCount: 0,
    staleCount,
    totalCount,
    minAgeSeconds
  };
}
