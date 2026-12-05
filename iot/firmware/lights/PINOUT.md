# Đèn 5 khu vực – cấu hình chân

Board: **ESP32 DevKit** – mỗi khu 2 đèn, bật/tắt cùng lúc

| Khu vực | Đèn 1 | Đèn 2 |
|---|---|---|
| Phòng khách | **GPIO32** | **GPIO23** |
| Bếp | **GPIO33** | **GPIO22** |
| Cầu thang | **GPIO25** | **GPIO21** |
| Phòng học | **GPIO26** | **GPIO19** |
| Phòng ngủ | **GPIO27** | **GPIO18** |

Mỗi đèn: GPIO → điện trở 220Ω → chân dài LED, chân ngắn → GND. Mức CAO = sáng. Dùng relay thì GPIO → IN relay.
