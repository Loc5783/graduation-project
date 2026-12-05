# Cửa sổ thông minh – firmware

Viết lại từ firmware đang chạy trên board thật. Chân và cấu hình servo giữ đúng bản gốc.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Mạng

- Wi-Fi: hotspot laptop (SSID/mật khẩu đặt trong `include/secrets.h`, không đưa lên git)
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập. Status gửi retain, có LWT `online:false`

## MQTT

| Topic | Nội dung |
|---|---|
| `home/window-sensor/command` | `open` \| `close` |
| `home/window-sensor/status` | `{"deviceId":"window-sensor","online":true\|false}` (retain) |
| `home/window-sensor/telemetry` | `{"deviceId":"window-sensor","doorOpen","windowOpen","motion":false,"alarm","servo","closeFailed","alertText","wifiRssi","uptimeMs"}` |
| `home/window-sensor/alert` | `{"deviceId":"window-sensor","kind":"alert","code","text","uptimeMs"}` |

Mã cảnh báo: `WINDOW_NOT_CLOSED`, `WINDOW_CLOSED`, `WINDOW_CLOSE_FAILED` (ra lệnh đóng 5 giây mà chưa đóng).

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
