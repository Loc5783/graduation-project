export function formatMeasurement(value, en = false) {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(en ? 'en-US' : 'vi-VN', { maximumFractionDigits: 2 }).format(value)
    : '—';
}
