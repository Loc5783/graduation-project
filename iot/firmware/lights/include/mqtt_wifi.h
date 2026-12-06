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

// Lenh nhan duoc tu MQTT duoc chuyen sang loop() qua hang doi vong (nhieu lenh lien tiep
// - vi du gat nhanh nhieu cong tac - khong bi mat lenh).
static const int RX_SLOTS = 8;
struct RxMsg { char topic[96]; char data[512]; };
static RxMsg rxQueue[RX_SLOTS];
static volatile uint8_t rxHead = 0, rxTail = 0;   // head: task MQTT ghi, tail: loop() doc
static portMUX_TYPE rxMux = portMUX_INITIALIZER_UNLOCKED;

static void onEvent(void *, esp_event_base_t, int32_t id, void *data) {
  auto *e = static_cast<esp_mqtt_event_handle_t>(data);
  switch (id) {
    case MQTT_EVENT_CONNECTED: mqttConnected = true; justConnected = true; break;
    case MQTT_EVENT_DISCONNECTED: mqttConnected = false; break;
    case MQTT_EVENT_DATA: {
      if (e->topic_len >= (int)sizeof(RxMsg::topic) || e->data_len >= (int)sizeof(RxMsg::data)) break;
      if (e->current_data_offset != 0 || e->data_len != e->total_data_len) break;  // bo tin bi chia manh
      portENTER_CRITICAL(&rxMux);
      uint8_t next = (rxHead + 1) % RX_SLOTS;
      if (next != rxTail) {   // day hang doi thi bo tin moi nhat
        RxMsg &m = rxQueue[rxHead];
        memcpy(m.topic, e->topic, e->topic_len); m.topic[e->topic_len] = 0;
        memcpy(m.data, e->data, e->data_len);    m.data[e->data_len] = 0;
        rxHead = next;
      }
      portEXIT_CRITICAL(&rxMux);
      break;
    }
    default: break;
  }
}

// Ket noi Wi-Fi, in dau "." giong firmware goc. Tra ve true neu da co Wi-Fi.
inline bool connectWifi(const char *hostname, uint32_t timeoutMs = 15000) {
  WiFi.persistent(false);
  WiFi.disconnect(true, true);
  delay(200);
  WiFi.mode(WIFI_STA);
  WiFi.setHostname(hostname);
  // Tat che do tiet kiem dien Wi-Fi: mac dinh ESP32 ngu giua cac beacon nen lenh MQTT
  // den tre 100-300 ms (doi khi hon). Thiet bi cam dien nen uu tien phan hoi nhanh.
  WiFi.setSleep(false);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  uint32_t t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < timeoutMs) { delay(500); Serial.print('.'); }
  Serial.println();
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("[WiFi] Ket noi that bai, status=%d\n", (int)WiFi.status());
  }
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
  cfg.reconnect_timeout_ms = 2000;   // mac dinh 10 s: mat ket noi thi thu lai nhanh hon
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
  if (rxTail == rxHead) return false;
  portENTER_CRITICAL(&rxMux);
  RxMsg m = rxQueue[rxTail];
  rxTail = (rxTail + 1) % RX_SLOTS;
  portEXIT_CRITICAL(&rxMux);
  topic = m.topic; data = m.data;
  return true;
}

inline int rssi() { return WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0; }

}  // namespace net
