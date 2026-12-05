# Smart Home Privacy Dashboard

Đọc [CLAUDE_HANDOFF.md](CLAUDE_HANDOFF.md) trước khi làm bất cứ việc gì: cách cài trên máy mới, chạy backend/web/app, mạng cho 7 board ESP32, trạng thái từng board và quy tắc làm việc. Chủ dự án dùng tiếng Việt.

Quy tắc chính:
- Không in, không commit bí mật: `backend/.env`, `backend/device-pairing-codes*.local.txt`, `iot/firmware/**/secrets.h`, `smart-bin/src/wifi_config.h`, `mqtt_config.h`, `mobile/google-services.json`, mật khẩu Wi-Fi, mã thẻ RFID.
- Nhánh làm việc chung là `integration`. Không push thẳng `main`, không `push --force`; chỉ commit/push khi chủ dự án yêu cầu.
- Không nạp firmware khi chưa được đồng ý. Khóa cửa: hỏi trước khi đổi logic.
- App mobile: xem thêm `mobile/AGENTS.md` (Expo).
