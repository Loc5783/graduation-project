import { NativeModules, Platform, Vibration } from 'react-native';

const DEFAULT_PATTERN = [0, 500, 150, 500, 150, 500];

export function vibrateAlarm(pattern = DEFAULT_PATTERN, repeat = false) {
  if (Platform.OS === 'web') return;
  const nativeAlarm = NativeModules?.AlarmVibration;
  if (Platform.OS === 'android' && nativeAlarm?.vibratePattern) {
    nativeAlarm.vibratePattern(pattern, Boolean(repeat));
    return;
  }
  Vibration.cancel();
  Vibration.vibrate(pattern, Boolean(repeat));
}

export function cancelAlarmVibration() {
  if (Platform.OS === 'web') return;
  const nativeAlarm = NativeModules?.AlarmVibration;
  if (Platform.OS === 'android' && nativeAlarm?.cancel) {
    nativeAlarm.cancel();
    return;
  }
  Vibration.cancel();
}
