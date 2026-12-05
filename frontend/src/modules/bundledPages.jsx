/**
 * Trang gộp nhiều ESP thành một mục hiển thị (xem utils/deviceBundles.js).
 */
import SmartSpeakerModule from './smart-speaker/index.jsx';
import EnvironmentSensorModule from './environment-sensor/index.jsx';
import { AiNhaModule, FanModule } from './home-controls/index.jsx';
import BundledDevicePage from '../shared/components/BundledDevicePage.jsx';

/** Trợ lý AI: AI Nhà + loa thông minh. */
export function AiAssistantPage() {
  return <BundledDevicePage primary={AiNhaModule} members={[{ id: 'smart-speaker', Component: SmartSpeakerModule }]} />;
}

/** Nhà bếp: cảm biến môi trường + quạt bếp. */
export function KitchenPage() {
  return <BundledDevicePage primary={EnvironmentSensorModule} members={[{ id: 'fan', Component: FanModule }]} />;
}
