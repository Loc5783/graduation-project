# Khóa cửa thông minh – firmware (offline)

Viết lại từ firmware đang chạy trên board thật. Bản trên board **không dùng Wi-Fi/MQTT**, chạy độc lập.

Cấu hình chân: xem [PINOUT.md](PINOUT.md).

## Cách dùng

- Mở cửa: quẹt thẻ RFID, vân tay, nhập PIN rồi bấm `#`, hoặc nút EXIT bên trong
- Menu: nhập PIN rồi bấm `*` → `1` thêm thẻ, `2` thêm vân tay, `3` đổi PIN, `4` xóa hết thẻ, `5` xóa hết vân tay, `#` thoát
- Sai 5 lần → tạm khóa 30 giây
- Báo động: cửa bị mở khi đang khóa ("PHA CUA!"), rung mạnh ("CO RUNG!")
- Lưu trong Preferences: `cards` (mặc định lấy từ `include/secrets.h`), `pin` (mặc định `1234`, ước lượng)
- Màn hình: bản gốc có dùng I2C nhưng không rõ loại → thông báo in ra Serial

## Trước khi nạp

Chép `include/secrets.example.h` thành `include/secrets.h` (gitignored) rồi điền giá trị thật.

## Nạp code

```
pio run -t upload      # nạp
pio device monitor     # xem log (115200)
```

Các giá trị không đọc được từ firmware gốc được đặt hợp lý và ghi chú `UOC LUONG` trong `include/config.h`.
