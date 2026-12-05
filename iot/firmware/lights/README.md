# Đèn 5 khu vực – firmware

Viết lại từ firmware đang chạy trên board thật.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Mạng

- Wi-Fi: hotspot laptop (SSID/mật khẩu đặt trong `include/secrets.h`, không đưa lên git)
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập. Status gửi retain, có LWT `online:false`

## MQTT

| Topic | Nội dung |
|---|---|
| `home/lights/command` | `ROOM:<0-4>:<0\|1>` (0 khách, 1 bếp, 2 cầu thang, 3 học, 4 ngủ) hoặc `ALL:<0\|1>` |
| `home/lights/status` | `{"deviceId":"lights","online":true\|false}` (retain) |
| `home/lights/telemetry` | `{"deviceId":"lights","uptimeMs","wifiRssi","rooms":[{"index","id","name","pins":[a,b],"on"}]}` |

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
