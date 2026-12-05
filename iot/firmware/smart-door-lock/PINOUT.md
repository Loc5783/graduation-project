# Khóa cửa thông minh – cấu hình chân

Board: **ESP32-S3 N16R8**, cổng USB gốc (log Serial cần `-DARDUINO_USB_CDC_ON_BOOT=1`)

| Linh kiện | Chân linh kiện | Nối vào ESP32-S3 | Ghi chú |
|---|---|---|---|
| Servo chốt MG90S | Cam (tín hiệu) | **GPIO16** | LEDC kênh 4, 50Hz; chốt 500µs (0°) / mở 2750µs; quay dần 40µs/8ms (~0,45 s) |
| | Đỏ / Nâu | 5V / GND | Quay giật thẳng một phát sẽ sụt áp làm reset board |
| OLED 1.3" **SH1106** | SDA | **GPIO5** | I2C 0x3C. Không phải SSD1306 (dùng driver SSD1306 sẽ ra nhiễu) |
| | SCL | **GPIO6** | |
| | VCC / GND | 3V3 / GND | |
| RFID RC522 | SDA (SS) | **GPIO9** | |
| | SCK | **GPIO12** | |
| | MOSI | **GPIO11** | |
| | MISO | **GPIO13** | |
| | RST | **GPIO14** | |
| | 3.3V / GND | 3V3 / GND | **Không cắm 5V** |
| Vân tay AS608 | TX (sensor) | **GPIO18** | UART1 57600; code tự thử đảo 17/18 |
| | RX (sensor) | **GPIO17** | |
| | VCC / GND | 3V3 / GND | |
| Bàn phím 4×3 | Hàng 1–4 (123, 456, 789, *0#) | **GPIO48, 47, 42, 41** | Hàng: INPUT_PULLUP, kéo LOW khi quét |
| | Cột 1–3 | **GPIO40, 39, 38** | Cột: INPUT_PULLUP |
| Còi | I/O | **GPIO3** | Kích mức THẤP |
| Rung SW-420 | DO | **GPIO4** | Đếm xung bằng ngắt (CHANGE) |
| Nút EXIT | 2 chân | **GPIO2** + GND | INPUT_PULLUP, bấm = mở cửa |
| MC-38 cửa | 2 dây | **GPIO7** + GND | INPUT_PULLUP, LOW = cửa đóng |

## Lưu ý quan trọng trên ESP32-S3

**Không gọi `finger.begin()`**. Hàm này gọi `Serial1.begin(baud)` không kèm chân, nên UART1 bị đưa về chân mặc định RX15/TX16. Kết quả là chân servo GPIO16 bị chiếm và cảm biến vân tay mất kết nối. Chỉ dùng `Serial1.begin(57600, SERIAL_8N1, rx, tx)` rồi `finger.verifyPassword()`.
