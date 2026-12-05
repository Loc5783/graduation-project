import smartBinConfig from './config.js';
import DevicePage from '../../shared/components/DevicePage.jsx';
import SmartBinDashboard from './SmartBinDashboard.jsx';
import HomeControlPanel from '../home-controls/HomeControlPanel.jsx';

export default function SmartBinModule() {
  return (
    <DevicePage
      config={smartBinConfig}
      ownerArea={<><HomeControlPanel deviceId="smart-bin" /><SmartBinDashboard /></>}
      hideDescription={true}
    />
  );
}
