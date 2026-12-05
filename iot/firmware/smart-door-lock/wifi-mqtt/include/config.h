#pragma once
#include <Arduino.h>

// ===== Chan (xac nhan tu ma may firmware goc) =====
#define PIN_BUZZER     3    // coi kich muc THAP: khoi dong ghi HIGH = im
#define PIN_EXIT       2    // nut EXIT, INPUT_PULLUP, bam = LOW
#define PIN_DOOR       7    // MC-38 cua, INPUT_PULLUP
#define PIN_VIBRATION  4    // SW-420 DO, INPUT
#define PIN_SERVO      16   // servo khoa dang cam o GPIO16
#define SERVO_CHANNEL  0    // LEDC kenh 0, 50Hz, 14-bit
#define SERVO_FREQ     50
#define SERVO_BITS     14

// RC522: SPI.begin(SCK 12, MISO 13, MOSI 11, SS 9), RST 14
#define RFID_SCK   12
#define RFID_MISO  13
#define RFID_MOSI  11
#define RFID_SS    9
#define RFID_RST   14

// Ban phim 4x3: hang = INPUT (keo LOW khi quet), cot = INPUT_PULLUP
static const uint8_t ROW_PINS[4] = {48, 47, 42, 41};
static const uint8_t COL_PINS[3] = {40, 39, 38};
static const char KEYMAP[4][3] = {{'1', '2', '3'}, {'4', '5', '6'}, {'7', '8', '9'}, {'*', '0', '#'}};

// Van tay UART 57600: thu RX18/TX17 truoc, khong thay thi doi RX17/TX18
#define FP_BAUD    57600
#define FP_PIN_A   18
#define FP_PIN_B   17

// ===== Servo (lay theo smart-door-lock trong repo) =====
#define LOCK_US    500    // dau KHOA (het hanh trinh mot phia)
#define UNLOCK_US  2750   // dau MO   (het hanh trinh phia kia)

// ===== Mac dinh =====
#if __has_include("secrets.h")
#include "secrets.h"   // DEFAULT_CARDS / DEFAULT_PIN that (gitignored)
#endif
#ifndef DEFAULT_CARDS
#define DEFAULT_CARDS  ""     // ma the that dat trong include/secrets.h
#endif
#ifndef DEFAULT_PIN
#define DEFAULT_PIN    "1234"   // UOC LUONG: ban goc khong doc duoc PIN
#endif

// ===== Logic (UOC LUONG) =====
#define DOOR_CLOSED_LEVEL  LOW    // MC-38 cham nhau = LOW = cua dong
#define VIBRATION_LEVEL    HIGH   // SW-420 bao rung = HIGH
#define UNLOCK_MS          5000   // mo chot 5s roi tu khoa lai (khi cua da dong)
#define MAX_WRONG          5      // sai 5 lan -> "Tam khoa 30 giay"
#define LOCKOUT_MS         30000
#define VIB_WINDOW_MS      1000
#define VIB_PULSES         8      // so lan rung trong 1s de coi la "rung manh"
#define ALARM_MS           10000  // coi bao dong keu 10s
#define INPUT_TIMEOUT_MS   10000  // dang nhap PIN ma de im 10s thi xoa
