import { useLiveDevices } from '../../context/LiveDeviceContext.jsx';

function relayIsOn(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toUpperCase() === 'ON';
  return null;
}

// Read the authenticated backend snapshot; do not join a public MQTT topic.
export function useSmartPlugMQTT({ enabled = true } = {}) {
  const { devices, error } = useLiveDevices();
  const device = devices.find((entry) => entry.id === 'smart-plug');
  const available = enabled && device?.collectionEnabled !== false;
  const isDeviceOnline = Boolean(available && device?.fresh);
  const data = isDeviceOnline ? device.data : null;

  return {
    isMqttConnected: Boolean(available && !error && device?.brokerConnected),
    isDeviceOnline,
    relayState: relayIsOn(data?.relay ?? data?.light),
    fanState: relayIsOn(data?.fan),
    isRoomDark: null,
    isAutoMode: typeof (data?.auto_mode ?? data?.auto) === 'boolean'
      ? (data.auto_mode ?? data.auto) : false,
    deviceIp: '',
    lastSeen: device?.ageSeconds == null ? null : new Date(Date.now() - device.ageSeconds * 1000),
    isPublicPublishLocked: true,
    hasPublicTelemetry: false,
    isPublicSourceUnauthenticated: false,
    isPhysicalHardwareVerified: false,
    publishRelayCommand: () => false,
    publishFanCommand: () => false,
    publishAutoCommand: () => false
  };
}
