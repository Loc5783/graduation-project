// KHOA CUA THONG MINH - ESP32-S3 + Wi-Fi/MQTT (chay chung voi cac thiet bi khac)
// Mo cua bang: the RFID, van tay, PIN + '#', nut EXIT ben trong, hoac lenh MQTT "unlock".
// MC-38 bao cua DONG -> gui canh bao "can chot cua" len server, 2 s sau servo tu chot.
// Servo: KHOA = LOCK_US, MO = UNLOCK_US (het hanh trinh 2 phia).
// MQTT: home/smart-door-lock/telemetry (trang thai), /alert (su kien), /command: lock | unlock
// Menu: nhap PIN roi bam '*'  ->  1 The | 2 VanTay | 3 PIN | 4 Xoa the | 5 Xoa van tay | # thoat
#include <Arduino.h>
#include <WiFi.h>
#include <SPI.h>
#include <MFRC522.h>
#include <Adafruit_Fingerprint.h>
#include <Preferences.h>
#include <algorithm>
#include "config.h"
#include "mqtt_wifi.h"

#define T_STATUS    "home/smart-door-lock/status"
#define T_TELEMETRY "home/smart-door-lock/telemetry"
#define T_ALERT     "home/smart-door-lock/alert"
#define T_COMMAND   "home/smart-door-lock/command"
#define CLOSE_LOCK_DELAY_MS 2000   // cua dong du 2 s thi tu chot
#define HELD_OPEN_MS        30000  // cua mo qua 30 s -> bao "de cua mo"

static MFRC522 rfid(RFID_SS, RFID_RST);
static HardwareSerial fpSerial(1);
static Adafruit_Fingerprint finger(&fpSerial);
static Preferences prefs;

static bool fpOk = false;
static String cards;          // "UID1,UID2,..."
static String pin;
static String input;
static uint32_t lastKeyAt = 0;

static bool locked = true;
static uint32_t unlockedAt = 0;
static uint8_t wrong = 0;
static uint32_t lockoutUntil = 0;
static uint32_t alarmUntil = 0;

// Trang thai gui len server
static bool forcedOpen = false;   // cua bi mo khi dang khoa
static bool tamper = false;       // rung manh khi dang khoa
static bool heldOpen = false;
static uint32_t doorOpenedAt = 0;
static uint32_t doorClosedAt = 0;
static bool stateDirty = true;
static String lastBy = "";

static void sendAlert(const char *type, const char *msg) {
  char buf[200];
  snprintf(buf, sizeof(buf), "{\"type\":\"%s\",\"message\":\"%s\",\"locked\":%s}", type, msg, locked ? "true" : "false");
  bool ok = net::publish(T_ALERT, buf, false, 1);
  Serial.printf("[MQTT] alert %s %s\n", buf, ok ? "" : "(chua gui duoc - chua ket noi)");
}

// ---------- Hien thi (ban goc co Wire nhung khong ro man hinh -> in Serial) ----------
static void show(const char *line1, const char *line2 = "") {
  Serial.printf("[MAN HINH] %s%s%s\n", line1, *line2 ? " | " : "", line2);
}

// ---------- Coi (kich muc thap) ----------
static void buzzer(bool on) { digitalWrite(PIN_BUZZER, on ? LOW : HIGH); }
static void beep(uint16_t ms = 80, uint8_t times = 1) {
  for (uint8_t i = 0; i < times; i++) { buzzer(true); delay(ms); buzzer(false); if (i + 1 < times) delay(ms); }
}
static void beepOk() { beep(80, 2); }
static void beepFail() { beep(400, 1); }

// ---------- Servo ----------
static void servoUs(uint32_t us) {
  ledcWrite(SERVO_CHANNEL, (uint32_t)((uint64_t)us * ((1UL << SERVO_BITS) - 1) / 20000UL));
}
static bool doorClosed() { return digitalRead(PIN_DOOR) == DOOR_CLOSED_LEVEL; }

static void unlockDoor(const char *by) {
  locked = false;
  unlockedAt = millis();
  wrong = 0;
  alarmUntil = 0;
  buzzer(false);
  forcedOpen = false; tamper = false;
  servoUs(UNLOCK_US);
  lastBy = by;
  stateDirty = true;
  Serial.printf("[CUA] MO bang %s\n", by);
  { char m[64]; snprintf(m, sizeof(m), "Da mo khoa bang %s", by); sendAlert("UNLOCKED", m); }
  show("Moi vao", by);
  beepOk();
}

static void lockDoor() {
  locked = true;
  servoUs(LOCK_US);
  stateDirty = true;
  Serial.println("[CUA] Da khoa");
  show("# mo cua  * menu");
}

static void wrongAttempt(const char *what) {
  wrong++;
  Serial.printf("[CUA] Sai %s (%u/%u)\n", what, wrong, MAX_WRONG);
  show("Sai!", what);
  beepFail();
  if (wrong >= MAX_WRONG) {
    wrong = 0;
    lockoutUntil = millis() + LOCKOUT_MS;
    show("Sai qua nhieu, cho...", "Tam khoa 30 giay");
    beep(150, 5);
  }
}

static void startAlarm(const char *l1, const char *l2) {
  if (millis() < alarmUntil) return;
  alarmUntil = millis() + ALARM_MS;
  Serial.printf("[BAO DONG] %s - %s\n", l1, l2);
  stateDirty = true;
  show(l1, l2);
}

// ---------- Luu tru ----------
static void saveCards() { prefs.putString("cards", cards); }
static bool cardKnown(const String &uid) {
  return (String(",") + cards + ",").indexOf(String(",") + uid + ",") >= 0;
}

// UID dang HEX khong dem so 0 (vi du: "A1B2C3D4")
static String uidString() {
  String s;
  for (byte i = 0; i < rfid.uid.size; i++) s += String(rfid.uid.uidByte[i], HEX);
  s.toUpperCase();
  return s;
}

// ---------- Ban phim ----------
static char scanKey() {
  for (uint8_t r = 0; r < 4; r++) {
    pinMode(ROW_PINS[r], OUTPUT);
    digitalWrite(ROW_PINS[r], LOW);
    delayMicroseconds(30);
    for (uint8_t c = 0; c < 3; c++) {
      if (digitalRead(COL_PINS[c]) == LOW) {
        pinMode(ROW_PINS[r], INPUT);
        return KEYMAP[r][c];
      }
    }
    pinMode(ROW_PINS[r], INPUT);
  }
  return 0;
}

static char getKey() {   // tra ve phim moi bam (co chong doi)
  static char last = 0;
  static uint32_t at = 0;
  char k = scanKey();
  if (k != last && millis() - at > 40) {
    last = k; at = millis();
    if (k) { beep(30); lastKeyAt = millis(); return k; }
  }
  return 0;
}

static char waitKey(uint32_t timeoutMs = 15000) {
  uint32_t t0 = millis();
  while (millis() - t0 < timeoutMs) { char k = getKey(); if (k) return k; delay(5); }
  return 0;
}

// ---------- RFID ----------
static bool readCard(String &uid) {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return false;
  uid = uidString();
  Serial.printf("[RFID] %s (0x%02X)\n", uid.c_str(), rfid.uid.sak);
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
  return true;
}

static void enrollCard() {
  show("Quet the moi");
  uint32_t t0 = millis();
  String uid;
  while (millis() - t0 < 15000) {
    if (readCard(uid)) {
      if (cardKnown(uid)) { show("The da co", uid.c_str()); beepFail(); return; }
      cards += (cards.length() ? "," : "") + uid;
      saveCards();
      show("Da luu the", uid.c_str());
      beepOk();
      return;
    }
    delay(20);
  }
  show("Het gio");
}

// ---------- Van tay ----------
static bool fpCapture(uint8_t slot, uint32_t timeoutMs) {
  uint32_t t0 = millis();
  while (millis() - t0 < timeoutMs) {
    if (finger.getImage() == FINGERPRINT_OK) return finger.image2Tz(slot) == FINGERPRINT_OK;
    delay(50);
  }
  return false;
}

static void enrollFinger() {
  if (!fpOk) { show("[VAN TAY] KHONG THAY"); beepFail(); return; }
  finger.getTemplateCount();
  uint16_t id = finger.templateCount + 1;
  show("Dat ngon tay lan 1");
  if (!fpCapture(1, 15000)) { show("Het gio"); beepFail(); return; }
  beep();
  show("Bo tay ra");
  while (finger.getImage() != FINGERPRINT_NOFINGER) delay(50);
  show("Dat lai ngon tay lan 2");
  if (!fpCapture(2, 15000)) { show("Het gio"); beepFail(); return; }
  if (finger.createModel() != FINGERPRINT_OK) { show("2 lan khong khop"); beepFail(); return; }
  if (finger.storeModel(id) != FINGERPRINT_OK) { show("Loi luu van tay"); beepFail(); return; }
  char buf[32];
  snprintf(buf, sizeof(buf), "Da luu van tay so %u", id);
  show(buf);
  beepOk();
}

static void checkFinger() {
  if (!fpOk) return;
  static uint32_t last = 0;
  if (millis() - last < 150) return;
  last = millis();
  if (finger.getImage() != FINGERPRINT_OK) return;
  if (finger.image2Tz() != FINGERPRINT_OK) return;
  if (finger.fingerSearch() == FINGERPRINT_OK) {
    char buf[24];
    snprintf(buf, sizeof(buf), "van tay %u", finger.fingerID);
    unlockDoor(buf);
  } else {
    wrongAttempt("van tay");
  }
  while (finger.getImage() != FINGERPRINT_NOFINGER) delay(50);
}

static bool beginFinger(int rx, int tx) {
  fpSerial.end();
  fpSerial.begin(FP_BAUD, SERIAL_8N1, rx, tx);
  delay(100);
  // khong goi finger.begin(): no mo lai UART1 voi chan mac dinh S3 (RX15/TX16)
  return finger.verifyPassword();
}

// ---------- Menu ----------
static void changePin() {
  show("PIN moi (4-8 so), # luu");
  String p;
  while (true) {
    char k = waitKey();
    if (!k) { show("Het gio"); return; }
    if (k == '#') break;
    if (k == '*') { p = ""; continue; }
    if (p.length() < 8) p += k;
  }
  if (p.length() < 4 || p.length() > 8) { show("PIN phai 4-8 so"); beepFail(); return; }
  pin = p;
  prefs.putString("pin", pin);
  show("Da doi PIN");
  beepOk();
}

static void menu() {
  show("1The 2VanTay 3PIN 4,5Xoa #");
  char k = waitKey();
  switch (k) {
    case '1': enrollCard(); break;
    case '2': enrollFinger(); break;
    case '3': changePin(); break;
    case '4': cards = ""; saveCards(); show("Da xoa het the/van tay", "(the)"); beepOk(); break;
    case '5':
      if (fpOk) finger.emptyDatabase();
      show("Da xoa het the/van tay", "(van tay)"); beepOk();
      break;
    default: break;
  }
  delay(1000);
  show(locked ? "# mo cua  * menu" : "Cua dang mo");
}

static void onKey(char k) {
  if (millis() < lockoutUntil) { show("Sai qua nhieu, cho..."); return; }
  if (k == '#') {
    if (input.length() && input == pin) unlockDoor("PIN");
    else if (input.length()) wrongAttempt("PIN");
    input = "";
  } else if (k == '*') {
    if (input.length() && input == pin) { input = ""; wrong = 0; menu(); }
    else if (input.length()) { input = ""; wrongAttempt("PIN"); }
    else show("Nhap PIN roi bam * de vao menu");
  } else if (input.length() < 8) {
    input += k;
    String stars;
    for (size_t i = 0; i < input.length(); i++) stars += '*';
    show("PIN:", stars.c_str());
  }
}

// ---------- Cam bien ----------
static void checkSensors() {
  // Nut EXIT
  static bool exitPrev = HIGH;
  bool e = digitalRead(PIN_EXIT);
  if (exitPrev == HIGH && e == LOW) unlockDoor("nut EXIT");
  exitPrev = e;

  // Cua bi mo trong luc dang khoa = pha cua
  static bool closedPrev = doorClosed();
  bool closed = doorClosed();
  if (closedPrev && !closed) {          // cua vua MO
    doorOpenedAt = millis();
    stateDirty = true;
    Serial.println("[MC-38] Cua MO");
    if (locked) { forcedOpen = true; startAlarm("CUA BI MO KHI DANG KHOA!", "PHA CUA!"); sendAlert("FORCED_OPEN", "Cua bi mo khi dang khoa"); }
    else sendAlert("DOOR_OPEN", "Cua dang mo");
  } else if (!closedPrev && closed) {   // cua vua DONG
    doorClosedAt = millis();
    heldOpen = false; forcedOpen = false;
    stateDirty = true;
    Serial.println("[MC-38] Cua DONG");
    if (!locked) sendAlert("NEED_LOCK", "Cua da dong - can chot cua");
    else sendAlert("DOOR_CLOSED", "Cua da dong");
  }
  if (!closed && !heldOpen && millis() - doorOpenedAt > HELD_OPEN_MS) {
    heldOpen = true; stateDirty = true;
    sendAlert("HELD_OPEN", "Cua de mo qua 30 giay");
  }
  closedPrev = closed;

  // Rung manh khi dang khoa
  static uint32_t winStart = 0;
  static uint8_t pulses = 0;
  static bool vibPrev = false;
  bool v = digitalRead(PIN_VIBRATION) == VIBRATION_LEVEL;
  if (v && !vibPrev) {
    if (millis() - winStart > VIB_WINDOW_MS) { winStart = millis(); pulses = 0; }
    if (++pulses >= VIB_PULSES && locked) { pulses = 0; tamper = true; startAlarm("CO RUNG!", "Phat hien rung manh"); sendAlert("TAMPER", "Phat hien rung manh khi dang khoa"); }
  }
  vibPrev = v;

  // Coi bao dong keu ngat quang
  if (millis() < alarmUntil) buzzer((millis() / 250) % 2 == 0);
  else if (alarmUntil) { alarmUntil = 0; buzzer(false); tamper = false; stateDirty = true; }
}

// ---------- Mang ----------
static void publishState() {
  bool open = !doorClosed();
  char buf[360];
  snprintf(buf, sizeof(buf),
           "{\"doorOpen\":%s,\"locked\":%s,\"boltCommand\":\"%s\",\"boltCommandCompleted\":true,"
           "\"boltFeedbackAvailable\":false,\"needLock\":%s,\"forcedOpen\":%s,\"heldOpen\":%s,"
           "\"tamper\":%s,\"alarm\":%s,\"fingerprintOnline\":%s,\"fingerprintCount\":%d,"
           "\"lastUnlockBy\":\"%s\",\"wifiRssi\":%d,\"uptimeMs\":%lu}",
           open ? "true" : "false", locked ? "true" : "false", locked ? "lock" : "unlock",
           (!open && !locked) ? "true" : "false", forcedOpen ? "true" : "false", heldOpen ? "true" : "false",
           tamper ? "true" : "false", millis() < alarmUntil ? "true" : "false", fpOk ? "true" : "false",
           fpOk ? (int)finger.templateCount : 0, lastBy.c_str(), net::rssi(), (unsigned long)millis());
  net::publish(T_TELEMETRY, buf);
}

static void handleNetwork() {
  if (net::justConnected) {
    net::justConnected = false;
    Serial.println("[MQTT] Da ket noi broker");
    net::subscribe(T_COMMAND);
    net::publish(T_STATUS, "{\"online\":true}", true, 1);
    stateDirty = true;
  }
  String topic, data;
  while (net::takeMessage(topic, data)) {
    data.trim();
    Serial.printf("[MQTT] lenh: %s\n", data.c_str());
    if (topic != T_COMMAND) continue;
    if (data == "unlock") unlockDoor("web/app");
    else if (data == "lock") lockDoor();
  }
  static uint32_t lastPub = 0;
  if (stateDirty || millis() - lastPub > 3000) {
    if (net::mqttConnected) { publishState(); stateDirty = false; }
    lastPub = millis();
  }
}

void setup() {
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, HIGH);   // giong ban goc: khoi dong de im
  Serial.begin(115200);
  delay(200);
  pinMode(PIN_EXIT, INPUT_PULLUP);
  pinMode(PIN_DOOR, INPUT_PULLUP);
  pinMode(PIN_VIBRATION, INPUT);
  for (uint8_t r = 0; r < 4; r++) pinMode(ROW_PINS[r], INPUT);
  for (uint8_t c = 0; c < 3; c++) pinMode(COL_PINS[c], INPUT_PULLUP);

  ledcSetup(SERVO_CHANNEL, SERVO_FREQ, SERVO_BITS);
  ledcAttachPin(PIN_SERVO, SERVO_CHANNEL);

  Serial.println("\n=== KHOA CUA THONG MINH ===");
  prefs.begin("lock", false);
  cards = prefs.getString("cards", DEFAULT_CARDS);
  pin = prefs.getString("pin", DEFAULT_PIN);
  Serial.printf("[CUA] PIN %d so | %d the da dang ky\n", pin.length(),
                cards.length() ? 1 + (int)std::count(cards.begin(), cards.end(), ',') : 0);

  Serial.println("[BOOT] RFID..."); Serial.flush();
  SPI.begin(RFID_SCK, RFID_MISO, RFID_MOSI, RFID_SS);
  rfid.PCD_Init();
  Serial.println("[BOOT] Van tay..."); Serial.flush();

  fpOk = beginFinger(FP_PIN_A, FP_PIN_B) || beginFinger(FP_PIN_B, FP_PIN_A);
  if (fpOk) {
    finger.getTemplateCount();
    Serial.printf("[VAN TAY] OK, da luu %d van tay\n", finger.templateCount);
  } else {
    Serial.println("[VAN TAY] KHONG THAY");
  }

  Serial.println("[BOOT] Servo..."); Serial.flush();
  lockDoor();
  beep(60, 1);
  doorClosedAt = millis();

  Serial.print("[WIFI] Dang ket noi");
  if (net::connectWifi("smart-door-lock")) Serial.printf("[WIFI] OK, IP %s\n", WiFi.localIP().toString().c_str());
  else Serial.println("[WIFI] Chua vao duoc, van chay offline va tu thu lai");
  net::startMqtt("smart-door-lock", T_STATUS, "{\"online\":false}");
}

void loop() {
  checkSensors();

  char k = getKey();
  if (k) onKey(k);
  if (input.length() && millis() - lastKeyAt > INPUT_TIMEOUT_MS) { input = ""; show("# mo cua  * menu"); }

  if (millis() >= lockoutUntil) {
    String uid;
    if (readCard(uid)) {
      if (cardKnown(uid)) unlockDoor("the");
      else wrongAttempt("the");
    }
    checkFinger();
  }

  // Tu chot: cua da dong du 2 s (va da mo khoa it nhat UNLOCK_MS de kip vao)
  if (!locked && doorClosed() && millis() - doorClosedAt > CLOSE_LOCK_DELAY_MS && millis() - unlockedAt > UNLOCK_MS) {
    Serial.println("[CUA] Cua da dong -> tu chot");
    lockDoor();
    sendAlert("LOCKED", "Da chot cua");
  }

  handleNetwork();
  delay(5);
}
