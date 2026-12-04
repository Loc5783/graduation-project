# Khóa cửa thông minh – cấu hình chân

Board: **ESP32-S3** (chạy offline, không Wi-Fi/MQTT)

| Linh kiện | Chân linh kiện | Nối vào ESP32-S3 | Ghi chú |
|---|---|---|---|
| RFID RC522 | SDA (SS) | **GPIO9** | |
| | SCK | **GPIO12** | |
| | MOSI | **GPIO11** | |
| | MISO | **GPIO13** | |
| | RST | **GPIO14** | |
| | IRQ | – | Bỏ trống |
| | 3.3V | 3V3 | **Không cắm 5V** |
| | GND | GND | |
| Vân tay AS608 | TX (sensor) | **GPIO18** | UART 57600; code tự thử đảo 17/18 |
| | RX (sensor) | **GPIO17** | |
| | VCC | 3V3 | R307 thì 5V |
| | GND | GND | |
| Servo chốt | Cam (tín hiệu) | **GPIO15** | LEDC kênh 0, 50Hz, 14-bit; khóa 570µs / mở 2425µs |
| | Đỏ | 5V | |
| | Nâu | GND | |
| Bàn phím 4×3 | Hàng 1 (1 2 3) | **GPIO48** | Hàng: INPUT, kéo LOW khi quét |
| | Hàng 2 (4 5 6) | **GPIO47** | |
| | Hàng 3 (7 8 9) | **GPIO42** | |
| | Hàng 4 (* 0 #) | **GPIO41** | |
| | Cột 1 (1 4 7 *) | **GPIO40** | Cột: INPUT_PULLUP |
| | Cột 2 (2 5 8 0) | **GPIO39** | |
| | Cột 3 (3 6 9 #) | **GPIO38** | |
| Còi | I/O | **GPIO3** | Module kích mức THẤP (khởi động để HIGH = im) |
| | VCC | 3V3 | |
| | GND | GND | |
| Rung SW-420 | DO | **GPIO4** | |
| | VCC / GND | 3V3 / GND | |
| Nút EXIT | 2 chân | **GPIO2** + GND | INPUT_PULLUP, bấm = mở cửa |
| MC-38 cửa | 2 dây | **GPIO7** + GND | INPUT_PULLUP, báo cửa đóng/mở |

Dây bàn phím màng thường xếp lẫn hàng/cột: bấm phím rồi đo thông mạch để xác định.
