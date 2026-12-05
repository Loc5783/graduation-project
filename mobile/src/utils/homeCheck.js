// Cùng quy tắc với web (frontend/src/utils/homeCheck.js): chỉ kết luận khi có quyền đọc
// và có số đo mới thật trong 15 giây.
export const HOME_CHECK_DEVICES = ['window-sensor', 'smart-door-lock', 'environment-sensor'];

export function evaluateHomeCheck(device, reading, loading, error) {
  const unknown = (reason) => ({ group: 'unknown', reason });
  if (device.collectionEnabled === false || reading?.collectionEnabled === false) return unknown('paused');
  if (error) return unknown('gateway');
  if (loading) return unknown('waiting');
  if (reading?.awaitingNewReading) return unknown('waiting');
  if (!reading) return unknown('empty');
  if (!reading.brokerConnected) return unknown('broker');
  if (reading.homeCheckSource === 'offline') return unknown('offline');
  if (reading.homeCheckSource === 'empty') return unknown('empty');
  if (reading.homeCheckSource !== 'sample') return unknown('waiting');
  if (!reading.fresh || !Number.isFinite(reading.ageSeconds) || reading.ageSeconds < 0 || reading.ageSeconds >= 15) return unknown('stale');
  const data = reading.data;
  if (!data) return unknown('missing');
  if (device.id === 'environment-sensor') {
    const expectedLabels = ['WARMUP', 'SAFE', 'WARNING', 'DANGER'];
    if (data.alertLevelText !== undefined && data.alertLevelText !== expectedLabels[data.alertLevel]) return unknown('missing');
    if (data.sensorOk === false) return unknown('missing');
    if (data.isWarmingUp === true || data.alertLevel === 0) return unknown('warmup');
    if (data.isWarmingUp !== false) return unknown('missing');
    if (data.alertLevel === 3) return { group: 'urgent', reason: 'gasDanger' };
    if (data.alertLevel === 2) return { group: 'action', reason: 'gasWarning' };
    if (data.alertLevel === 1) return { group: 'normal', reason: 'gasNormal' };
    return unknown('missing');
  }
  if (data.alarm === true || data.forcedOpen === true || data.tamper === true) return { group: 'urgent', reason: 'alarm' };
  if (typeof data.doorOpen !== 'boolean') return unknown('missing');
  if (data.doorOpen) return { group: 'action', reason: 'open' };
  if (device.id === 'smart-door-lock') return unknown('bolt');
  if (data.alarm !== false) return unknown('missing');
  return { group: 'normal', reason: 'closed' };
}
