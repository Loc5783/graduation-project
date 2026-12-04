// Tien ich dung chung: ket noi Wi-Fi + MQTT (esp-mqtt co san trong Arduino-ESP32 2.0.x).
// Firmware goc dung esp-mqtt voi URI "mqtt://192.168.137.1:1883" (doc duoc tu ban dump).
#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include "mqtt_client.h"

// Ten / mat khau Wi-Fi dat trong include/secrets.h (gitignored), chep tu secrets.example.h
#if __has_include("secrets.h")
#include "secrets.h"
#endif

#ifndef WIFI_SSID
#define WIFI_SSID "YOUR_WIFI_SSID"
#endif
#ifndef WIFI_PASS
#define WIFI_PASS "YOUR_WIFI_PASSWORD"
#endif
#ifndef MQTT_URI
#define MQTT_URI "mqtt://192.168.137.1:1883"
#endif

namespace net {

static esp_mqtt_client_handle_t client = nullptr;
static volatile bool mqttConnected = false;
static volatile bool justConnected = false;

// Lenh nhan duoc tu MQTT duoc chuyen sang loop() qua bo dem nay
static char rxTopic[96];
static char rxData[512];
static volatile bool rxReady = false;

static void onEvent(void *, esp_event_base_t, int32_t id, void *data) {
  auto *e = static_cast<esp_mqtt_event_handle_t>(data);
  switch (id) {
    case MQTT_EVENT_CONNECTED: mqttConnected = true; justConnected = true; break;
    case MQTT_EVENT_DISCONNECTED: mqttConnected = false; break;
    case MQTT_EVENT_DATA:
      if (!rxReady && e->topic_len < (int)sizeof(rxTopic) && e->data_len < (int)sizeof(rxData)) {
        memcpy(rxTopic, e->topic, e->topic_len); rxTopic[e->topic_len] = 0;
        memcpy(rxData, e->data, e->data_len);    rxData[e->data_len] = 0;
        rxReady = true;
      }
      break;
    default: break;
  }
}

// Ket noi Wi-Fi, in dau "." giong firmware goc. Tra ve true neu da co Wi-Fi.
inline bool connectWifi(const char *hostname, uint32_t timeoutMs = 15000) {
  WiFi.mode(WIFI_STA);
  WiFi.setHostname(hostname);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < timeoutMs) { delay(500); Serial.print('.'); }
  Serial.println();
  return WiFi.status() == WL_CONNECTED;
}

inline void startMqtt(const char *clientId, const char *lwtTopic, const char *lwtMsg) {
  esp_mqtt_client_config_t cfg = {};
  cfg.uri = MQTT_URI;
  cfg.client_id = clientId;
  cfg.lwt_topic = lwtTopic;
  cfg.lwt_msg = lwtMsg;
  cfg.lwt_qos = 1;
  cfg.lwt_retain = 1;
  cfg.keepalive = 15;
  client = esp_mqtt_client_init(&cfg);
  esp_mqtt_client_register_event(client, MQTT_EVENT_ANY, onEvent, nullptr);
  esp_mqtt_client_start(client);   // esp-mqtt tu ket noi lai khi mat mang
}

inline bool publish(const char *topic, const char *payload, bool retain = false, int qos = 0) {
  if (!client || !mqttConnected) return false;
  return esp_mqtt_client_publish(client, topic, payload, 0, qos, retain) >= 0;
}

inline void subscribe(const char *topic) { if (client) esp_mqtt_client_subscribe(client, topic, 1); }

// Goi trong loop(): tra ve true khi co tin nhan moi (topic/data o rxTopic/rxData)
inline bool takeMessage(String &topic, String &data) {
  if (!rxReady) return false;
  topic = rxTopic; data = rxData; rxReady = false;
  return true;
}

inline int rssi() { return WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0; }

}  // namespace net
