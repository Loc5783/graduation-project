// QUAT BEP TU DONG
// Nghe cam bien bep qua MQTT, tu bat quat khi co gas / nhiet do cao.
// Lenh tay qua home/fan/command: ON | OFF | auto
#include <Arduino.h>
#include <WiFi.h>
#include "config.h"
#include "mqtt_wifi.h"

enum Mode { MODE_AUTO, MODE_ON, MODE_OFF };

static Mode mode = MODE_AUTO;
static bool fanOn = false;
static const char *reason = "khoi dong";
static float temperature = NAN;
static int gasRaw = -1;
static int alertLevel = 0;
static uint32_t lastSensorAt = 0;
static uint32_t alarmEndedAt = 0;
static bool wasAlarm = false;

static void setFan(bool on, const char *why) {
  if (on == fanOn && why == reason) return;
  bool changed = on != fanOn;
  fanOn = on; reason = why;
  digitalWrite(PIN_FAN, (on == FAN_ACTIVE_HIGH) ? HIGH : LOW);
  digitalWrite(PIN_LED, on ? HIGH : LOW);
  if (changed) Serial.printf("[QUAT] %s (%s)\n", on ? "BAT" : "TAT", why);
}

// Doc so sau "key": trong JSON don gian (firmware goc cung tim chuoi kieu nay)
static bool jsonNumber(const String &js, const char *key, float &out) {
  String k = String("\"") + key + "\":";
  int i = js.indexOf(k);
  if (i < 0) return false;
  out = js.substring(i + k.length()).toFloat();
  return true;
}

static void onSensor(const String &js) {
  float v;
  if (jsonNumber(js, "temperature", v)) temperature = v;
  if (jsonNumber(js, "gasRaw", v)) gasRaw = (int)v;
  if (jsonNumber(js, "alertLevel", v)) alertLevel = (int)v;
  lastSensorAt = millis();
}

static void onCommand(String cmd) {
  cmd.trim();
  Serial.printf("[MQTT] Lenh quat: %s\n", cmd.c_str());
  if (cmd.equalsIgnoreCase("ON") || cmd.equalsIgnoreCase("true")) mode = MODE_ON;
  else if (cmd.equalsIgnoreCase("OFF") || cmd.equalsIgnoreCase("false")) mode = MODE_OFF;
  else if (cmd.equalsIgnoreCase("auto")) mode = MODE_AUTO;
}

static void decide() {
  if (mode == MODE_ON)  { setFan(true, "bat tay");  return; }
  if (mode == MODE_OFF) { setFan(false, "tat tay"); return; }

  bool sensorOnline = lastSensorAt && millis() - lastSensorAt < SENSOR_TIMEOUT_MS;
  if (!sensorOnline) {
    setFan(false, net::mqttConnected ? "cho cam bien bep" : "chua ket noi");
    return;
  }
  bool gasAlarm = alertLevel >= ALERT_WARNING_LEVEL;
  bool hot = !isnan(temperature) && temperature >= TEMP_HIGH_C;

  if (gasAlarm && hot)      { setFan(true, "gas + nhiet do cao"); wasAlarm = true; }
  else if (gasAlarm)        { setFan(true, "canh bao gas");       wasAlarm = true; }
  else if (hot)             { setFan(true, "gas + nhiet do cao"); wasAlarm = true; }
  else {
    if (wasAlarm) { wasAlarm = false; alarmEndedAt = millis(); }
    if (alarmEndedAt && millis() - alarmEndedAt < EXTRA_RUN_MS) setFan(true, "chay them cho thoang");
    else { alarmEndedAt = 0; setFan(false, "binh thuong"); }
  }
}

static void sendTelemetry() {
  bool sensorOnline = lastSensorAt && millis() - lastSensorAt < SENSOR_TIMEOUT_MS;
  const char *m = mode == MODE_AUTO ? "auto" : (mode == MODE_ON ? "on" : "off");
  char buf[256];
  snprintf(buf, sizeof(buf),
           "{\"deviceId\":\"fan\",\"on\":%s,\"mode\":\"%s\",\"reason\":\"%s\",\"temperature\":%.1f,"
           "\"gasRaw\":%d,\"sensorOnline\":%s,\"wifiRssi\":%d,\"uptimeMs\":%lu}",
           fanOn ? "true" : "false", m, reason, isnan(temperature) ? 0.0f : temperature, gasRaw,
           sensorOnline ? "true" : "false", net::rssi(), (unsigned long)millis());
  net::publish(T_TELEMETRY, buf);
  if (sensorOnline)
    Serial.printf("[BEP] Gas %d | Nhiet do %.1fC -> Quat %s (%s)\n", gasRaw, temperature, fanOn ? "BAT" : "TAT", reason);
  else
    Serial.printf("[BEP] Chua nghe duoc cam bien bep (MQTT %s) -> Quat %s\n",
                  net::mqttConnected ? "OK" : "OFF", fanOn ? "BAT" : "TAT");
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_FAN, OUTPUT);
  pinMode(PIN_LED, OUTPUT);
  Serial.println("\n=== QUAT BEP TU DONG ===");
  setFan(false, "khoi dong");

  Serial.println("[QUAT] Thu quat 2 giay...");
  setFan(true, "thu quat");
  delay(SELFTEST_MS);
  setFan(false, "cho canh bao");

  Serial.print("Ket noi Wi-Fi");
  if (net::connectWifi(HOSTNAME)) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");
  net::startMqtt(MQTT_CLIENT, T_STATUS, "{\"deviceId\":\"fan\",\"online\":false}");
}

void loop() {
  if (net::justConnected) {
    net::justConnected = false;
    net::publish(T_STATUS, "{\"deviceId\":\"fan\",\"online\":true}", true, 1);
    net::subscribe(T_SENSOR);
    net::subscribe(T_COMMAND);
    Serial.println("[MQTT] Da ket noi, dang nghe cam bien bep");
  }
  String topic, data;
  if (net::takeMessage(topic, data)) {
    if (topic == T_SENSOR) onSensor(data);
    else if (topic == T_COMMAND) onCommand(data);
  }
  if (WiFi.status() != WL_CONNECTED) { static uint32_t t; if (millis() - t > 10000) { t = millis(); WiFi.reconnect(); } }

  decide();
  static uint32_t lastTele = 0;
  if (millis() - lastTele >= TELEMETRY_MS) { lastTele = millis(); sendTelemetry(); }
  delay(50);
}
