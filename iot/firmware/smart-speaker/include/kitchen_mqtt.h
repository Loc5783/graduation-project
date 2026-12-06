// Ket noi MQTT thu hai cho cam bien bep chay chung tren ESP AI Nha.
// Moi ket noi MQTT chi co 1 LWT; tach rieng de broker tu bao home/environment-sensor/status
// online:false khi board mat dien, giong luc cam bien bep con board rieng.
// Cung URI va cach cau hinh voi mqtt_wifi.h (namespace net cua AI Nha). Cam bien bep chi gui, khong nghe.
// Chi include trong src/kitchen_sensor.cpp.
#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include "mqtt_client.h"

#if __has_include("secrets.h")
#include "secrets.h"
#endif

#ifndef MQTT_URI
#define MQTT_URI "mqtt://192.168.137.1:1883"
#endif

namespace knet {

static esp_mqtt_client_handle_t client = nullptr;
static volatile bool mqttConnected = false;
static volatile bool justConnected = false;

static void onEvent(void *, esp_event_base_t, int32_t id, void *) {
  if (id == MQTT_EVENT_CONNECTED) { mqttConnected = true; justConnected = true; }
  else if (id == MQTT_EVENT_DISCONNECTED) mqttConnected = false;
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
  cfg.reconnect_timeout_ms = 2000;
  client = esp_mqtt_client_init(&cfg);
  esp_mqtt_client_register_event(client, MQTT_EVENT_ANY, onEvent, nullptr);
  esp_mqtt_client_start(client);   // esp-mqtt tu ket noi lai khi mat mang
}

inline bool publish(const char *topic, const char *payload, bool retain = false, int qos = 0) {
  if (!client || !mqttConnected) return false;
  return esp_mqtt_client_publish(client, topic, payload, 0, qos, retain) >= 0;
}

inline int rssi() { return WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0; }

}  // namespace knet
