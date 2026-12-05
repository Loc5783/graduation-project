# Kiểm tra nhà trên Tổng quan

Lấy bản cập nhật trên nhánh `integration`, rồi làm theo [hướng dẫn chạy web](run-local.md) bắt đầu từ phần cấu hình máy chủ. Chạy broker của nhóm và [gateway](../iot/gateway/README.md) trong mạng nội bộ. Dùng gateway, backend và frontend của cùng phiên bản. Backend dùng `IOT_GATEWAY_URL` để đọc gateway. Giữ thông tin kết nối riêng trên máy triển khai.

Đăng nhập bằng tài khoản có quyền xem cửa sổ và đã cho phép thu thập. Mở **Tổng quan → Kiểm tra nhà**. Khối tự cập nhật qua luồng đọc sẵn có. Trên thiết bị của nhóm, xác nhận bản firmware đang chạy đã được cấu hình MQTT cho đúng broker. Có thể kiểm tra tình trạng này cùng Minh trước buổi demo.

## Phiếu nghiệm thu trên cửa sổ thật

| Thao tác | Kết quả cần quan sát |
| --- | --- |
| Mở cửa sổ | Cửa sổ xuất hiện trong việc cần xử lý. Nếu thiết bị đang báo động, cảnh báo đứng trước lời nhắc. |
| Đóng cửa sổ và chờ một số đo mới | Khi báo động đã hết, cửa sổ chuyển sang đã khép. |
| Ngắt kết nối riêng của board | Số đo hết hạn chuyển sang dữ liệu cũ. Khi nhận bản tin mất kết nối từ thiết bị, giao diện ghi rõ mất kết nối. |
| Kết nối lại board | Chờ mẫu mới. Bản tin online hoặc mẫu MQTT lưu lại chưa đủ để xác nhận cửa đã khép. |
| Đổi trạng thái cửa lần nữa | Kết quả trên màn hình khớp với cửa thực tế. |

Ghi thời điểm thao tác, thời điểm giao diện đổi và kết quả cho từng bước. Ghi riêng lần chạy mô phỏng và lần chạy trên board. Tránh ghi tên người ra vào hoặc mã truy cập. Khi kiểm tra trải nghiệm, mời người dùng chỉ ra việc cần làm trước và mục chưa kiểm tra được ngay trên Tổng quan.

Các phép thử phần mềm gồm `python -m unittest test_home_check` trong `iot/gateway`, `npm test -- tests/liveDevices.test.js` trong `backend` và `npm test -- src/tests/homeCheck.test.jsx` trong `frontend`.

## Trạng thái kiểm chứng ngày 05/12/2026

- Bản làm việc riêng tại `work/home-check`, nhánh `codex/home-check`, nền `9858f4d18e835c88794789486d5ddec9ea153f52`.
- Frontend đạt toàn bộ 460 test sau nâng cấp giao diện và kiểm thử hồi quy. Lint và build đạt. Build vẫn báo gói JavaScript chính lớn hơn 500 kB.
- API dữ liệu đạt 13 test, bao gồm che bằng chứng trạng thái khi dừng thu thập, thu hồi quyền và đổi chủ. Những test này dùng dữ liệu mô phỏng.
- Gateway đạt 1 bài thử luồng cửa sổ và 4 bài thử hồi quy có sẵn.
- Demo phần cứng đang chờ. Lần kiểm tra ngày 05/12, địa chỉ mặc định `127.0.0.1:8001` từ chối kết nối. Cần xác nhận địa chỉ gateway và board cửa sổ cùng người phụ trách.
- Bộ kiểm thử backend cần MongoDB, giao diện thiết bị có dữ liệu sau đăng nhập và nhiệm vụ thử với người dùng còn chờ thực hiện. Các màn hình đã quan sát trên trình duyệt được ghi bên dưới.

## Phạm vi file

### Cải thiện giao diện dùng chung

Bổ sung `frontend/src/styles/usability.css` qua `frontend/src/main.jsx` để đồng bộ khoảng cách, biểu mẫu, nút, tiêu điểm bàn phím và thẻ nội dung của toàn web. `SettingsLayout.jsx` có thanh chuyển mục trên máy tính và danh sách chọn trên điện thoại. `DevicePage.jsx` đưa thông tin thành viên phát triển vào phần kỹ thuật và bổ sung lối quay về Tổng quan.

`frontend/src/shared/components/layout/useLayoutShell.js` giữ bàn phím trong menu điện thoại, khóa cuộn nền khi mở và phục hồi khi đóng. Bài thử hồi quy nằm trong `frontend/src/tests/layoutAndArchitecture.test.jsx`.

Đã quan sát bản xem thử trên trình duyệt ở màn hình máy tính và điện thoại rộng 390px. Các trang đã quan sát gồm Tổng quan, Cài đặt, Đăng nhập, Đăng ký, Thông báo, Nhật ký và trạng thái thiết bị chưa được cấp quyền. Đã kiểm tra giao diện sáng/tối của Cài đặt và thao tác Shift+Tab, Escape trong menu điện thoại. Nội dung thiết bị sau đăng nhập và nghiệm thu phần cứng cần tài khoản cùng gateway thực tế.

Gateway bổ sung bằng chứng về mẫu mới trong `iot/gateway/bridge.py`, cùng bài thử `iot/gateway/test_home_check.py`.

Backend chuyển trường trạng thái qua `backend/src/adapters/iotGatewayAdapter.js`, lọc quyền trong `backend/src/controllers/liveDeviceController.js` và kiểm thử ở `backend/tests/liveDevices.test.js`.

Frontend gắn khối vào `frontend/src/pages/Overview.jsx`. Giao diện nằm trong `frontend/src/pages/overview/HomeCheck.jsx` và `HomeCheck.css`. Quy tắc nằm trong `frontend/src/utils/homeCheck.js`, kiểm thử trong `frontend/src/tests/homeCheck.test.jsx`.

Khối đánh giá cửa sổ, trạng thái khép của cửa chính và mức khí mà cảm biến môi trường báo. Trạng thái chốt vẫn cần xác nhận riêng. Cảm biến môi trường chỉ có kết luận khi mức cảnh báo hợp lệ và đã kết thúc làm nóng. Kết quả phụ thuộc mẫu mới trong vòng 15 giây theo cấu hình của luồng dashboard chung.
