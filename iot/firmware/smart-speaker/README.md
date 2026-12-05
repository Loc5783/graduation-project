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

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
