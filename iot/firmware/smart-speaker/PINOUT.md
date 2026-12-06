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

## Cảm biến bếp chạy chung board (từ 06/12/2026)

Board ESP32 riêng của cảm biến bếp bị hỏng, nên MQ-2, DHT11, còi và TFT chuyển sang board này. Logic và topic MQTT (`home/environment-sensor/*`) giữ nguyên, quạt bếp vẫn chạy ESP riêng như cũ. Chân trong code: `include/kitchen_config.h`.

| Linh kiện | Chân linh kiện | Nối vào ESP32-S3 | Chân cũ (ESP32 riêng) | Ghi chú |
|---|---|---|---|---|
| MQ-2 | AO | **GPIO1** | 35 | **Bắt buộc chia áp**: AO – 10k – GPIO1 – 20k – GND (AO lên tới 5V, chân S3 tối đa 3,3V) |
| | DO | – | – | Bỏ trống |
| | VCC | 5V | 5V | Sợi đốt ~150 mA |
| | GND | GND | GND | |
| DHT11 | DATA | **GPIO2** | 4 | Cảm biến trần thêm trở 10k lên 3V3 |
| | VCC | 3V3 | 3V3 | |
| | GND | GND | GND | |
| Còi | + | **GPIO21** | 18 | Mức CAO = kêu; còi to thì qua transistor NPN |
| | − | GND | GND | |
| TFT ST7735 | SCK | **GPIO18** | 14 | SPI mềm |
| | SDA/MOSI | **GPIO17** | 13 | |
| | CS | **GPIO16** | 5 | |
| | A0/DC | **GPIO8** | 27 | |
| | RESET | **GPIO9** | 26 | |
| | LED/BL | 3V3 | 3V3 | Đèn nền |
| | VCC | 3V3 | 3V3 | |
| | GND | GND | GND | |

Không dùng cho cảm biến bếp: chân AI Nhà đang dùng (0, 4, 5, 7, 12, 13, 14, 15), GPIO26–37 (flash + PSRAM OPI, nên GPIO35 cũ không dùng được), GPIO19/20 (USB), GPIO43/44 (UART log), GPIO3/45/46 (chân khởi động). MQ-2 phải nằm ở GPIO1–10 (ADC1) vì ADC2 không đọc được khi bật Wi-Fi.

Lưu ý khi đấu:

- **Nguồn:** sợi đốt MQ-2 (~150 mA) cộng loa 3W lúc phát to có thể làm sụt áp cổng USB laptop, gây board tự khởi động lại. Nên cấp 5V ≥ 2A, hoặc cấp MQ-2 nguồn 5V riêng và nối chung GND.
- **Số ADC gas:** ADC của ESP32-S3 khác ESP32 thường, nên cùng nồng độ gas có thể ra số hơi khác board cũ. Ngưỡng vẫn giữ 1200 (cảnh báo) / 2200 (nguy hiểm). Sau khi nạp, xem dòng `Gas ADC` trên TFT lúc không khí sạch (đã sấy đủ 2 phút); nếu số cao bất thường thì chỉnh `GAS_WARNING`/`GAS_DANGER` trong `include/kitchen_config.h`.
