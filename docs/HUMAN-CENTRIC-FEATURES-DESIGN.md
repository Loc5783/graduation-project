# Thiết Kế 5 Chức Năng Lấy Con Người Làm Trung Tâm (Human-Centric Smart Home)

Tài liệu thiết kế kiến trúc và hợp đồng kỹ thuật cho 5 phân hệ lấy con người làm trung tâm trên nền tảng Smart Home Privacy Dashboard (Web + Mobile App).

---

## 1. Ma Trận Chức Năng Tổng Thể

| Phân hệ | Dữ liệu nguồn | Lưu trữ & Thời hạn | Quyền truy cập | API Backend | Giao diện Web | Giao diện Mobile App | Kiểm thử |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Bản tin ngắn mỗi ngày** | Live telemetry, `DeviceObservation`, `Notification` | Snapshot tức thời + Observations 30 ngày + Notification 7-90 ngày | Owner & Viewer (chỉ thiết bị được phép xem) | `GET /api/daily-briefing` | Thẻ "Hôm nay ở nhà" đầu trang Tổng quan | Card "Hôm nay ở nhà" đầu Dashboard | Cô lập tài khoản, không thiết bị, thiết bị cũ, ẩn/hiện bản tin |
| **2. Cảnh báo theo hoàn cảnh sống** | `HouseMode` (Home, Away, Sleep), Live telemetry | Bền vững MongoDB (User/Household Mode) | Chủ thiết bị (Owner) được đổi; Viewer chỉ xem | `GET /api/house-mode`, `PATCH /api/house-mode` | Bộ chọn chế độ trên Overview, giải thích tác động | Bộ chọn chế độ trên Dashboard & giải thích quy tắc | Quyền Viewer bị từ chối 403, khẩn cấp không bị tắt, rollback khi lỗi |
| **3. Quyền riêng tư từng thiết bị** | `RegisteredDevice`, `DEVICE_DATA_FIELDS`, chính sách lưu trữ | Schema cấu hình + Database rules | Owner xem đầy đủ & quản lý; Viewer xem phạm vi của mình | `GET /api/my-devices/:deviceId/privacy-summary` | Thẻ "Quyền riêng tư" trong chi tiết thiết bị | Card "Thu thập gì - Ai xem - Giữ bao lâu" | Không lộ email viewer khác cho viewer, kiểm tra ID trực tiếp |
| **4. "Tôi cần làm gì?" trên cảnh báo** | Quy tắc kiểm soát nội dung (Deterministic safety guides), `EmergencyContact` | Hướng dẫn mã hóa an toàn, danh bạ khẩn cấp MongoDB | Mọi người dùng có quyền xem thiết bị | `GET /api/alerts/guidance`, `GET /api/emergency-contacts`, `PUT /api/emergency-contacts` | Modal "Tôi cần làm gì?", nút gọi khẩn cấp, xem dữ liệu gốc | Bottom Sheet hướng dẫn hành động + nút gọi `tel:` nếu có số | Không chẩn đoán quá mức từ ADC thô, chỉ hiện nút gọi khi có số |
| **5. Chia sẻ theo nhu cầu & Sổ bảo trì** | `RegisteredDevice.shares`, `MaintenanceRecord` | MongoDB bền vững | Owner tạo/thu hồi/đánh giá; Technician/Viewer chỉ đọc trong hạn | `POST /api/my-devices/:deviceId/shares`, `GET /api/my-devices/:deviceId/maintenance`, `POST /api/my-devices/:deviceId/maintenance`, `PATCH /api/my-devices/:deviceId/maintenance/:id/resolve` | Tab "Chia sẻ & Bảo trì", Sổ bảo trì, đánh giá sau sửa | Màn hình quản lý chia sẻ, xem thời hạn, nhãn "Đang bảo trì" | Hết hạn chặn 403 ngay, không che cảnh báo khẩn cấp, ghi audit log |
| **AI Bất thường có giải thích** | `DeviceObservation` (mất kết nối, RSSI yếu, biến động đột ngột) | Tính toán trên dữ liệu thật (≥ 5 bản ghi) | Người dùng có quyền xem thiết bị | `GET /api/ai/anomalies`, `POST /api/ai/anomalies/feedback` | Thẻ phân tích AI, nút hữu ích/không hữu ích | Thẻ dự đoán bất thường, hiển thị bằng chứng cụ thể | Báo "Chưa đủ dữ liệu", fallback quy tắc khi không có key AI |

---

### Luồng sử dụng trên web

| Việc người trong nhà cần làm | Đường đi trong giao diện |
| --- | --- |
| Kiểm tra tình hình khi mở web | Mở Tổng quan. Sự cố đang mở xuất hiện trước bản tin và chế độ sinh hoạt. Khi dữ liệu chỉ cập nhật một phần, trang ghi rõ giới hạn đó. |
| Hiểu vì sao có cảnh báo | Mở hướng dẫn của sự cố hoặc mở **Xem số đo từ thiết bị**. Nút **Tôi cần làm gì?** phụ thuộc vào số đo và trạng thái thiết bị. |
| Kiểm tra ai xem được dữ liệu | Mở thiết bị, chọn **Ai xem được dữ liệu?**. Chủ sở hữu có thêm lối vào **Quản lý chia sẻ và thu thập**. |
| Theo dõi sửa chữa | Mở **Sổ bảo trì** ngay trong trang thiết bị liên quan. |
| Điều chỉnh thông báo hoặc bảo vệ tài khoản | Đi từ hộp thông báo tới tùy chọn nhận thông báo, hoặc từ nhật ký phiên tới cài đặt bảo mật. |

Các luồng trên dùng sáu mô-đun thiết bị hiện có. Kiểm thử bằng dữ liệu mẫu xác nhận đường đi trên web. Việc đánh giá người dùng có hiểu và hoàn thành tác vụ dễ hơn cần một buổi thử với người tham gia.

## 2. Mô Hình Dữ Liệu & Phân Quyền (Access Control Contract)

1. **Owner (Chủ sở hữu thiết bị):**
   - Có toàn quyền xem telemetry, lịch sử, nhật ký hoạt động.
   - Có quyền bật/tắt thu thập (`collectionEnabled`), đổi tên thiết bị.
   - Có quyền chia sẻ có thời hạn (`expiresAt`), thu hồi chia sẻ, tạo lịch bảo trì, và đánh giá kết quả sửa chữa ("Đã hết lỗi" / "Chưa hết lỗi").
   - Có quyền đổi chế độ sinh hoạt của nhà (`HOME`, `AWAY`, `SLEEP`).

2. **Viewer (Người được chia sẻ thông thường hoặc Thợ bảo trì):**
   - Chỉ được xem dữ liệu các thiết bị được cấp phép.
   - Nếu được cấp theo thời hạn bảo trì: sau `expiresAt` bị chặn 403 lập tức tại backend.
   - Không thấy email của các viewer khác; không được đổi chế độ sinh hoạt của chủ nhà; không được điều khiển công tắc/rơ-le hoặc gỡ thiết bị.

3. **Admin:**
   - Không tự động kế thừa quyền xem thiết bị của người dùng khác (tuân thủ nguyên tắc Privacy First đã kiểm chứng).

4. **Nguyên tắc An toàn & Dữ liệu Thực:**
   - Không bịa số đo hoặc sự kiện. Nếu thiếu dữ liệu hoặc Gateway ngoại tuyến, hiển thị rõ ràng "Chưa đủ dữ liệu để đánh giá".
   - Giá trị Gas MQ-2 là ADC thô, không quy đổi tùy tiện sang ppm và không khẳng định rò rỉ gas khi chưa xác nhận.
   - Cảnh báo khẩn cấp (Gas nguy hiểm, Chập quá tải điện, Cạy cửa) không bao giờ bị tắt tiếng do chế độ sinh hoạt.
