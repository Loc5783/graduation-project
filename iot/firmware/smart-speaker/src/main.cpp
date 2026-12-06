// AI NHA - ESP32-S3
// Che do LOA: mic laptop nghe, board chi phat tieng.
// Lenh MQTT home/ai-nha/command:
//   TONE:ready | TONE:ok | TONE:fail | TONE:timeout   -> phat tieng bip
//   <ma file> (hoac PLAY:<ma file>)                    -> tai AUDIO_URL<ma file> roi phat
//   http://...                                         -> tai dung URL do roi phat
// Tu 06/12/2026 board nay chay them cam bien bep (MQ-2, DHT11, coi, TFT) trong task rieng:
// xem src/kitchen_sensor.cpp, chan o include/kitchen_config.h, topic home/environment-sensor/*.
#include <Arduino.h>
#include <WiFi.h>
#include <driver/i2s.h>
#include "config.h"
#include "mqtt_wifi.h"
#include "kitchen_sensor.h"

static const char *state = "starting";
static char lastText[96] = "";
static int noiseFloor = 0;
static int micChannel = 0;
static uint8_t *audioBuf = nullptr;   // PSRAM

static void sendTelemetry() {
  char buf[256];
  snprintf(buf, sizeof(buf),
           "{\"deviceId\":\"ai-nha\",\"state\":\"%s\",\"lastText\":\"%s\",\"noiseFloor\":%d,\"wifiRssi\":%d,\"uptimeMs\":%lu}",
           state, lastText, noiseFloor, net::rssi(), (unsigned long)millis());
  net::publish(T_TELEMETRY, buf);
}

static void setState(const char *s) {
  state = s;
  digitalWrite(PIN_LED, strcmp(s, "speaking") == 0 ? HIGH : LOW);
  sendTelemetry();
}

// ---------- I2S ----------
static void initMic() {
  i2s_config_t cfg = {};
  cfg.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX);
  cfg.sample_rate = MIC_RATE;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;   // doc ca 2 kenh roi tu chon kenh co tieng
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  cfg.dma_buf_count = 6;
  cfg.dma_buf_len = 256;
  i2s_driver_install(I2S_NUM_0, &cfg, 0, nullptr);
  i2s_pin_config_t pins = {};
  pins.mck_io_num = I2S_PIN_NO_CHANGE;
  pins.bck_io_num = MIC_BCK;
  pins.ws_io_num = MIC_WS;
  pins.data_out_num = I2S_PIN_NO_CHANGE;
  pins.data_in_num = MIC_DIN;
  i2s_set_pin(I2S_NUM_0, &pins);
}

static void initSpeaker(uint32_t rate) {
  static bool installed = false;
  if (installed) { i2s_set_sample_rates(I2S_NUM_1, rate); return; }
  i2s_config_t cfg = {};
  cfg.mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_TX);
  cfg.sample_rate = rate;
  cfg.bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT;
  cfg.channel_format = I2S_CHANNEL_FMT_ONLY_LEFT;
  cfg.communication_format = I2S_COMM_FORMAT_STAND_I2S;
  cfg.intr_alloc_flags = ESP_INTR_FLAG_LEVEL1;
  cfg.dma_buf_count = 8;
  cfg.dma_buf_len = 256;
  cfg.tx_desc_auto_clear = true;
  i2s_driver_install(I2S_NUM_1, &cfg, 0, nullptr);
  i2s_pin_config_t pins = {};
  pins.mck_io_num = I2S_PIN_NO_CHANGE;
  pins.bck_io_num = SPK_BCK;
  pins.ws_io_num = SPK_WS;
  pins.data_out_num = SPK_DOUT;
  pins.data_in_num = I2S_PIN_NO_CHANGE;
  i2s_set_pin(I2S_NUM_1, &pins);
  installed = true;
}

// Do nang luong 2 kenh mic, chon kenh co tieng, tinh tieng on nen
static void checkMic() {
  static int32_t raw[512];
  double e[2] = {0, 0};
  size_t got;
  for (int pass = 0; pass < 20; pass++) {
    i2s_read(I2S_NUM_0, raw, sizeof(raw), &got, portMAX_DELAY);
    if (pass < 4) continue;   // bo vai khung dau cho mic on dinh
    for (size_t i = 0; i + 1 < got / 4; i += 2) {
      e[0] += fabs((double)(raw[i] >> 14));
      e[1] += fabs((double)(raw[i + 1] >> 14));
    }
  }
  micChannel = e[1] > e[0] ? 1 : 0;
  Serial.printf("[MIC] Nang luong kenh 0 = %.0f, kenh 1 = %.0f -> dung kenh %d\n", e[0], e[1], micChannel);
  if (e[0] == 0 && e[1] == 0)
    Serial.println("[MIC] CA 2 KENH = 0 -> mic chua co tin hieu: kiem tra VDD 3V3, GND, SCK 12, WS 13, SD 14");
  noiseFloor = (int)(e[micChannel] / (16.0 * 256));
  Serial.printf("[MIC] Tieng on nen: %d (neu = 0 -> kiem tra day mic 12/13/14)\n", noiseFloor);
}

// ---------- Phat am ----------
static void playPcm(const int16_t *s, size_t count) {
  static int16_t out[256];
  size_t written;
  for (size_t i = 0; i < count;) {
    size_t n = min((size_t)256, count - i);
    for (size_t k = 0; k < n; k++) out[k] = (int16_t)(s[i + k] * VOLUME);
    i2s_write(I2S_NUM_1, out, n * 2, &written, portMAX_DELAY);
    i += n;
  }
}

static void playTone(const int *freqs, const int *durs, int n) {
  initSpeaker(SPK_RATE);
  static int16_t buf[256];
  size_t written;
  for (int t = 0; t < n; t++) {
    uint32_t total = SPK_RATE * durs[t] / 1000, done = 0;
    while (done < total) {
      size_t m = min((uint32_t)256, total - done);
      for (size_t k = 0; k < m; k++)
        buf[k] = freqs[t] ? (int16_t)(9000 * VOLUME * sinf(2 * PI * freqs[t] * (done + k) / SPK_RATE)) : 0;
      i2s_write(I2S_NUM_1, buf, m * 2, &written, portMAX_DELAY);
      done += m;
    }
  }
  i2s_zero_dma_buffer(I2S_NUM_1);
}

// Am bao (UOC LUONG: ban goc chi doc duoc ten, khong doc duoc giai dieu)
static void tone(const String &name) {
  setState("speaking");
  if (name == "ready")        { int f[] = {880, 0, 1320}, d[] = {120, 40, 160}; playTone(f, d, 3); }
  else if (name == "ok")      { int f[] = {1320, 0, 1760}, d[] = {80, 30, 80};  playTone(f, d, 3); }
  else if (name == "fail")    { int f[] = {440, 0, 330}, d[] = {200, 50, 300};  playTone(f, d, 3); }
  else if (name == "timeout") { int f[] = {660, 0, 660, 0, 660}, d[] = {100, 80, 100, 80, 100}; playTone(f, d, 5); }
  setState("speaker");
}

// Tai file am thanh tu server vao PSRAM roi phat. Ho tro WAV hoac PCM tho 16-bit mono.
static void playUrl(const String &url) {
  if (!audioBuf) { Serial.println("[LOI] Khong cap phat duoc PSRAM"); return; }
  // Tai bang HTTP/1.0 thuong (server la http, khong can thu vien HTTPClient)
  String rest = url.substring(url.indexOf("://") + 3);
  int slash = rest.indexOf('/');
  String hostPort = slash < 0 ? rest : rest.substring(0, slash);
  String path = slash < 0 ? "/" : rest.substring(slash);
  int colon = hostPort.indexOf(':');
  String host = colon < 0 ? hostPort : hostPort.substring(0, colon);
  uint16_t port = colon < 0 ? 80 : hostPort.substring(colon + 1).toInt();

  WiFiClient cli;
  cli.setTimeout(10);
  if (!cli.connect(host.c_str(), port)) {
    Serial.printf("[LOA] Khong ket noi duoc %s:%u\n", host.c_str(), port);
    tone("fail");
    return;
  }
  cli.printf("GET %s HTTP/1.0\r\nHost: %s\r\nConnection: close\r\n\r\n", path.c_str(), hostPort.c_str());
  String status = cli.readStringUntil('\n');
  int code = status.substring(status.indexOf(' ') + 1).toInt();
  long len = -1;
  while (cli.connected() || cli.available()) {
    String h = cli.readStringUntil('\n');
    h.trim();
    if (!h.length()) break;
    if (h.startsWith("Content-Length:") || h.startsWith("content-length:")) len = h.substring(15).toInt();
  }
  if (code != 200) {
    Serial.printf("[LOA] Tai am thanh loi HTTP %d: %s\n", code, url.c_str());
    cli.stop();
    tone("fail");
    return;
  }
  size_t got = 0;
  uint32_t t0 = millis();
  while ((cli.connected() || cli.available()) && (len < 0 || got < (size_t)len) && got < MAX_AUDIO_BYTES &&
         millis() - t0 < 30000) {
    size_t avail = cli.available();
    if (avail) got += cli.read(audioBuf + got, min(avail, (size_t)MAX_AUDIO_BYTES - got));
    else delay(2);
  }
  cli.stop();

  uint32_t rate = SPK_RATE;
  size_t offset = 0;
  if (got > 44 && memcmp(audioBuf, "RIFF", 4) == 0 && memcmp(audioBuf + 8, "WAVE", 4) == 0) {
    memcpy(&rate, audioBuf + 24, 4);
    // tim chunk "data"
    for (size_t p = 12; p + 8 < got;) {
      uint32_t sz; memcpy(&sz, audioBuf + p + 4, 4);
      if (memcmp(audioBuf + p, "data", 4) == 0) { offset = p + 8; break; }
      p += 8 + sz;
    }
    if (!offset) offset = 44;
  }
  size_t samples = (got - offset) / 2;
  Serial.printf("[LOA] Phat cau tra loi %.1f giay\n", (float)samples / rate);
  setState("speaking");
  initSpeaker(rate);
  playPcm((const int16_t *)(audioBuf + offset), samples);
  i2s_zero_dma_buffer(I2S_NUM_1);
  setState("speaker");
}

static void onCommand(String cmd) {
  cmd.trim();
  Serial.printf("[LOA] Lenh tu server: %s\n", cmd.c_str());
  strncpy(lastText, cmd.c_str(), sizeof(lastText) - 1);
  for (char *p = lastText; *p; p++) if (*p == '"' || *p == '\\') *p = ' ';
  if (cmd.startsWith("TONE:")) tone(cmd.substring(5));
  else if (cmd.startsWith("http://") || cmd.startsWith("https://")) playUrl(cmd);
  else if (cmd.startsWith("PLAY:")) playUrl(String(AUDIO_URL) + cmd.substring(5));
  else if (cmd.length()) playUrl(String(AUDIO_URL) + cmd);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BUTTON, INPUT_PULLUP);
  digitalWrite(PIN_LED, LOW);
  Serial.println("\n=== AI NHA - ESP32-S3 ===");
  kitchenBegin();   // cam bien bep: chay ngay, ke ca khi chua co Wi-Fi

  audioBuf = (uint8_t *)ps_malloc(MAX_AUDIO_BYTES);
  if (!audioBuf) Serial.println("[LOI] Khong cap phat duoc PSRAM");

  if (USE_BOARD_MIC) initMic();
  initSpeaker(SPK_RATE);
  if (USE_BOARD_MIC) checkMic();
  else Serial.println("[MIC] Tat mic tren board - dung mic laptop");

  Serial.print("Ket noi Wi-Fi");
  for (int i = 0; WiFi.status() != WL_CONNECTED && i < 3; i++) {
    digitalWrite(PIN_LED, HIGH);
    net::connectWifi(HOSTNAME, 5000);
    digitalWrite(PIN_LED, LOW);
  }
  if (WiFi.status() == WL_CONNECTED) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");
  net::startMqtt(MQTT_CLIENT, T_STATUS, "{\"deviceId\":\"ai-nha\",\"online\":false}");
  kitchenStartMqtt();   // ket noi MQTT rieng cho cam bien bep (home/environment-sensor/*)
  Serial.println("[AI] Che do LOA: mic laptop nghe, board chi phat tieng (MQTT home/ai-nha/command)");
  state = "speaker";
}

void loop() {
  if (net::justConnected) {
    net::justConnected = false;
    net::publish(T_STATUS, "{\"deviceId\":\"ai-nha\",\"online\":true}", true, 1);
    net::subscribe(T_COMMAND);
    Serial.println("[MQTT] Da ket noi");
    tone("ready");
  }
  String topic, data;
  if (net::takeMessage(topic, data) && topic == T_COMMAND) onCommand(data);

  // Nut BOOT: bam de thu loa (UOC LUONG)
  static bool btnPrev = HIGH;
  bool b = digitalRead(PIN_BUTTON);
  if (btnPrev == HIGH && b == LOW) { Serial.println("[NUT] Thu loa"); tone("ok"); }
  btnPrev = b;

  // Test qua Serial: go lenh giong MQTT (vd TONE:ok) hoac "mic" de do lai mic
  if (Serial.available()) {
    String line = Serial.readStringUntil('\n');
    line.trim();
    if (line == "mic" && USE_BOARD_MIC) checkMic();
    else if (line.length()) onCommand(line);
  }

  if (WiFi.status() != WL_CONNECTED) {
    static uint32_t t;
    digitalWrite(PIN_LED, (millis() / 300) % 2);   // nhay LED khi mat Wi-Fi
    if (millis() - t > 10000) { t = millis(); WiFi.reconnect(); }
  }
  static uint32_t lastTele = 0;
  if (millis() - lastTele >= TELEMETRY_MS) { lastTele = millis(); sendTelemetry(); }
  delay(10);
}
