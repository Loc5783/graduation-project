#pragma once
#include <Arduino.h>

// ===== Chan (xac nhan tu ma may firmware goc) =====
#define PIN_MQ2      35   // ADC 12-bit, suy hao 11dB
#define PIN_DHT      4    // DHT11
#define PIN_BUZZER   18   // muc CAO = keu
// TFT ST7735 noi kieu SPI mem: Adafruit_ST7735(CS, DC, MOSI, SCLK, RST)
#define TFT_CS       5
#define TFT_DC       27
#define TFT_MOSI     13
#define TFT_SCLK     14
#define TFT_RST      26
#define TFT_INIT_TAB INITR_BLACKTAB      // man 1.8" 160x128 (giong code nhom). Man 1.44" thi doi INITR_144GREENTAB
#define TFT_ROTATION 1                   // UOC LUONG

// ===== Mang =====
#define HOSTNAME     "kitchen_net"
#define T_STATUS     "home/environment-sensor/status"
#define T_TELEMETRY  "home/environment-sensor/telemetry"
#define T_ALERT      "home/environment-sensor/alert"

// ===== Thoi gian =====
#define WARMUP_MS        120000  // say MQ-2 2 phut: 20 giay chua du, so con cao -> bao gia
#define DHT_INTERVAL_MS  2000
#define SAMPLE_MS        50
#define FILTER_SIZE      16      // UOC LUONG: trung binh 16 mau
#define TELEMETRY_MS     2000    // UOC LUONG
#define SCREEN_MS        1000

// ===== Nguong (theo code environment-sensor trong repo) =====
#define GAS_WARNING      1200    // gas >= 1200 -> canh bao, coi keu ngat quang
#define GAS_DANGER       2200    // gas >= 2200 -> nguy hiem, coi keu lien tuc
#define GAS_HYST         100
#define TEMP_HIGH_C      40.0f   // >= 40 do C -> coi keu
#define TEMP_HYST_C      2.0f    // UOC LUONG

enum AlertLevel : uint8_t { LEVEL_WARMUP = 0, LEVEL_SAFE = 1, LEVEL_WARNING = 2, LEVEL_DANGER = 3 };
