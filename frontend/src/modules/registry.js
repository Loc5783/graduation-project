/**
 * Đăng ký các trang thiết bị.
 * Route và Sidebar lấy thông tin trực tiếp từ registry này.
 *
 * Giao diện hiển thị 6 mục chính (xem utils/deviceBundles.js):
 * Thùng rác (route riêng trong App.jsx), Khóa cửa thông minh, Cửa sổ thông minh,
 * Trợ lý AI (+ loa), Nhà bếp (cảm biến môi trường + quạt), Đèn 5 khu vực.
 * Thiết bị phụ vẫn có route riêng để quản lý quyền riêng tư/chia sẻ của từng ESP.
 * Hẹn giờ thiết bị (smart-plug) đã bỏ khỏi giao diện.
 */
import SmartDoorLockModule from './smart-door-lock/index.jsx';
import SmartSpeakerModule from './smart-speaker/index.jsx';
import WindowSensorModule from './window-sensor/index.jsx';

import smartDoorLockConfig from './smart-door-lock/config.js';
import smartSpeakerConfig from './smart-speaker/config.js';
import windowSensorConfig from './window-sensor/config.js';
import environmentSensorConfig from './environment-sensor/config.js';
import { FanModule, LightsModule } from './home-controls/index.jsx';
import { aiNhaConfig, fanConfig, lightsConfig } from './home-controls/configs.js';
import { AiAssistantPage, KitchenPage } from './bundledPages.jsx';

const entry = (config, Component) => ({
  id: config.id,
  name: config.name,
  owner: config.owner,
  icon: config.icon,
  path: `/devices/${config.id}`,
  config,
  Component
});

export const deviceRegistry = [
  // 5 mục chính (thùng rác khai báo riêng trong App.jsx)
  entry(smartDoorLockConfig, SmartDoorLockModule),
  entry(windowSensorConfig, WindowSensorModule),
  entry(aiNhaConfig, AiAssistantPage),
  entry(environmentSensorConfig, KitchenPage),
  entry(lightsConfig, LightsModule),
  // Thiết bị phụ: chỉ hiện trên thanh bên khi người dùng không có thiết bị chính tương ứng
  entry(smartSpeakerConfig, SmartSpeakerModule),
  entry(fanConfig, FanModule)
];

export const registryMap = deviceRegistry.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

export function getRegistryItem(id) {
  return registryMap[id] || null;
}

export default deviceRegistry;
