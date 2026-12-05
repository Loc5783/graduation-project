// KHOA CUA DON GIAN - ESP32-S3, co Wi-Fi/MQTT (mat Wi-Fi van chay offline)
// - Bam so: man OLED hien ma dang nhap. '*' xoa, '#' xac nhan.
// - Dung ma (hoac van tay / the da luu / nut EXIT): man hien "MO CUA", servo quay tu 0 do den het hanh trinh.
// - MC-38: cua mo roi dong lai -> man hien "Can chot cua" -> 2 s sau servo tu chot.
//   Mo chot ma khong ai mo cua trong 10 s -> tu chot lai.
// - Cua bi mo khi dang chot -> coi bao dong.
// - Wi-Fi/MQTT (them sau): gui trang thai len web/app, nhan lenh lock/unlock.
//   Mat Wi-Fi thi khoa van chay binh thuong nhu ban offline.
#include <Arduino.h>
#include <WiFi.h>
// Ten/mat khau Wi-Fi + the RFID dat trong include/secrets.h (gitignored, chep tu secrets.example.h).
// mqtt_wifi.h nam trong include/ (thu muc mac dinh) nen khong can them -I: lenh bien dich khong qua dai tren Windows.
#include "mqtt_wifi.h"
#define T_STATUS    "home/smart-door-lock/status"
#define T_TELEMETRY "home/smart-door-lock/telemetry"
#define T_ALERT     "home/smart-door-lock/alert"
#define T_COMMAND   "home/smart-door-lock/command"
#include <Wire.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SH110X.h>
#include "U8g2_for_Adafruit_GFX.h"   // font tieng Viet co dau
#include <MFRC522.h>
#include <Adafruit_Fingerprint.h>
#include <driver/gpio.h>
#if __has_include("secrets.h")
#include "secrets.h"
#endif
#ifndef DEFAULT_CARDS
#define DEFAULT_CARDS ""
#endif

// ===== Chan =====
#define PIN_SERVO   16   // servo chot (day cam)
#define PIN_DOOR    7    // MC-38, INPUT_PULLUP: cham nhau (cua dong) = LOW
#define PIN_EXIT    2    // nut EXIT, bam = LOW
#define PIN_BUZZER  3    // coi kich muc THAP
#define PIN_VIB     4    // cam bien rung SW-420 (DO), rung = HIGH
#define RFID_SCK 12
#define RFID_MISO 13
#define RFID_MOSI 11
#define RFID_SS 9
#define RFID_RST 14
#define FP_A 18
#define FP_B 17
static const uint8_t ROW_PINS[4] = {48, 47, 42, 41};
static const uint8_t COL_PINS[3] = {40, 39, 38};
static const char KEYMAP[4][3] = {{'1','2','3'}, {'4','5','6'}, {'7','8','9'}, {'*','0','#'}};
// Chan co the noi man OLED (tu do tim luc khoi dong)
static const uint8_t OLED_CAND[] = {5, 6, 1, 8, 10, 15, 21, 45, 46};

// ===== Cai dat =====
#define PIN_CODE        "1234"
#define LOCK_US         500     // 0 do = CHOT
#define UNLOCK_US       2750    // het hanh trinh = MO
#define CLOSE_LOCK_MS   500     // cua dong du 0.5 s thi chot (loc cua cham roi bat ra)
#define NO_OPEN_LOCK_MS 10000
#define VIB_WINDOW_MS   1000    // dem xung rung trong 1 s
#define VIB_PULSES      4       // >= 4 lan doi muc/1 s khi dang chot = rung manh -> bao dong

Adafruit_SH1106G oled(128, 64, &Wire, -1);   // OLED 1.3" chip SH1106
static bool oledOk = false;
static U8G2_FOR_ADAFRUIT_GFX vn;   // ve chu tieng Viet len man
static MFRC522 rfid(RFID_SS, RFID_RST);
static HardwareSerial fpSerial(1);
static Adafruit_Fingerprint finger(&fpSerial);
static bool fpOk = false;

static bool locked = true;
static bool doorWasOpened = false;
static uint32_t unlockedAt = 0, closedAt = 0, alarmUntil = 0, msgUntil = 0;
static String input;
static volatile uint32_t vibEdges = 0;
static void IRAM_ATTR onVib() { vibEdges++; }

// ---------- Man hinh ----------
static void show(const char *big, const char *small = "") {
  Serial.printf("[MAN HINH] %s | %s\n", big, small);
  if (!oledOk) return;
  oled.clearDisplay();
  vn.setFont(u8g2_font_unifont_t_vietnamese1);   // 16 px, ~16 ky tu/dong
  vn.setForegroundColor(SH110X_WHITE);
  vn.setCursor(0, 13); vn.print(locked ? "Khóa: Đã chốt" : "Khóa: Đang mở");
  oled.drawLine(0, 16, 127, 16, SH110X_WHITE);
  vn.setCursor(0, 37); vn.print(big);
  vn.setCursor(0, 60); vn.print(small);
  oled.display();
}
static void showIdle() { show(locked ? "Nhập mã" : "Cửa đang mở", locked ? "Số + #   * xóa" : ""); }
static void showMsg(const char *big, const char *small = "", uint32_t ms = 2000) { show(big, small); msgUntil = millis() + ms; }

static bool probe(uint8_t addr) { Wire.beginTransmission(addr); return Wire.endTransmission() == 0; }
static void releasePins() { for (uint8_t p : OLED_CAND) gpio_reset_pin((gpio_num_t)p); }

static bool findOled() {
  for (uint8_t sda : OLED_CAND) for (uint8_t scl : OLED_CAND) {
    if (sda == scl) continue;
    releasePins();
    Wire.begin(sda, scl, 100000);
    Wire.setTimeOut(5);
    // chi chap nhan khi 0x3C/0x3D tra loi con dia chi khac thi khong (tranh day bi keo xuong)
    bool hit = (probe(0x3C) || probe(0x3D)) && !probe(0x11) && !probe(0x50);
    uint8_t addr = probe(0x3C) ? 0x3C : 0x3D;
    if (hit) {
      Serial.printf("[OLED] thay man 0x%02X: SDA=%d SCL=%d\n", addr, sda, scl);
      Wire.setClock(400000);
      bool ok = oled.begin(addr, true);
      vn.begin(oled);
      Wire.setClock(400000);   // ve man nhanh, khong lam cham vong xu ly
      return ok;
    }
    Wire.end();
  }
  releasePins();
  return false;
}

// ---------- Coi / servo ----------
static void buzzer(bool on) { digitalWrite(PIN_BUZZER, on ? LOW : HIGH); }
static void beep(uint16_t ms, uint8_t n = 1) {
  for (uint8_t i = 0; i < n; i++) { buzzer(true); delay(ms); buzzer(false); if (i + 1 < n) delay(ms); }
}
#define SERVO_CH 4   // kenh LEDC rieng cho servo
static void servoUs(uint32_t us) { ledcWrite(SERVO_CH, (uint32_t)((uint64_t)us * 16383 / 20000)); }
// Quay NHANH nhung khong nhay thang (~0.45 s): nhay thang lam servo keo dong lon -> sut ap, board reset
static int curUs = LOCK_US;
static void servoMove(int target) {
  int step = target > curUs ? 40 : -40;
  while (abs(target - curUs) > 40) { curUs += step; servoUs(curUs); delay(8); }
  curUs = target; servoUs(curUs);
}

// ---------- Gui len web/app (MQTT) ----------
static bool forcedOpen = false, vibAlarm = false, teleDirty = true;
static const char *lastEvent = "boot";
static void sendTelemetry() {
  char b[320];
  snprintf(b, sizeof(b),
           "{\"deviceId\":\"smart-door-lock\",\"locked\":%s,\"doorOpen\":%s,\"alarm\":%s,\"forcedOpen\":%s,"
           "\"tamper\":%s,\"lastEvent\":\"%s\",\"fingerprintOnline\":%s,\"fingerprintCount\":%u,\"wifiRssi\":%d,\"uptimeMs\":%lu}",
           locked ? "true" : "false", digitalRead(PIN_DOOR) == LOW ? "false" : "true",
           millis() < alarmUntil ? "true" : "false", forcedOpen ? "true" : "false", vibAlarm ? "true" : "false",
           lastEvent, fpOk ? "true" : "false", fpOk ? (unsigned)finger.templateCount : 0u, net::rssi(), (unsigned long)millis());
  net::publish(T_TELEMETRY, b);
  teleDirty = false;
}
static void sendAlert(const char *code) {
  char b[128];
  snprintf(b, sizeof(b), "{\"deviceId\":\"smart-door-lock\",\"kind\":\"alert\",\"code\":\"%s\",\"locked\":%s}",
           code, locked ? "true" : "false");
  net::publish(T_ALERT, b, false, 1);
  teleDirty = true;
}

// by: "mã số" / "vân tay" / ... -> ma su kien khong dau gui len web
static const char *eventCode(const char *by) {
  if (!strcmp(by, "mã số")) return "unlock_pin";
  if (!strcmp(by, "vân tay")) return "unlock_fingerprint";
  if (!strcmp(by, "thẻ từ")) return "unlock_card";
  if (!strcmp(by, "nút trong nhà")) return "unlock_exit";
  if (!strcmp(by, "web/app")) return "unlock_remote";
  if (!strcmp(by, "cửa đã đóng")) return "lock_door_closed";
  if (!strcmp(by, "hết 10 giây")) return "lock_timeout";
  return "lock_boot";
}

static void unlockDoor(const char *by) {
  locked = false; doorWasOpened = false; unlockedAt = millis(); alarmUntil = 0; buzzer(false);
  servoMove(UNLOCK_US);
  Serial.printf("[KHOA] MO CUA bang %s\n", by);
  showMsg("MỞ CỬA", by, 3000);
  beep(80, 2);
  forcedOpen = vibAlarm = false; lastEvent = eventCode(by); teleDirty = true;
}
static void lockDoor(const char *why) {
  locked = true;
  servoMove(LOCK_US);
  Serial.printf("[KHOA] DA CHOT (%s)\n", why);
  showMsg("ĐÃ CHỐT", why);
  beep(60);
  lastEvent = !strcmp(why, "web/app") ? "lock_remote" : eventCode(why); teleDirty = true;
}

// ---------- Ban phim ----------
// Chan tu do co the la day cot ban phim cam lech (de do)
static const uint8_t KP_EXTRA[] = {1, 8, 10, 15, 21, 45, 46, 0};
static char scanKey() {
  for (uint8_t r = 0; r < 4; r++) {
    pinMode(ROW_PINS[r], OUTPUT); digitalWrite(ROW_PINS[r], LOW); delayMicroseconds(30);
    for (uint8_t c = 0; c < 3; c++)
      if (digitalRead(COL_PINS[c]) == LOW) { pinMode(ROW_PINS[r], INPUT_PULLUP); return KEYMAP[r][c]; }
    for (uint8_t p : KP_EXTRA) {
      if (digitalRead(p) == LOW) {
        static uint32_t lastReport = 0;
        if (millis() - lastReport > 500) {
          lastReport = millis();
          char buf[32];
          snprintf(buf, sizeof(buf), "Hàng %u - GPIO%u", r + 1, p);
          Serial.printf("[PHIM LA] %s\n", buf);
          showMsg("PHÍM LẠ", buf, 3000);
        }
      }
    }
    pinMode(ROW_PINS[r], INPUT_PULLUP);
  }
  return 0;
}
static char getKey() {
  static char last = 0; static uint32_t at = 0;
  char k = scanKey();
  if (k != last && millis() - at > 40) { last = k; at = millis(); if (k) return k; }
  return 0;
}

// ---------- The / van tay ----------
static bool cardKnown(const String &uid) {
  return String(DEFAULT_CARDS).length() && (String(",") + DEFAULT_CARDS + ",").indexOf("," + uid + ",") >= 0;
}
static void checkCard() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  String uid;
  for (byte i = 0; i < rfid.uid.size; i++) uid += String(rfid.uid.uidByte[i], HEX);
  uid.toUpperCase();
  rfid.PICC_HaltA(); rfid.PCD_StopCrypto1();
  if (cardKnown(uid)) unlockDoor("thẻ từ");
  else { Serial.println("[RFID] the la"); showMsg("THẺ LẠ", "Không mở được"); beep(500); }
}
static void checkFinger() {
  if (!fpOk) return;
  static uint32_t last = 0;
  if (millis() - last < 30) return;
  last = millis();
  if (finger.getImage() != FINGERPRINT_OK) return;
  if (finger.image2Tz() != FINGERPRINT_OK) return;
  if (finger.fingerSearch() == FINGERPRINT_OK) unlockDoor("vân tay");
  else { showMsg("SAI VÂN TAY"); beep(500); }
  uint32_t t0 = millis();
  while (finger.getImage() != FINGERPRINT_NOFINGER && millis() - t0 < 3000) delay(50);
}
static bool beginFinger(int rx, int tx, uint32_t baud = 57600) {
  // KHONG goi finger.begin(): ham do mo lai UART1 voi chan mac dinh cua S3 (RX15/TX16)
  // -> chiem chan servo GPIO16 va cat ket noi van tay. Chi mo cong voi dung chan.
  fpSerial.begin(baud, SERIAL_8N1, rx, tx);
  delay(100);
  return finger.verifyPassword();
}
// Cam bien van tay can thoi gian khoi dong: mo cong 1 lan, thu lai nhieu lan (57600 baud)
static bool startFinger() {
  for (uint8_t attempt = 1; attempt <= 6; attempt++) {
    bool ok = beginFinger(attempt % 2 ? FP_A : FP_B, attempt % 2 ? FP_B : FP_A);
    Serial.printf("[VAN TAY] lan %u (RX=%d): %s\n", attempt, attempt % 2 ? FP_A : FP_B, ok ? "OK" : "khong tra loi");
    if (ok) return true;
    delay(300);
  }
  return false;
}

void setup() {
  pinMode(PIN_BUZZER, OUTPUT); buzzer(false);
  pinMode(PIN_DOOR, INPUT_PULLUP);
  pinMode(PIN_EXIT, INPUT_PULLUP);
  pinMode(PIN_VIB, INPUT);
  attachInterrupt(digitalPinToInterrupt(PIN_VIB), onVib, CHANGE);
  for (auto p : ROW_PINS) pinMode(p, INPUT_PULLUP);
  for (auto p : COL_PINS) pinMode(p, INPUT_PULLUP);
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n=== KHOA CUA DON GIAN ===");

  oledOk = findOled();
  if (!oledOk) Serial.println("[OLED] KHONG THAY MAN HINH");
  for (uint8_t p : KP_EXTRA) pinMode(p, INPUT_PULLUP);   // sau khi do man (gpio_reset_pin)
  show("Khởi động", "...");

  SPI.begin(RFID_SCK, RFID_MISO, RFID_MOSI, RFID_SS);
  rfid.PCD_Init();
  rfid.PCD_SetAntennaGain(MFRC522::RxGain_max);   // nhan the nhanh / xa hon
  show("Khởi động", "Vân tay...");
  fpOk = startFinger();
  if (fpOk) { finger.getTemplateCount(); Serial.printf("[VAN TAY] OK, %d van tay\n", finger.templateCount); }
  else Serial.println("[VAN TAY] KHONG THAY");

  // servo bat sau cung, tranh sut ap khi cac module dang khoi dong
  ledcSetup(SERVO_CH, 50, 14);
  ledcAttachPin(PIN_SERVO, SERVO_CH);
  servoUs(LOCK_US);   // giu vi tri chot (khong nhay)
  Serial.printf("Cua dang: %s\n", digitalRead(PIN_DOOR) == LOW ? "DONG" : "MO");
  lockDoor("khởi động");

  // Wi-Fi: cho toi da 3 s roi chay tiep, mat mang thi tu ket noi lai (khoa van dung binh thuong)
  show("Khởi động", "Wi-Fi...");
  Serial.print("Ket noi Wi-Fi");
  if (net::connectWifi("Khoa-Cua", 3000)) Serial.printf("Wi-Fi OK, IP: %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("Chua co Wi-Fi, se tu thu lai");
  net::startMqtt("smart-door-lock-esp32s3", T_STATUS, "{\"deviceId\":\"smart-door-lock\",\"online\":false}");
  showIdle();
}

void loop() {
  // --- Ban phim ---
  char k = getKey();
  if (k) Serial.printf("[PHIM] %c\n", k);
  bool keyBeep = k && !(k == '#' && input == PIN_CODE);   // dung ma thi servo chay ngay, khong bip truoc
  if (k == '#') {
    if (input == PIN_CODE) unlockDoor("mã số");
    else if (input.length()) { showMsg("SAI MÃ", "Nhập lại"); beep(500); }
    input = "";
  } else if (k == '*') { input = ""; showIdle(); }
  else if (k && input.length() < 8) { input += k; msgUntil = 0; show(input.c_str(), "# xác nhận * xóa"); }

  if (keyBeep) beep(25);

  // --- Nut EXIT ---
  static bool exitPrev = HIGH;
  bool e = digitalRead(PIN_EXIT);
  if (exitPrev == HIGH && e == LOW) unlockDoor("nút trong nhà");
  exitPrev = e;

  // --- The tu / van tay ---
  checkCard();
  checkFinger();

  // --- MC-38 ---
  static bool closedPrev = digitalRead(PIN_DOOR) == LOW;
  bool closed = digitalRead(PIN_DOOR) == LOW;
  if (closedPrev && !closed) {
    Serial.println("[MC-38] CUA MO");
    if (locked) { showMsg("CẢNH BÁO!", "Cửa bị mở!", 10000); alarmUntil = millis() + 10000; forcedOpen = true; lastEvent = "forced_open"; sendAlert("FORCED_OPEN"); }
    else { doorWasOpened = true; showMsg("Cửa đang mở"); lastEvent = "door_opened"; }
    teleDirty = true;
  } else if (!closedPrev && closed) {
    closedAt = millis();
    Serial.println("[MC-38] CUA DONG");
    if (!locked) { showMsg("CỬA ĐÓNG", "Đang chốt cửa..."); beep(150, 2); lastEvent = "door_closed"; sendAlert("NEED_LOCK"); }
    teleDirty = true;
  }
  closedPrev = closed;

  // --- Cam bien rung: dem xung bang ngat (xung SW-420 rat ngan, doc trong loop se bi lo) ---
  static uint32_t vibWin = 0;
  if (millis() - vibWin >= VIB_WINDOW_MS) {
    uint32_t n = vibEdges; vibEdges = 0; vibWin = millis();
    if (n) Serial.printf("[RUNG] %lu xung/1s\n", (unsigned long)n);
    if (n >= VIB_PULSES && locked && millis() >= alarmUntil) {
      Serial.println("[RUNG] Rung manh khi dang chot!");
      showMsg("CÓ RUNG!", "Rung mạnh!", 10000);
      alarmUntil = millis() + 10000;
      vibAlarm = true; lastEvent = "vibration"; sendAlert("VIBRATION");
    }
  }

  // --- Wi-Fi / MQTT ---
  if (net::justConnected) {
    net::justConnected = false;
    net::publish(T_STATUS, "{\"deviceId\":\"smart-door-lock\",\"online\":true}", true, 1);
    net::subscribe(T_COMMAND);
    Serial.println("[MQTT] Da ket noi");
    teleDirty = true;
  }
  String topic, data;
  if (net::takeMessage(topic, data) && topic == T_COMMAND) {
    data.trim();
    Serial.printf("[MQTT] Lenh: %s\n", data.c_str());
    if (data == "unlock") { if (locked) unlockDoor("web/app"); else teleDirty = true; }
    else if (data == "lock") { if (!locked) lockDoor("web/app"); else teleDirty = true; }
  }
  static uint32_t lastTele = 0;
  static bool alarmPrev = false;
  bool alarmNow = millis() < alarmUntil;
  if (alarmNow != alarmPrev) { alarmPrev = alarmNow; teleDirty = true; if (!alarmNow) { forcedOpen = vibAlarm = false; } }
  if (teleDirty || millis() - lastTele >= 5000) { lastTele = millis(); sendTelemetry(); }

  // --- Tu chot ---
  if (!locked && closed) {
    if (doorWasOpened && millis() - closedAt > CLOSE_LOCK_MS) lockDoor("cửa đã đóng");
    else if (!doorWasOpened && millis() - unlockedAt > NO_OPEN_LOCK_MS) lockDoor("hết 10 giây");
  }

  // --- Coi bao dong ---
  if (millis() < alarmUntil) buzzer((millis() / 250) % 2 == 0);
  else if (alarmUntil) { alarmUntil = 0; buzzer(false); }

  // --- Ve man hinh cho ---
  if (msgUntil && millis() > msgUntil && input.length() == 0) { msgUntil = 0; showIdle(); }
  delay(5);
}
