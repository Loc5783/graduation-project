import smartDoorLockConfig from './config.js';
import DevicePage from '../../shared/components/DevicePage.jsx';
import DoorLockDashboard from './DoorLockDashboard.jsx';
import HomeControlPanel from '../home-controls/HomeControlPanel.jsx';

export default function SmartDoorLockModule() {
  return (
    <DevicePage
      config={smartDoorLockConfig}
      ownerArea={<><HomeControlPanel deviceId="smart-door-lock" /><DoorLockDashboard /></>}
      hideDescription={true}
    />
  );
}
