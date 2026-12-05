import DevicePage from '../../shared/components/DevicePage.jsx';
import HomeControlPanel from './HomeControlPanel.jsx';
import { aiNhaConfig, fanConfig, lightsConfig } from './configs.js';

export function AiNhaModule() {
  return <DevicePage config={aiNhaConfig} ownerArea={<HomeControlPanel deviceId="ai-nha" />} />;
}

export function FanModule() {
  return <DevicePage config={fanConfig} ownerArea={<HomeControlPanel deviceId="fan" />} />;
}

export function LightsModule() {
  return <DevicePage config={lightsConfig} ownerArea={<HomeControlPanel deviceId="lights" />} />;
}
