# Cảm biến bếp – firmware

Viết lại từ firmware đang chạy trên board thật (đọc ra từ chip). Chân, topic, định dạng JSON, mã cảnh báo, chữ trên màn hình giữ đúng như bản gốc.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Mạng

- Wi-Fi: hotspot laptop (SSID/mật khẩu đặt trong `include/secrets.h`, không đưa lên git)
- MQTT: `mqtt://192.168.137.1:1883`, không đăng nhập. Status gửi retain, có LWT `online:false`

## MQTT

| Topic | Nội dung |
|---|---|
| `home/environment-sensor/status` | `{"schemaVersion":1,"deviceId","bootId","online":true\|false}` (retain) |
| `home/environment-sensor/telemetry` | `{"schemaVersion":1,"deviceId","bootId","kind":"state","sequence","uptimeMs","data":{"temperature","humidity","gasRaw","alertLevel","alertLevelText","buzzerOn","isWarmingUp","warmupRemainingMs","wifiRssi"}}` |
| `home/environment-sensor/alert` | `{"schemaVersion":1,"deviceId","bootId","kind":"alert","sequence","uptimeMs","code","gasRaw","alertLevel","alertLevelText"}` |

- `deviceId` = `kitchen-sensor-<MAC>`
- `alertLevel`: 0 WARMUP, 1 SAFE, 2 WARNING, 3 DANGER. Sấy MQ-2 **2 phút** (20 giây chưa đủ, số còn cao gây báo giả)
- Ngưỡng cố định (theo yêu cầu chủ dự án ngày 05/12/2026): gas ≥ **1200** cảnh báo (còi kêu ngắt quãng), ≥ **2200** nguy hiểm (còi kêu liên tục), trễ 100. Nhiệt độ ≥ **40 °C** còi kêu. Sửa trong `include/config.h`
- Khởi động bíp còi 0,3 giây để thử còi
- Mã cảnh báo: `GAS_LEAK_WARNING`, `GAS_LEAK_DANGER`, `GAS_NORMALIZED`, `TEMP_HIGH_WARNING`, `TEMP_NORMALIZED`

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
