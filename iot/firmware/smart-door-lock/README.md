# Khóa cửa thông minh – firmware

Thư mục này là **bản đang chạy trên board thật**, chạy offline, không Wi-Fi. Cấu hình chân: xem [PINOUT.md](PINOUT.md).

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

Chép `include/secrets.example.h` thành `include/secrets.h` (file này không đưa lên git) rồi điền mã thẻ vào `DEFAULT_CARDS`.

Vân tay được lưu trong cảm biến AS608, đăng ký bằng tool riêng.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

`platformio.ini` đặt `build_dir` và `libdeps_dir` ở `C:/pio/...` để đường dẫn ngắn. Lý do: trên Windows, lệnh biên dịch dài quá 32767 ký tự sẽ báo lỗi "CreateProcess". Thư viện chữ tiếng Việt (U8g2_for_Adafruit_GFX) được chép thẳng vào `src/` cũng vì lý do này.

## Bản Wi-Fi/MQTT (`wifi-mqtt/`)

Bản này cùng chân, có thêm Wi-Fi/MQTT để nối với web. Board chưa chạy bản này.

- Topic: `home/smart-door-lock/{status,telemetry,alert,command}`.
- Lệnh nhận: `lock` hoặc `unlock`.
- Trước khi nạp: chép `wifi-mqtt/include/secrets.example.h` thành `secrets.h` rồi điền Wi-Fi và mã thẻ.
