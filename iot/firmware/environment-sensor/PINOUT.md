# Cảm biến bếp (SMART KITCHEN V1) – cấu hình chân

Board: **ESP32 DevKit** (1 board: MQ-2 + DHT11 + còi + TFT ST7735)

| Linh kiện | Chân linh kiện | Nối vào ESP32 | Ghi chú |
|---|---|---|---|
| MQ-2 | AO | **GPIO35** | Nên qua cầu chia áp 10k/20k (AO lên tới 5V) |
| | DO | – | Bỏ trống |
| | VCC | 5V | Sợi đốt cần 5V |
| | GND | GND | |
| DHT11 | DATA | **GPIO4** | Cảm biến trần thêm trở 10k lên 3V3 |
| | VCC | 3V3 | |
| | GND | GND | |
| Còi | + | **GPIO18** | Mức CAO = kêu; còi to thì qua transistor NPN |
| | − | GND | |
| TFT ST7735 | SCK | **GPIO14** | SPI mềm |
| | SDA/MOSI | **GPIO13** | |
| | CS | **GPIO5** | |
| | A0/DC | **GPIO27** | |
| | RESET | **GPIO26** | |
| | LED/BL | 3V3 | Đèn nền |
| | VCC | 3V3 | |
| | GND | GND | |
