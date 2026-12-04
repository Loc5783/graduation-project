// CUA SO THONG MINH
// MC-38 bao cua so dong/mo, servo mo/dong theo lenh MQTT: open | close
#include <Arduino.h>
#include <WiFi.h>
#include "config.h"
#include "mqtt_wifi.h"

static bool windowOpen = true;
static const char *servoState = "idle";
static bool closeFailed = false;
static bool alarmOn = false;
static char alertText[64] = "";
static uint32_t closeCmdAt = 0;

static const char *mcText(bool open) { return open ? "CHUA DONG (2 nua tach xa)" : "DA DONG"; }

static void servoPulse(uint32_t us) {
  uint32_t duty = (uint32_t)((uint64_t)us * ((1UL << SERVO_BITS) - 1) / 20000UL);
  ledcWrite(SERVO_CHANNEL, duty);
  delay(SERVO_HOLD_MS);
  ledcWrite(SERVO_CHANNEL, 0);   // nha servo cho do nong / do run
}

static void sendAlert(const char *code, const char *text) {
  strncpy(alertText, text, sizeof(alertText) - 1);
  Serial.printf("[CANH BAO] %s - %s\n", code, text);
  char buf[192];
  snprintf(buf, sizeof(buf), "{\"deviceId\":\"window-sensor\",\"kind\":\"alert\",\"code\":\"%s\",\"text\":\"%s\",\"uptimeMs\":%lu}",
           code, text, (unsigned long)millis());
  net::publish(T_ALERT, buf, false, 1);
}

static void sendTelemetry() {
  char buf[320];
  snprintf(buf, sizeof(buf),
           "{\"deviceId\":\"window-sensor\",\"doorOpen\":%s,\"windowOpen\":%s,\"motion\":false,\"alarm\":%s,"
           "\"servo\":\"%s\",\"closeFailed\":%s,\"alertText\":\"%s\",\"wifiRssi\":%d,\"uptimeMs\":%lu}",
           windowOpen ? "true" : "false", windowOpen ? "true" : "false", alarmOn ? "true" : "false", servoState,
           closeFailed ? "true" : "false", alertText, net::rssi(), (unsigned long)millis());
  net::publish(T_TELEMETRY, buf);
}

static void openWindow() {
  Serial.println("[CUA SO] Dang mo...");
  servoState = "open";
  closeCmdAt = 0; closeFailed = false; alarmOn = false;
  servoPulse(SERVO_OPEN_US);
}

static void closeWindow() {
  Serial.println("[CUA SO] Dang dong...");
  servoState = "close";
  closeFailed = false;
  servoPulse(SERVO_CLOSE_US);
  closeCmdAt = millis();
}

static void readSensor() {
  static bool last = windowOpen;
  static uint32_t changedAt = 0;
  bool now = digitalRead(PIN_MC38) == HIGH;   // HIGH (keo len) = 2 nua tach xa = dang mo
  if (now != last) { last = now; changedAt = millis(); }
  if (now != windowOpen && millis() - changedAt > DEBOUNCE_MS) {
    windowOpen = now;
    Serial.printf("[MC-38] %s\n", mcText(windowOpen));
    if (windowOpen) sendAlert("WINDOW_NOT_CLOSED", "Cua so chua dong");
    else { closeFailed = false; alarmOn = false; closeCmdAt = 0; sendAlert("WINDOW_CLOSED", "Cua so da dong"); }
    sendTelemetry();
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_MC38, INPUT_PULLUP);
  ledcSetup(SERVO_CHANNEL, SERVO_FREQ, SERVO_BITS);
  ledcAttachPin(PIN_SERVO, SERVO_CHANNEL);
  ledcWrite(SERVO_CHANNEL, 0);
  windowOpen = digitalRead(PIN_MC38) == HIGH;
  Serial.println("\n=== CUA SO THONG MINH ===");
  Serial.printf("[MC-38] Luc khoi dong: %s\n", mcText(windowOpen));

  Serial.print("Ket noi Wi-Fi");
  if (net::connectWifi(HOSTNAME)) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");
  net::startMqtt(MQTT_CLIENT, T_STATUS, "{\"deviceId\":\"window-sensor\",\"online\":false}");
}

void loop() {
  if (net::justConnected) {
    net::justConnected = false;
    net::publish(T_STATUS, "{\"deviceId\":\"window-sensor\",\"online\":true}", true, 1);
    net::subscribe(T_COMMAND);
    Serial.println("[MQTT] Da ket noi");
    sendTelemetry();
  }
  String topic, data;
  if (net::takeMessage(topic, data) && topic == T_COMMAND) {
    data.trim();
    Serial.printf("[MQTT] Lenh: %s\n", data.c_str());
    if (data.equalsIgnoreCase("open")) openWindow();
    else if (data.equalsIgnoreCase("close")) closeWindow();
    sendTelemetry();
  }

  readSensor();

  if (closeCmdAt && windowOpen && millis() - closeCmdAt > CLOSE_CHECK_MS) {
    closeCmdAt = 0; closeFailed = true; alarmOn = true;
    sendAlert("WINDOW_CLOSE_FAILED", "Da ra lenh dong nhung cua so van chua dong");
    Serial.println("Dong cua so that bai");
    sendTelemetry();
  }

  if (WiFi.status() != WL_CONNECTED) { static uint32_t t; if (millis() - t > 10000) { t = millis(); WiFi.reconnect(); } }
  static uint32_t lastTele = 0;
  if (millis() - lastTele >= TELEMETRY_MS) { lastTele = millis(); sendTelemetry(); }
  delay(20);
}
