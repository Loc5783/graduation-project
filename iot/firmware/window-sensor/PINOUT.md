# Cửa sổ thông minh – cấu hình chân

Board: **ESP32 DevKit**

| Linh kiện | Chân linh kiện | Nối vào ESP32 | Ghi chú |
|---|---|---|---|
| Công tắc từ MC-38 | Dây 1 | **GPIO27** | INPUT_PULLUP, không phân cực |
| | Dây 2 | GND | 2 nửa sát nhau (LOW) = ĐÃ ĐÓNG |
| Servo SG90/MG90 | Cam (tín hiệu) | **GPIO25** | LEDC kênh 2, 50Hz, 14-bit |
| | Đỏ | 5V | Servo giật thì dùng nguồn 5V riêng, chung GND |
| | Nâu | GND | |
