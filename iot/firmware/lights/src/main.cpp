// DEN 5 KHU VUC - MQTT
// Lenh (home/lights/command):
//   ROOM:<so khu>:<0|1>   vi du ROOM:0:1 bat phong khach (so khu tinh tu 0)
//   ALL:<0|1>             bat / tat tat ca
#include <Arduino.h>
#include <WiFi.h>
#include "config.h"
#include "mqtt_wifi.h"

static void applyRoom(int i, bool on) {
  Room &r = ROOMS[i];
  r.on = on;
  int level = (on == LIGHT_ACTIVE_HIGH) ? HIGH : LOW;
  digitalWrite(r.pinA, level);
  digitalWrite(r.pinB, level);
  Serial.printf("[DEN] %s (GPIO %d & %d) -> %s\n", r.name, r.pinA, r.pinB, on ? "BAT" : "TAT");
}

static void sendTelemetry() {
  String js = "{\"deviceId\":\"lights\",\"uptimeMs\":";
  js += millis();
  js += ",\"wifiRssi\":";
  js += net::rssi();
  js += ",\"rooms\":[";
  for (int i = 0; i < ROOM_COUNT; i++) {
    const Room &r = ROOMS[i];
    if (i) js += ',';
    js += "{\"index\":"; js += i;
    js += ",\"id\":\""; js += r.id;
    js += "\",\"name\":\""; js += r.name;
    js += "\",\"pins\":["; js += r.pinA; js += ','; js += r.pinB;
    js += "],\"on\":"; js += r.on ? "true" : "false";
    js += '}';
  }
  js += "]}";
  net::publish(T_TELEMETRY, js.c_str());
}

static void onCommand(const String &cmd) {
  Serial.printf("[MQTT] Lenh: %s\n", cmd.c_str());
  int room, val;
  if (sscanf(cmd.c_str(), "ROOM:%d:%d", &room, &val) == 2 && room >= 0 && room < ROOM_COUNT) {
    applyRoom(room, val != 0);
  } else if (sscanf(cmd.c_str(), "ALL:%d", &val) == 1) {
    for (int i = 0; i < ROOM_COUNT; i++) applyRoom(i, val != 0);
  } else {
    Serial.printf("[MQTT] Lenh khong hop le: %s\n", cmd.c_str());
    return;
  }
  sendTelemetry();   // bao trang thai moi ngay
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < ROOM_COUNT; i++) {
    pinMode(ROOMS[i].pinA, OUTPUT);
    pinMode(ROOMS[i].pinB, OUTPUT);
    applyRoom(i, false);   // khoi dong: tat het
  }
  Serial.println("\n=== DEN 5 KHU VUC - MQTT ===");
  Serial.printf("Ket noi Wi-Fi %s", WIFI_SSID);
  if (net::connectWifi(HOSTNAME)) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");
  net::startMqtt(MQTT_CLIENT, T_STATUS, "{\"deviceId\":\"lights\",\"online\":false}");
}

void loop() {
  static bool wasConnected = false;
  if (net::justConnected) {
    net::justConnected = false;
    wasConnected = true;
    net::publish(T_STATUS, "{\"deviceId\":\"lights\",\"online\":true}", true, 1);
    net::subscribe(T_COMMAND);
    Serial.println("[MQTT] Da ket noi broker");
    sendTelemetry();
  }
  if (wasConnected && !net::mqttConnected) { wasConnected = false; Serial.println("[MQTT] Mat ket noi, dang thu lai..."); }

  static uint32_t lastTele = 0;
  String topic, data;
  while (net::takeMessage(topic, data)) {
    if (topic == T_COMMAND) {
      data.trim();
      onCommand(data);
      lastTele = millis();
    }
  }

  if (WiFi.status() != WL_CONNECTED) { static uint32_t t; if (millis() - t > 10000) { t = millis(); WiFi.reconnect(); } }

  if (millis() - lastTele >= TELEMETRY_MS) { lastTele = millis(); sendTelemetry(); }
  delay(20);
}
