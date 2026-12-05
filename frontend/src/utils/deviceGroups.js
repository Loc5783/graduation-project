import { deviceConfigs } from '../modules/configs.js';
import { aiNhaConfig, fanConfig, lightsConfig } from '../modules/home-controls/configs.js';

const ALL_CONFIGS = [...deviceConfigs, aiNhaConfig, fanConfig, lightsConfig];

export const SMART_BIN_METADATA = Object.freeze({
  id: 'smart-bin',
  path: '/devices/smart-bin',
  name: 'Thùng rác thông minh',
  owner: 'ESP32'
});

/**
 * Phân nhóm danh sách thiết bị theo quyền Owner / Viewer.
 */
export function partitionDevicesByAccess(devices = []) {
  const list = Array.isArray(devices) ? devices : [];
  return {
    ownedDevices: list.filter((device) => device?.access === 'owner'),
    sharedDevices: list.filter((device) => device?.access === 'viewer')
  };
}

/**
 * Chuẩn hóa metadata hiển thị cho một deviceId từ danh sách cấu hình chung.
 */
export function getDeviceMetadata(id, configs = ALL_CONFIGS) {
  if (id === 'smart-bin') return SMART_BIN_METADATA;
  return configs.find((c) => c.id === id) || { id, name: id, owner: '' };
}
