#pragma once

// ===== Chan (xac nhan tu ma may firmware goc) =====
#define PIN_FAN   26   // Ro-le / MOSFET quat
#define PIN_LED   2    // LED tren board, sang theo quat
#define FAN_ACTIVE_HIGH true   // UOC LUONG: HIGH = quat chay

// ===== Mang =====
#define HOSTNAME     "Quat-Bep"
#define MQTT_CLIENT  "fan-esp32"

// ===== Topic (giong firmware goc) =====
#define T_SENSOR     "home/environment-sensor/telemetry"   // nghe cam bien bep
#define T_COMMAND    "home/fan/command"
#define T_STATUS     "home/fan/status"
#define T_TELEMETRY  "home/fan/telemetry"

// ===== Logic tu dong (UOC LUONG - firmware goc khong luu ten hang so) =====
#define TEMP_HIGH_C          40.0f   // nhiet do coi la "cao"
#define ALERT_WARNING_LEVEL  2       // alertLevel >= 2 (WARNING/DANGER) -> bat quat
#define EXTRA_RUN_MS         30000   // "chay them cho thoang" sau khi het canh bao
#define SENSOR_TIMEOUT_MS    15000   // khong nghe cam bien qua lau -> "cho cam bien bep"
#define TELEMETRY_MS         5000
#define SELFTEST_MS          2000    // "Thu quat 2 giay" (doc tu log khoi dong)
