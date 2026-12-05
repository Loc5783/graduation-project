/**
 * Gộp thiết bị khi HIỂN THỊ (thanh bên, Tổng quan, trang chi tiết).
 *
 * Backend vẫn quản lý từng ESP riêng (mã ghép nối, chủ sở hữu, lịch sử, chia sẻ), nên ở đây
 * chỉ đổi cách trình bày: thiết bị phụ được hiện bên trong trang của thiết bị chính.
 *
 * - Khóa cửa thông minh = khóa cửa nhà + cảm biến cửa sổ
 * - Trợ lý AI           = AI Nhà + loa thông minh
 * - Nhà bếp             = cảm biến môi trường + quạt bếp
 * - Hẹn giờ thiết bị (smart-plug) bị ẩn khỏi giao diện.
 */
export const DEVICE_BUNDLES = Object.freeze({
  'smart-door-lock': Object.freeze(['window-sensor']),
  'ai-nha': Object.freeze(['smart-speaker']),
  'environment-sensor': Object.freeze(['fan'])
});

export const HIDDEN_DEVICE_IDS = Object.freeze(new Set(['smart-plug']));

/** Thứ tự hiển thị 5 mục chính. */
export const DEVICE_DISPLAY_ORDER = Object.freeze(['smart-bin', 'smart-door-lock', 'ai-nha', 'environment-sensor', 'lights']);

const PRIMARY_OF = Object.freeze(Object.fromEntries(
  Object.entries(DEVICE_BUNDLES).flatMap(([primary, members]) => members.map((id) => [id, primary]))
));

export function getBundlePrimary(deviceId) {
  return PRIMARY_OF[deviceId] || null;
}

export function getBundleMembers(deviceId) {
  return DEVICE_BUNDLES[deviceId] || [];
}

function orderIndex(id) {
  const index = DEVICE_DISPLAY_ORDER.indexOf(id);
  return index === -1 ? DEVICE_DISPLAY_ORDER.length : index;
}

/**
 * Rút gọn danh sách thiết bị (mỗi phần tử có `id`, `access`) thành các mục hiển thị:
 * bỏ thiết bị bị ẩn, bỏ thiết bị phụ khi người dùng đã có thiết bị chính với cùng quyền
 * (nếu chỉ có thiết bị phụ thì vẫn hiện riêng để không mất quyền truy cập).
 */
export function bundleDeviceList(devices = []) {
  const list = (Array.isArray(devices) ? devices : []).filter((d) => d && !HIDDEN_DEVICE_IDS.has(d.id));
  const accessOf = new Map(list.map((d) => [d.id, d.access]));
  return list
    .filter((d) => {
      const primary = getBundlePrimary(d.id);
      return !primary || accessOf.get(primary) !== d.access;
    })
    .sort((a, b) => orderIndex(a.id) - orderIndex(b.id));
}

/** Danh sách id thiết bị thật nằm sau các mục hiển thị (để lọc số đo trực tiếp). */
export function expandBundleIds(ids = []) {
  return [...new Set(ids.flatMap((id) => [id, ...getBundleMembers(id)]))];
}
