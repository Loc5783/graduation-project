# Thùng rác thông minh – cấu hình chân

Board: **ESP32 DevKit**

| Linh kiện | Chân linh kiện | Nối vào ESP32 | Ghi chú |
|---|---|---|---|
| Servo nắp SG90 | Cam (tín hiệu) | **GPIO25** | |
| | Đỏ | 5V | |
| | Nâu | GND | |
| HC-SR04 | TRIG | **GPIO26** | |
| | ECHO | **GPIO34** | **Bắt buộc chia áp**: ECHO – 1k – GPIO34 – 2k – GND |
| | VCC | 5V | |
| | GND | GND | |
| LED xanh lá | + (qua 220Ω) | **GPIO27** | Ít rác |
| LED vàng | + (qua 220Ω) | **GPIO32** | Rác vừa |
| LED đỏ | + (qua 220Ω) | **GPIO33** | Đầy; chân − của 3 LED về GND |
| TFT ST7735 1.44" | SCK | **GPIO18** | SPI cứng |
| | SDA/MOSI | **GPIO23** | |
| | CS | **GPIO5** | |
| | A0/DC | **GPIO16** | |
| | RESET | **GPIO17** | |
| | LED/BL | 3V3 | |
| | VCC | 3V3 | |
| | GND | GND | |

## Cấu hình mạng đang chạy trên board thật

Chép `src/wifi_config.example.h` → `src/wifi_config.h` và `src/mqtt_config.example.h` → `src/mqtt_config.h` (2 file này gitignored), điền:

| Mục | Giá trị trên board |
|---|---|
| Wi-Fi | hotspot laptop (giống các thiết bị khác) |
| AP riêng | `SmartBin-Local` / (mật khẩu trong `wifi_config.h`) |
| MQTT | `192.168.137.1:1883`, không đăng nhập |
