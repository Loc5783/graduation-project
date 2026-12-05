#pragma once
#include <Arduino.h>

// ===== Chan (xac nhan tu ma may firmware goc) =====
// Mic I2S0 (INMP441)
#define MIC_BCK     12
#define MIC_WS      13
#define MIC_DIN     14
// Loa I2S1 (MAX98357A)
#define SPK_BCK     4
#define SPK_WS      5
#define SPK_DOUT    7
#define PIN_LED     15
#define PIN_BUTTON  0    // nut BOOT, INPUT_PULLUP

// ===== Mang =====
#define HOSTNAME     "AI-Nha"
#define MQTT_CLIENT  "ai-nha-esp32s3"
#define T_STATUS     "home/ai-nha/status"
#define T_TELEMETRY  "home/ai-nha/telemetry"
#define T_COMMAND    "home/ai-nha/command"
#define AUDIO_URL    "http://192.168.137.1:8001/api/assistant/audio/"   // + <ma file> tu lenh MQTT

// ===== Am thanh =====
#define MIC_RATE        16000
#define SPK_RATE        16000   // UOC LUONG: dung khi file khong co header WAV (PCM 16-bit mono)
#define MAX_AUDIO_BYTES (2 * 1024 * 1024)   // toi da 2MB (~65 giay o 16kHz) trong PSRAM
#define VOLUME          0.8f    // UOC LUONG: 0.0 - 1.0
#define TELEMETRY_MS    5000
#define USE_BOARD_MIC   0       // 0 = dung mic laptop (khong can noi INMP441); 1 = dung mic tren board
