// SMART KITCHEN - 1 ESP32 (MQ-2, DHT11, Buzzer, TFT, MQTT)
// Gui trang thai len home/environment-sensor/telemetry, canh bao len .../alert
#include <Arduino.h>
#include <WiFi.h>
#include <DHT.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ST7735.h>
#include "config.h"
#include "mqtt_wifi.h"

static DHT dht(PIN_DHT, DHT11);
static Adafruit_ST7735 tft(TFT_CS, TFT_DC, TFT_MOSI, TFT_SCLK, TFT_RST);

static char deviceId[40];
static char bootId[12];
static uint32_t sequence = 0;

static float temperature = NAN, humidity = NAN;
static uint16_t gasRaw = 0;
static uint16_t samples[FILTER_SIZE];
static uint8_t sampleIdx = 0, sampleCount = 0;
static AlertLevel level = LEVEL_WARMUP;
static bool tempHigh = false;
static bool buzzerOn = false;
static uint32_t bootAt = 0;

static const char *levelText(AlertLevel l) {
  switch (l) {
    case LEVEL_WARMUP: return "WARMUP";
    case LEVEL_SAFE: return "SAFE";
    case LEVEL_WARNING: return "WARNING";
    default: return "DANGER";
  }
}

static bool warmingUp() { return millis() - bootAt < WARMUP_MS; }
static uint32_t warmupRemaining() { return warmingUp() ? WARMUP_MS - (millis() - bootAt) : 0; }

// ---------- MQTT ----------
static void sendTelemetry() {
  char buf[512];
  snprintf(buf, sizeof(buf),
           "{\"schemaVersion\":1,\"deviceId\":\"%s\",\"bootId\":\"%s\",\"kind\":\"state\",\"sequence\":%u,"
           "\"uptimeMs\":%u,\"data\":{\"temperature\":%.1f,\"humidity\":%.1f,\"gasRaw\":%u,\"alertLevel\":%u,"
           "\"alertLevelText\":\"%s\",\"buzzerOn\":%s,\"isWarmingUp\":%s,\"warmupRemainingMs\":%u,\"wifiRssi\":%d}}",
           deviceId, bootId, (unsigned)++sequence, (unsigned)millis(), isnan(temperature) ? 0.0f : temperature,
           isnan(humidity) ? 0.0f : humidity, gasRaw, level, levelText(level), buzzerOn ? "true" : "false",
           warmingUp() ? "true" : "false", (unsigned)warmupRemaining(), net::rssi());
  net::publish(T_TELEMETRY, buf);
}

static void sendAlert(const char *code) {
  char buf[320];
  snprintf(buf, sizeof(buf),
           "{\"schemaVersion\":1,\"deviceId\":\"%s\",\"bootId\":\"%s\",\"kind\":\"alert\",\"sequence\":%u,"
           "\"uptimeMs\":%u,\"code\":\"%s\",\"gasRaw\":%u,\"alertLevel\":%u,\"alertLevelText\":\"%s\"}",
           deviceId, bootId, (unsigned)++sequence, (unsigned)millis(), code, gasRaw, level, levelText(level));
  Serial.printf("[CANH BAO] %s\n", code);
  net::publish(T_ALERT, buf, false, 1);
}

static void sendStatus(bool online, bool retain) {
  char buf[160];
  snprintf(buf, sizeof(buf), "{\"schemaVersion\":1,\"deviceId\":\"%s\",\"bootId\":\"%s\",\"online\":%s}",
           deviceId, bootId, online ? "true" : "false");
  net::publish(T_STATUS, buf, retain, 1);
}

// ---------- Cam bien ----------
static void sampleGas() {
  samples[sampleIdx] = analogRead(PIN_MQ2);
  sampleIdx = (sampleIdx + 1) % FILTER_SIZE;
  if (sampleCount < FILTER_SIZE) sampleCount++;
  uint32_t sum = 0;
  for (uint8_t i = 0; i < sampleCount; i++) sum += samples[i];
  gasRaw = sum / sampleCount;
}

static void readDht() {
  float t = dht.readTemperature(), h = dht.readHumidity();
  if (!isnan(t)) temperature = t;
  if (!isnan(h)) humidity = h;
}

static void updateLevel() {
  AlertLevel prev = level;
  if (warmingUp()) level = LEVEL_WARMUP;
  else if (level == LEVEL_WARMUP) level = gasRaw >= GAS_DANGER ? LEVEL_DANGER : gasRaw >= GAS_WARNING ? LEVEL_WARNING : LEVEL_SAFE;
  else if (gasRaw >= GAS_DANGER) level = LEVEL_DANGER;
  else if (level == LEVEL_DANGER && gasRaw >= GAS_DANGER - GAS_HYST) level = LEVEL_DANGER;
  else if (gasRaw >= GAS_WARNING) level = LEVEL_WARNING;
  else if (level >= LEVEL_WARNING && gasRaw >= GAS_WARNING - GAS_HYST) level = LEVEL_WARNING;
  else level = LEVEL_SAFE;

  if (level != prev) {
    if (level == LEVEL_WARNING) sendAlert("GAS_LEAK_WARNING");
    else if (level == LEVEL_DANGER) sendAlert("GAS_LEAK_DANGER");
    else if (level == LEVEL_SAFE && prev >= LEVEL_WARNING) sendAlert("GAS_NORMALIZED");
    sendTelemetry();
  }

  if (!isnan(temperature)) {
    if (!tempHigh && temperature >= TEMP_HIGH_C) { tempHigh = true; sendAlert("TEMP_HIGH_WARNING"); }
    else if (tempHigh && temperature < TEMP_HIGH_C - TEMP_HYST_C) { tempHigh = false; sendAlert("TEMP_NORMALIZED"); }
  }
}

// Coi: DANGER keu lien tuc, WARNING / nhiet cao keu ngat quang (UOC LUONG)
static void driveBuzzer() {
  bool on = false;
  if (level == LEVEL_DANGER) on = true;
  else if (level == LEVEL_WARNING || tempHigh) on = (millis() / 500) % 2 == 0;
  buzzerOn = level >= LEVEL_WARNING || tempHigh;
  digitalWrite(PIN_BUZZER, on ? HIGH : LOW);
}

// ---------- Man hinh ----------
static void drawStatic() {
  tft.fillScreen(ST77XX_BLACK);
  tft.setTextSize(1);
  tft.setTextColor(ST77XX_CYAN);
  tft.setCursor(4, 4);
  tft.print("SMART KITCHEN V1");
  tft.drawFastHLine(0, 15, tft.width(), ST77XX_BLUE);
  tft.setTextColor(ST77XX_WHITE);
  tft.setCursor(4, 22);  tft.print("NHIET DO");
  tft.setCursor(68, 22); tft.print("DO AM");
}

// Ve chu co MAU NEN (de len chu cu) va dem khoang trang -> khong can xoa man, khong nhay
static void drawScreen() {
  char s[24];
  tft.setTextSize(2);
  tft.setTextColor(tempHigh ? ST77XX_RED : ST77XX_YELLOW, ST77XX_BLACK);
  tft.setCursor(4, 34);
  if (isnan(temperature)) snprintf(s, sizeof(s), "--   "); else snprintf(s, sizeof(s), "%.0fC  ", temperature);
  tft.print(s);
  tft.setTextColor(ST77XX_GREEN, ST77XX_BLACK);
  tft.setCursor(68, 34);
  if (isnan(humidity)) snprintf(s, sizeof(s), "--   "); else snprintf(s, sizeof(s), "%.0f%%  ", humidity);
  tft.print(s);

  tft.setTextSize(1);
  tft.setTextColor(ST77XX_WHITE, ST77XX_BLACK);
  tft.setCursor(4, 60);
  snprintf(s, sizeof(s), "Gas ADC: %-5u", gasRaw);
  tft.print(s);

  const char *msg; uint16_t col;
  if (level == LEVEL_WARMUP)       { snprintf(s, sizeof(s), "DANG SAY MQ-2 %2us", (unsigned)(warmupRemaining() / 1000 + 1)); msg = s; col = ST77XX_YELLOW; }
  else if (level == LEVEL_DANGER)  { msg = "NGUY HIEM GAS!";  col = ST77XX_RED; }
  else if (level == LEVEL_WARNING) { msg = "CANH BAO GAS!";   col = ST77XX_ORANGE; }
  else if (tempHigh)               { msg = "NHIET DO CAO!";   col = ST77XX_RED; }
  else                             { msg = "AN TOAN (SAFE)";  col = ST77XX_GREEN; }
  char line[24];
  snprintf(line, sizeof(line), "%-20s", msg);   // dem trang de xoa chu dai hon truoc do
  tft.setTextColor(col, ST77XX_BLACK);
  tft.setCursor(4, 76);
  tft.print(line);

  tft.setCursor(4, tft.height() - 12);
  tft.setTextColor(net::mqttConnected ? ST77XX_GREEN : ST77XX_RED, ST77XX_BLACK);
  tft.print(net::mqttConnected ? "[ONLINE]" : "[OFFLN] ");
}

void setup() {
  Serial.begin(115200);
  bootAt = millis();
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  analogReadResolution(12);
  analogSetPinAttenuation(PIN_MQ2, ADC_11db);
  dht.begin();

  snprintf(deviceId, sizeof(deviceId), "kitchen-sensor-%012llx", (unsigned long long)ESP.getEfuseMac());
  snprintf(bootId, sizeof(bootId), "%08lx", (unsigned long)esp_random());

  Serial.println("\n=== SMART KITCHEN - 1 ESP32 (MQ-2, DHT11, Buzzer, TFT, MQTT) ===");
  Serial.printf("deviceId: %s | bootId: %s\n", deviceId, bootId);

  tft.initR(TFT_INIT_TAB);
  tft.setRotation(TFT_ROTATION);
  drawStatic();

  Serial.print("Ket noi Wi-Fi");
  if (net::connectWifi(HOSTNAME)) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");

  char lwt[160];
  snprintf(lwt, sizeof(lwt), "{\"schemaVersion\":1,\"deviceId\":\"%s\",\"bootId\":\"%s\",\"online\":false}", deviceId, bootId);
  static String lwtKeep = lwt;   // esp-mqtt giu con tro, phai ton tai suot chuong trinh
  net::startMqtt(deviceId, T_STATUS, lwtKeep.c_str());
  Serial.printf("[WARMUP] Say MQ-2 %u giay...\n", (unsigned)(WARMUP_MS / 1000));
}

void loop() {
  if (net::justConnected) {
    net::justConnected = false;
    sendStatus(true, true);
    Serial.println("[MQTT] Da ket noi");
    sendTelemetry();
  }

  static uint32_t lastSample = 0, lastDht = 0, lastTele = 0, lastScreen = 0;
  uint32_t now = millis();
  if (now - lastSample >= SAMPLE_MS) { lastSample = now; sampleGas(); }
  if (now - lastDht >= DHT_INTERVAL_MS) { lastDht = now; readDht(); }

  updateLevel();
  driveBuzzer();

  if (now - lastScreen >= SCREEN_MS) { lastScreen = now; drawScreen(); }
  if (now - lastTele >= TELEMETRY_MS) {
    lastTele = now;
    sendTelemetry();
    Serial.printf("GasADC: %4u | T: %.1fC | H: %.1f%% | Level: %s | MQTT: %s\n", gasRaw, temperature, humidity,
                  levelText(level), net::mqttConnected ? "OK" : "OFF");
  }
  if (WiFi.status() != WL_CONNECTED) { static uint32_t t; if (now - t > 10000) { t = now; WiFi.reconnect(); } }
  delay(5);
}
