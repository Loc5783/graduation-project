# AI Nhà (loa thông minh) – cấu hình chân

Board: **ESP32-S3 N16R8** (flash 16MB, PSRAM OPI)

| Linh kiện | Chân linh kiện | Nối vào ESP32-S3 | Ghi chú |
|---|---|---|---|
| Mic I2S INMP441 | SCK | **GPIO12** | I2S0 |
| | WS | **GPIO13** | |
| | SD | **GPIO14** | |
| | L/R | GND | Code tự chọn kênh có tiếng |
| | VDD | 3V3 | **Không cắm 5V** |
| | GND | GND | |
| Khuếch đại MAX98357A | BCLK | **GPIO4** | I2S1 |
| | LRC | **GPIO5** | |
| | DIN | **GPIO7** | |
| | SD | – | Để trống = bật (trộn L+R); nối GND = tắt tiếng |
| | GAIN | – | Trống 9dB · GND 12dB · VIN 6dB |
| | VIN | 5V | |
| | GND | GND | |
| | SPK+ / SPK− | Loa | 4–8Ω, 3W |
| LED báo | + (qua 220Ω) | **GPIO15** | Chân − về GND |
| Nút | – | **GPIO0** | Nút BOOT trên board |
