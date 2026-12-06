# Firmware ESP32 (bản đang chạy trên board thật)

Cập nhật: 05/12/2026. Mỗi thư mục là một project PlatformIO, kèm `README.md` (MQTT, hoạt động) và `PINOUT.md` (nối chân).

| # | Thiết bị | Thư mục | Device id (topic `home/<id>/…`) | Board | Cổng nạp trên máy gốc | Lệnh nhận |
|---|---|---|---|---|---|---|
| 1 | AI Nhà (loa) **+ cảm biến bếp** | `smart-speaker/` | `ai-nha` và `environment-sensor` | ESP32-S3 N16R8 | COM7, cổng UART (CH343) | `TONE:ready\|ok\|fail\|timeout` |
| 2 | Cảm biến bếp (MQ-2, DHT11, còi, TFT) | ~~`environment-sensor/`~~ → chạy trên board AI Nhà từ 06/12 | `environment-sensor` | ~~ESP32 DevKit~~ (hỏng) | – | không |
| 3 | Quạt bếp | `kitchen-fan/` | `fan` | ESP32 DevKit | COM5 | `ON`, `OFF`, `auto` |
| 4 | Đèn 5 phòng | `lights/` | `lights` | ESP32 DevKit | COM5 | `ROOM:<0-4>:<0\|1>`, `ALL:<0\|1>` |
| 5 | Cửa sổ thông minh (MC-38, servo) | `window-sensor/` | `window-sensor` | ESP32 DevKit | COM5 | `open`, `close` |
| 6 | Thùng rác (HC-SR04, LED, TFT) | `smart-bin/` | `smart-bin` | ESP32 DevKit | COM5 | không |
| 7 | Khóa cửa (phím, vân tay, RFID, OLED, servo) | `smart-door-lock/` | `smart-door-lock` | ESP32-S3 | COM10, cổng USB gốc | `lock`, `unlock` |

Số COM chỉ đúng trên máy gốc (các board ESP32 DevKit được cắm lần lượt vào cùng một cổng). Máy khác: xem Device Manager.

`smart-plug/` và `smart-curtain/` là firmware cũ của nhóm, chưa nối với hệ thống hiện tại.

**06/12/2026:** board ESP32 riêng của cảm biến bếp hỏng. MQ-2, DHT11, còi và TFT chuyển sang chạy chung ESP AI Nhà: code ở `smart-speaker/src/kitchen_sensor.cpp`, chân mới ở `smart-speaker/PINOUT.md`. Topic `home/environment-sensor/*` giữ nguyên nên backend, web, app và quạt bếp không phải sửa. Thư mục `environment-sensor/` giữ lại để đối chiếu.

## Mạng chung

- Tất cả board vào **hotspot của laptop**: Windows Mobile Hotspot, SSID `uauauauauauaua`, **băng tần 2.4 GHz** (ESP32 không bắt được 5 GHz). Mật khẩu: hỏi chủ dự án, không ghi vào git.
- Laptop phát hotspot luôn có IP `192.168.137.1`. Firmware kết nối broker `mqtt://192.168.137.1:1883`, không đăng nhập.
- Broker: backend tự mở broker nhúng (`aedes`) ở `0.0.0.0:1883` khi máy chưa có broker. Nếu máy đã cài mosquitto chỉ nghe `127.0.0.1`, ESP sẽ không vào được: tắt dịch vụ mosquitto (cách dễ nhất) hoặc cấu hình nó `listener 1883 0.0.0.0` và `allow_anonymous true` (firmware không đăng nhập MQTT; file `iot/mqtt/mosquitto.conf.example` của nhóm đang bắt đăng nhập nên không dùng được với các board này).
- Board đã nạp sẵn nên **không cần nạp lại** để chạy demo. Chỉ cần hotspot đúng tên/mật khẩu và backend đang chạy.

## Nạp lại một board

1. Cài PlatformIO (VS Code extension hoặc `pip install platformio`).
2. Tạo file cấu hình riêng (đã bị `.gitignore` chặn, không commit):
   - các thư mục có `include/secrets.example.h`: chép thành `include/secrets.h`, điền `WIFI_PASS`;
   - `smart-bin/`: chép `src/wifi_config.example.h` → `src/wifi_config.h` và `src/mqtt_config.example.h` → `src/mqtt_config.h`, điền mật khẩu;
   - khóa cửa: điền thêm mã thẻ RFID vào `DEFAULT_CARDS` (mã PIN mặc định `1234` nằm trong `src/main.cpp`).
3. Build và nạp:

```powershell
cd iot\firmware\<thư-mục>
pio run                                   # chỉ build
pio run -t upload --upload-port COM5      # nạp, sửa COM theo máy
pio device monitor -b 115200 -p COM5      # xem log
```

Thiếu `secrets.h` thì code vẫn build được nhưng board sẽ không vào được Wi-Fi.

## Lỗi hay gặp khi nạp

- **"Wrong boot mode" / không kết nối được chip:** giữ nút BOOT trên board khi PlatformIO hiện `Connecting...`, nhả khi bắt đầu ghi.
- **ESP32-S3 không hiện log:** `ARDUINO_USB_CDC_ON_BOOT=1` đưa log ra cổng USB gốc, `=0` đưa log ra cổng UART (CH343). AI Nhà đang dùng `0`, khóa cửa dùng `1`.
- **Khóa cửa báo "CreateProcess" khi build:** lệnh biên dịch vượt 32767 ký tự. `platformio.ini` đã đặt `build_dir`, `libdeps_dir`, `packages_dir` ở `C:/pio/...`; lần đầu PlatformIO tự tải gói vào `C:/pio/pk`. Không thêm `-I` vào `build_flags`.
- **Khóa cửa mất vân tay / servo đứng:** không gọi `finger.begin()` trên ESP32-S3. Xem `smart-door-lock/README.md`.
