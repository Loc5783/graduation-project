# Quạt bếp tự động – firmware

Viết lại từ firmware đang chạy trên board thật. Quạt tự bật khi cảm biến bếp báo gas hoặc nhiệt độ cao.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Mạng

- Wi-Fi: hotspot laptop (SSID/mật khẩu đặt trong `include/secrets.h`, không đưa lên git)
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập. Status gửi retain, có LWT `online:false`

## MQTT

| Topic | Nội dung |
|---|---|
| `home/environment-sensor/telemetry` | (nghe) dữ liệu cảm biến bếp |
| `home/fan/command` | `ON` \| `OFF` \| `auto` |
| `home/fan/status` | `{"deviceId":"fan","online":true\|false}` (retain) |
| `home/fan/telemetry` | `{"deviceId":"fan","on","mode":"auto\|on\|off","reason","temperature","gasRaw","sensorOnline","wifiRssi","uptimeMs"}` |

Tự động: bật khi `alertLevel >= 2` hoặc nhiệt độ ≥ 40°C, chạy thêm 30 giây sau khi hết cảnh báo.

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
