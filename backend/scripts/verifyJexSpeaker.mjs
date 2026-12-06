import dotenv from 'dotenv';
import mqtt from 'mqtt';

dotenv.config();
const { jexAudioUrl } = await import('../src/services/jexAudio.js');
const url = jexAudioUrl('ready');
const client = mqtt.connect(process.env.MQTT_URL || 'mqtt://127.0.0.1:1883', {
  username: process.env.MQTT_USERNAME || undefined,
  password: process.env.MQTT_PASSWORD || undefined,
  connectTimeout: 5000,
  reconnectPeriod: 0
});

let done = false;
function finish(message, code) {
  if (done) return;
  done = true;
  console.log(message);
  client.end(true, () => process.exit(code));
  setTimeout(() => process.exit(code), 1000).unref();
}

client.on('connect', () => {
  client.subscribe(['home/ai-nha/status', 'home/ai-nha/telemetry'], { qos: 1 }, (error) => {
    if (error) return finish('MQTT subscribe failed', 1);
    client.publish('home/ai-nha/command', url, { qos: 1 }, (publishError) => {
      if (publishError) finish('MQTT publish failed', 1);
      else console.log('Published Jex ready speech URL to speaker');
    });
  });
});
client.on('message', (topic, buffer) => {
  try {
    const payload = JSON.parse(buffer.toString());
    if (topic.endsWith('/status')) console.log(`Speaker status: ${payload.online}`);
    if (topic.endsWith('/telemetry') && payload.lastText === url) {
      finish(`ESP acknowledged speech URL; state=${payload.state}; uptimeMs=${payload.uptimeMs}`, 0);
    }
  } catch { /* ignore malformed telemetry */ }
});
client.on('error', (error) => finish(`MQTT error: ${error.code || 'UNKNOWN'}`, 1));
setTimeout(() => finish('ESP did not acknowledge speech URL within 12 seconds', 2), 12000).unref();
