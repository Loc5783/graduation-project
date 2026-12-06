# AI Nhà – firmware

Viết lại từ firmware đang chạy trên board thật. Chế độ **LOA**: mic laptop nghe, board chỉ phát tiếng.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Mạng

- Wi-Fi: hotspot laptop (SSID/mật khẩu đặt trong `include/secrets.h`, không đưa lên git)
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập. Status gửi retain, có LWT `online:false`

## MQTT

| Topic | Nội dung |
|---|---|
| `home/ai-nha/command` | `TONE:ready\|ok\|fail\|timeout`, hoặc mã file audio → tải `http://192.168.137.1:8001/api/assistant/audio/<mã>` rồi phát (WAV hoặc PCM 16-bit) |
| `home/ai-nha/status` | `{"deviceId":"ai-nha","online":true\|false}` (retain) |
| `home/ai-nha/telemetry` | `{"deviceId":"ai-nha","state":"starting\|listening\|speaking\|speaker","lastText","noiseFloor","wifiRssi","uptimeMs"}` |

Lưu ý: web hiện đang dùng `home/smart-speaker/*`, board thật dùng `home/ai-nha/*`.

## Cảm biến bếp chạy chung board (từ 06/12/2026)

Board ESP32 riêng của cảm biến bếp bị hỏng, nên MQ-2, DHT11, còi và TFT chạy trên board này. Nối chân: xem [PINOUT.md](PINOUT.md).

- Code: `src/kitchen_sensor.cpp`, chép từ `../environment-sensor/src/main.cpp`. Logic, ngưỡng, topic và JSON giữ nguyên; chân ở `include/kitchen_config.h`.
- Chạy trong **task FreeRTOS riêng**. Khi AI Nhà đang tải và phát câu trả lời (chặn `loop()` tới 30 giây), cảm biến gas và còi vẫn chạy, quạt bếp vẫn nhận được số đo (quạt tự tắt nếu 15 giây không nghe cảm biến).
- Dùng **kết nối MQTT thứ hai** (`include/kitchen_mqtt.h`, client id `kitchen-sensor-<MAC>`) để có LWT riêng: mất điện thì broker báo cả `home/ai-nha/status` lẫn `home/environment-sensor/status` là `online:false`.
- Topic giữ nguyên nên backend, web, app và quạt bếp không phải sửa: `home/environment-sensor/status` (retain, LWT), `.../telemetry` (2 giây/lần), `.../alert` (`GAS_LEAK_WARNING`, `GAS_LEAK_DANGER`, `GAS_NORMALIZED`, `TEMP_HIGH_WARNING`, `TEMP_NORMALIZED`).
- Log Serial của cảm biến bếp có tiền tố `[BEP]`.

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

`platformio.ini` đặt thư mục build, thư viện và gói ở `C:/pio/...` (giống khóa cửa), vì thêm thư viện cảm biến bếp làm lệnh biên dịch vượt 32767 ký tự ("CreateProcess" trên Windows). Lần đầu PlatformIO tự tải gói vào `C:/pio/pk`.

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
