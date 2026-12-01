/**
 * Regex và hàm kiểm tra tính hợp lệ của EAS / Expo Project ID (định dạng UUID v4).
 * Được tách biệt khỏi native module để có thể dùng và test trong cả môi trường Node và Mobile.
 */
export const EAS_PROJECT_ID_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Kiểm tra mã Expo / EAS Project ID có đúng định dạng UUID hay không
 * @param {string} projectId
 * @returns {boolean}
 */
export function isValidExpoProjectId(projectId) {
  if (!projectId || typeof projectId !== 'string') return false;
  return EAS_PROJECT_ID_UUID_REGEX.test(projectId.trim());
}
