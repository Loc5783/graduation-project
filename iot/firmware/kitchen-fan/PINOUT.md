# Quạt bếp – cấu hình chân

Board: **ESP32 DevKit**

| Linh kiện | Chân linh kiện | Nối vào ESP32 | Ghi chú |
|---|---|---|---|
| Relay 1 kênh (hoặc MOSFET) | IN | **GPIO26** | Mức CAO = bật quạt |
| | VCC | 5V | |
| | GND | GND | |
| Quạt | Dây + | Relay COM, NO → nguồn + | Relay đóng/ngắt dây dương |
| | Dây − | Nguồn quạt − | Nguồn quạt riêng 5V/12V |
| LED báo | – | **GPIO2** | LED có sẵn trên board |
