#pragma once
#include <Arduino.h>

#define HOSTNAME     "Den-5-Khu-Vuc"
#define MQTT_CLIENT  "lights-esp32"

#define T_COMMAND    "home/lights/command"
#define T_STATUS     "home/lights/status"
#define T_TELEMETRY  "home/lights/telemetry"

#define LIGHT_ACTIVE_HIGH true   // UOC LUONG: HIGH = den sang
#define TELEMETRY_MS      5000   // UOC LUONG

struct Room {
  const char *id;
  const char *name;
  uint8_t pinA;
  uint8_t pinB;
  bool on;
};

// Bang khu vuc - doc NGUYEN VAN tu vung du lieu cua firmware goc
static Room ROOMS[] = {
  {"living",  "Phong khach",    32, 23, false},
  {"kitchen", "Phong bep",      33, 22, false},
  {"stairs",  "Cau thang",      25, 21, false},
  {"study",   "Phong lam viec", 26, 19, false},
  {"bedroom", "Phong ngu",      27, 18, false},
};
static const int ROOM_COUNT = sizeof(ROOMS) / sizeof(ROOMS[0]);
