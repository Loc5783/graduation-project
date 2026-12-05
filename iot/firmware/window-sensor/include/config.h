#pragma once

// ===== Chan (xac nhan tu ma may firmware goc) =====
#define PIN_MC38        27   // cam bien tu, INPUT_PULLUP: LOW = 2 nua cham nhau = DA DONG
#define PIN_SERVO       25
#define SERVO_CHANNEL   2    // LEDC kenh 2, 50Hz, 14-bit (giong ban goc)
#define SERVO_FREQ      50
#define SERVO_BITS      14

// ===== Goc servo (UOC LUONG - chinh theo co cau that) =====
#define SERVO_OPEN_US   1500   // ~90 do
#define SERVO_CLOSE_US  500    // ~0 do
#define SERVO_HOLD_MS   1000   // giu xung 1s roi nha servo (ban goc co delay(1000) roi ledcWrite 0)

// ===== Mang =====
#define HOSTNAME     "Cua-So"
#define MQTT_CLIENT  "window-esp32"
#define T_COMMAND    "home/window-sensor/command"
#define T_STATUS     "home/window-sensor/status"
#define T_TELEMETRY  "home/window-sensor/telemetry"
#define T_ALERT      "home/window-sensor/alert"

// ===== Thoi gian (UOC LUONG) =====
#define CLOSE_CHECK_MS  5000   // sau lenh dong, cho 5s ma chua dong -> WINDOW_CLOSE_FAILED
#define TELEMETRY_MS    5000
#define DEBOUNCE_MS     150
