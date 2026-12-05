# Khóa cửa thông minh – firmware

Thư mục này là **bản đang chạy trên board thật** (ESP32-S3), có Wi-Fi/MQTT để nối web và app. Mất Wi-Fi thì khóa vẫn chạy như bản offline. Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Hoạt động

- **Mở cửa** bằng một trong bốn cách:
  - nhập mã rồi bấm `#` (mặc định `1234`, `*` để xóa);
  - vân tay đã đăng ký;
  - thẻ RFID nằm trong `DEFAULT_CARDS`;
  - nút EXIT bên trong.
- **Màn OLED** hiện tiếng Việt: trạng thái khóa, các số đang bấm, "MỞ CỬA", "ĐÃ CHỐT", "SAI MÃ", "THẺ LẠ", "SAI VÂN TAY".
- **Tự chốt:**
  - cửa mở ra rồi đóng lại (MC-38) thì chốt sau 0,5 giây;
  - mở khóa mà không mở cửa thì chốt sau 10 giây.
- **Báo động 10 giây:**
  - cửa bị mở khi đang chốt: "CẢNH BÁO! Cửa bị mở!";
  - rung mạnh khi đang chốt (từ 4 xung/giây trở lên): "CÓ RUNG!". Nếu quá nhạy, tăng `VIB_PULSES` hoặc vặn chiết áp trên SW-420.

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (file này không đưa lên git) rồi điền mật khẩu Wi-Fi hotspot vào `WIFI_PASS` và mã thẻ vào `DEFAULT_CARDS`.

Vân tay được lưu trong cảm biến AS608, đăng ký bằng tool riêng.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Cắm cáp vào cổng USB gốc của ESP32-S3 (máy gốc là COM10). Nếu PlatformIO chọn sai cổng: `pio run -t upload --upload-port COMx`.

`platformio.ini` đặt `build_dir`, `libdeps_dir` và `packages_dir` ở `C:/pio/...` để đường dẫn ngắn. Lý do: trên Windows, lệnh biên dịch dài quá 32767 ký tự sẽ báo lỗi "CreateProcess". Máy mới: PlatformIO tự tải gói vào `C:/pio/pk` ở lần build đầu. Thư viện chữ tiếng Việt (U8g2_for_Adafruit_GFX) được chép thẳng vào `src/` cũng vì lý do này. Không thêm cờ `-I` vào `build_flags`: lệnh sẽ lại quá dài.

Lưu ý khi sửa code: **không gọi `finger.begin()`** trên ESP32-S3 (mở lại UART1 ở chân 15/16, chiếm chân servo). Servo quay dần từng bước; nhảy thẳng 500→2750 µs làm sụt áp, board khởi động lại.

## Wi-Fi/MQTT

- Wi-Fi: hotspot laptop (`WIFI_SSID`/`WIFI_PASS` trong `include/secrets.h`). Khi khởi động chờ Wi-Fi tối đa 3 giây rồi chạy tiếp, sau đó tự kết nối lại.
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập, client id `smart-door-lock-esp32s3`. Status gửi retain, có LWT `online:false`.

| Topic | Nội dung |
|---|---|
| `home/smart-door-lock/status` | `{"deviceId":"smart-door-lock","online":true\|false}` (retain) |
| `home/smart-door-lock/telemetry` | gửi khi đổi trạng thái hoặc mỗi 5 giây: `locked`, `doorOpen`, `alarm`, `forcedOpen`, `tamper` (rung), `lastEvent`, `fingerprintOnline`, `fingerprintCount`, `wifiRssi`, `uptimeMs` |
| `home/smart-door-lock/alert` | `code`: `FORCED_OPEN` (cửa bị mở khi đang chốt), `VIBRATION` (rung mạnh), `NEED_LOCK` (cửa vừa đóng khi chưa chốt) |
| `home/smart-door-lock/command` | `unlock` hoặc `lock` (web/app gửi qua backend, chỉ chủ thiết bị) |

`lastEvent`: `unlock_pin`, `unlock_fingerprint`, `unlock_card`, `unlock_exit`, `unlock_remote`, `lock_door_closed`, `lock_timeout`, `lock_boot`, `lock_remote`, `forced_open`, `door_closed`, `vibration`.
