const LEVELS = { WARMUP: 0, SAFE: 1, WARNING: 2, DANGER: 3 };

export function getEnvironmentStatus(live) {
  if (!live?.fresh || !live?.brokerConnected) {
    return { code: 'UNKNOWN', text: 'Không có dữ liệu mới', color: '#64748b' };
  }

  const data = live.data;
  if (!data) {
    return { code: 'UNKNOWN', text: 'Chưa xác định', color: '#64748b' };
  }

  const numericLevel = Number.isInteger(data.alertLevel) && data.alertLevel >= 0 && data.alertLevel <= 3
    ? data.alertLevel : null;
  const textLevel = typeof data.alertLevelText === 'string'
    ? LEVELS[data.alertLevelText.toUpperCase()] : undefined;
  const level = numericLevel === null ? textLevel : textLevel === undefined
    ? numericLevel : Math.max(numericLevel, textLevel);

  if (level === 3) return { code: 'DANGER', text: 'Gas nguy hiểm', color: '#dc2626' };
  if (level === 2) return { code: 'WARNING', text: 'Cảnh báo gas', color: '#d97706' };
  if (data.buzzerOn) return { code: 'WARNING', text: 'Còi đang bật', color: '#d97706' };
  if (data.isWarmingUp || numericLevel === 0 || textLevel === 0) return { code: 'WARMUP', text: 'Đang làm nóng', color: '#64748b' };
  if (data.sensorOk === false) return { code: 'UNKNOWN', text: 'Lỗi cảm biến', color: '#64748b' };
  if (level === 1) return { code: 'SAFE', text: 'An toàn', color: '#059669' };
  return { code: 'UNKNOWN', text: 'Chưa xác định', color: '#64748b' };
}
