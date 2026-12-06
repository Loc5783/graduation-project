export const JEX_AUDIO_KEYS = Object.freeze([
  'ready', 'unknown', 'choose-door', 'denied', 'offline', 'sent',
  'house-home', 'house-away', 'house-sleep', 'window-open', 'window-close',
  'door-unlock', 'door-lock', 'lights-on', 'lights-off',
  'fan-on', 'fan-off', 'fan-auto'
]);

const defaultBaseUrl = 'http://192.168.137.1:5000/api/ai-assistant/audio';

export function jexAudioUrl(key) {
  if (!JEX_AUDIO_KEYS.includes(key)) throw new Error('Unknown Jex audio key');
  const baseUrl = (process.env.JEX_AUDIO_BASE_URL || defaultBaseUrl).replace(/\/$/, '');
  return `${baseUrl}/${key}`;
}
