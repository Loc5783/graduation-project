# Smart bin - PlatformIO

Open this complete project folder in VS Code with PlatformIO. The first build
downloads the two TFT libraries automatically.

## ESP32 wiring

| Device pin | Connect to ESP32 / power |
|---|---|
| HC-SR04 VCC | VIN (5 V from ESP32 USB) |
| HC-SR04 GND | GND |
| HC-SR04 TRIG | D26 / GPIO26 |
| HC-SR04 ECHO | 2.2k resistor -> D34 / GPIO34 |
| D34 / GPIO34 | 3.3k resistor -> GND |
| TFT LED | 3V3 |
| TFT SCK | D18 / GPIO18 |
| TFT SDA | D23 / GPIO23 |
| TFT A0 | D16 / GPIO16 |
| TFT RESET | D17 / GPIO17 |
| TFT CS | D5 / GPIO5 |
| TFT GND | GND |
| TFT VCC | 3V3 |
| Green LED anode | D27 / GPIO27 through 220-330 ohm resistor |
| Yellow LED anode | D32 / GPIO32 through 220-330 ohm resistor |
| Red LED anode | D33 / GPIO33 through 220-330 ohm resistor |
| All LED cathodes | GND |

All grounds must be connected together: ESP32 GND, HC-SR04 GND and TFT GND.
The bin no longer has a servo/lid (removed 2026-12-05): it only measures and sends alerts. Do not connect HC-SR04 ECHO directly to ESP32.

Each LED must have its own 220-330 ohm series resistor. Never connect an LED
directly between a GPIO and GND.

## Sensor placement and calibration

Mount HC-SR04 at the top inside the bin, pointing straight down. In
`src/main.cpp`, change these values to match the real bin:

- `EMPTY_DISTANCE_CM`: sensor-to-bottom distance with an empty bin (default 17.5 cm: measured empty depth ~16.5 cm + 1 cm margin)
- `FULL_DISTANCE_CM`: sensor-to-trash distance considered full (default 5 cm)

## Behaviour

- 0-49%: green LED, TFT shows LOW.
- 50-79%: yellow LED, TFT shows MEDIUM.
- 80-100%: red LED, TFT shows FULL. The full flag clears when the level falls to 75% or less.
- TFT shows trash percentage, status, and a fill bar.

## MQTT (web và app)

Broker `192.168.137.1:1883` (laptop phát hotspot), không đăng nhập.

| Topic | Nội dung |
|---|---|
| `home/smart-bin/status` | `{"online":true\|false}` (retain, LWT) |
| `home/smart-bin/telemetry` | `{"sensorOk","distanceCm","fillPercent","level":"low\|medium\|full\|error","full","uptimeMs"}` |
| `home/smart-bin/alert` | `code`: `BIN_FULL` (vừa đầy) hoặc `BIN_EMPTIED` (đã đổ), gửi một lần mỗi khi đổi |

Thùng rác không nhận lệnh: web/app chỉ hiển thị mức rác và cảnh báo.

## Local web page

The ESP32 also creates the Wi-Fi network `SmartBin-Local`. Connect a phone or
laptop to it with the password in the local `src/wifi_config.h` file, then open
`http://192.168.4.1` in a browser. This works without a laptop server or
Internet. The page shows the measured fill level (no buttons).

Before building, copy `src/wifi_config.example.h` to `src/wifi_config.h` and
`src/mqtt_config.example.h` to `src/mqtt_config.h` (both gitignored), then fill
in the hotspot password.

To upload from PlatformIO: open this folder, select `esp32dev`, then press
**Upload**. Use **Monitor** at 115200 baud to see the Wi-Fi address. You can
also run `platformio.exe run -e esp32dev -t upload --upload-port COM5` if
the bin board currently appears as COM5; check Device Manager when the port
changes.
