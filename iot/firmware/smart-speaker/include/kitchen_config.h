#pragma once
#include <Arduino.h>

// Cam bien bep (SMART KITCHEN V1) chay chung tren ESP AI Nha (ESP32-S3 N16R8) tu 06/12/2026,
// vi board ESP32 rieng cua cam bien bep bi hong. Chi DOI SO CHAN; logic, nguong, topic giu nguyen
// nhu iot/firmware/environment-sensor/include/config.h.
// Chan AI Nha dang dung (KHONG dung lai): 0 4 5 7 12 13 14 15.
// Chan ESP32-S3 khong dung duoc: 26-37 (flash + PSRAM OPI), 19/20 (USB), 43/44 (UART log), 3/45/46 (khoi dong).
//
// File nay trung ten macro voi config.h (T_STATUS, T_TELEMETRY, TELEMETRY_MS) nen chi include
// trong src/kitchen_sensor.cpp.
#ifdef MIC_BCK
#error "kitchen_config.h khong duoc include chung voi config.h cua AI Nha"
#endif

// ===== Chan (ESP32-S3) =====          chan cu tren board ESP32 rieng
#define PIN_MQ2      1    // cu: 35  ADC1 (S3 chi doc analog khi bat Wi-Fi o GPIO1-10), suy hao 11dB
#define PIN_DHT      2    // cu: 4   DHT11
#define PIN_BUZZER   21   // cu: 18  muc CAO = keu
// TFT ST7735 noi kieu SPI mem: Adafruit_ST7735(CS, DC, MOSI, SCLK, RST)
#define TFT_CS       16   // cu: 5
#define TFT_DC       8    // cu: 27
#define TFT_MOSI     17   // cu: 13
#define TFT_SCLK     18   // cu: 14
#define TFT_RST      9    // cu: 26
#define TFT_INIT_TAB INITR_BLACKTAB      // man 1.8" 160x128 (giong code nhom). Man 1.44" thi doi INITR_144GREENTAB
#define TFT_ROTATION 1                   // UOC LUONG

// ===== Mang ===== (giu nguyen topic -> web/app/backend va quat bep khong phai sua)
// Wi-Fi do AI Nha ket noi; cam bien bep dung ket noi MQTT rieng (kitchen_mqtt.h) de co LWT rieng.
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
