# Chạy và sử dụng Smart Home trên web

## 1. Lấy mã nguồn

Chuẩn bị Git, Node.js 24 kèm npm, một cơ sở dữ liệu MongoDB dành cho phát triển và tài khoản SMTP có địa chỉ gửi đã xác minh. Dùng MongoDB Atlas hoặc MongoDB replica set để hỗ trợ giao dịch khi xử lý sự cố.

Mở PowerShell tại thư mục muốn lưu dự án.

```powershell
git clone --branch codex/human-centered-web https://github.com/Loc5783/graduation-project.git
cd graduation-project
```

## 2. Cấu hình và chạy máy chủ

Trong cửa sổ PowerShell thứ nhất, từ thư mục dự án:

```powershell
cd backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Điền các giá trị sau vào `.env` trên máy của bạn. Tệp này chứa thông tin riêng.

| Biến | Giá trị cần đặt |
| --- | --- |
| `NODE_ENV`, `PORT` | `development` và `5000` |
| `MONGODB_URI` | URI của database phát triển. Nếu dùng Atlas, cấp quyền cho tài khoản database và cho phép IP của máy chạy backend. |
| `SESSION_SECRET`, `EMAIL_CODE_SECRET` | Hai chuỗi riêng. Chạy lệnh bên dưới hai lần để tạo từng chuỗi trên máy. |
| `ALLOWED_ORIGINS` | `http://localhost:5180` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Điền theo nhà cung cấp email. Cổng 465 dùng TLS, cổng 587 dùng STARTTLS. |
| `EMAIL_VERIFICATION_REQUIRED` | `true` để xác minh email khi đăng ký |
| `REQUIRE_EMAIL_2FA`, `SESSION_IDLE_MINUTES` | Ví dụ `false` và `30` để người dùng tự chọn xác thực hai bước và tự đăng xuất sau 30 phút không hoạt động |
| `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAME_SITE` | `false` và `lax` khi chạy HTTP trên localhost |
| `IOT_GATEWAY_URL` | Khi dùng thiết bị thật, trỏ đến gateway của hệ thống. Mặc định là `http://127.0.0.1:8001`. |

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Lưu tệp cấu hình rồi chạy:

```powershell
npm run dev
```

## 3. Mở giao diện

Trong cửa sổ PowerShell thứ hai, từ thư mục `graduation-project`:

```powershell
cd frontend
npm ci
$env:VITE_PREVIEW_MODE='false'
npm run dev
```

Mở [Smart Home trên máy của bạn](http://localhost:5180). Giữ cả hai cửa sổ chạy. Nhấn Ctrl+C trong từng cửa sổ khi muốn dừng. Sau khi sửa cấu hình backend, khởi động lại cửa sổ thứ nhất.

## 4. Sử dụng

1. **Tạo tài khoản.** Chọn đăng ký, nhập email và mật khẩu, mở email lấy mã xác minh rồi nhập mã trên web. Sau khi xác minh, đăng nhập bằng tài khoản vừa tạo. Dùng **Quên mật khẩu** trên trang đăng nhập nếu cần đặt lại.
2. **Kết nối thiết bị.** Từ **Tổng quan**, chọn **Thêm thiết bị** và nhập mã thiết bị cùng mã ghép nối riêng của thiết bị đã được đăng ký trên hệ thống. Người được chủ sở hữu chia sẻ sẽ thấy thiết bị trong nhóm **Được chia sẻ · Chỉ xem**. Tài khoản mới có thể mở web trước khi có phần cứng.
3. **Theo dõi nhà.** Đọc sự cố đang mở, bản tin và chế độ sinh hoạt trên **Tổng quan**. Chủ sở hữu có thể đổi giữa Ở nhà, Đi vắng và Đang ngủ. Mở **Xem số đo từ thiết bị** để kiểm tra dữ liệu. Khi có hướng dẫn phù hợp, chọn **Tôi cần làm gì?**.
4. **Quản lý từng thiết bị.** Mở trang thiết bị để xem trạng thái, lịch sử, **Ai xem được dữ liệu?** và **Sổ bảo trì**. Chủ sở hữu có thêm mục quản lý chia sẻ và thu thập. Web hỗ trợ sáu thiết bị hiện có gồm khóa cửa, cảm biến cửa sổ, cảm biến môi trường, ổ cắm, thùng rác và loa.
5. **Bảo vệ tài khoản.** Mở **Cài đặt → Bảo mật** để xem thời hạn tự đăng xuất và cấu hình xác thực hai bước qua email. Xem các lần đăng nhập và phiên đang hoạt động tại **Nhật ký & phiên hoạt động**.

## 5. Nếu gặp lỗi

- **Web mở được nhưng không đăng nhập được.** Kiểm tra backend đã kết nối MongoDB, đang nghe cổng 5000 và địa chỉ trên trình duyệt khớp với `ALLOWED_ORIGINS`.
- **Thiếu mã email.** Kiểm tra thư rác, địa chỉ người nhận, tài khoản SMTP và quyền gửi của `SMTP_FROM`.
- **Thiết bị chưa có số đo.** Kiểm tra quyền truy cập, trạng thái thu thập và kết nối giữa thiết bị, gateway và backend. Xem thời điểm cập nhật trước khi dùng số đo để quyết định.
- **Đưa lên hosting.** Build frontend bằng `npm run build` trong `frontend`, phục vụ thư mục `dist` qua HTTPS và chuyển tiếp `/api` tới backend. Xem [cấu hình cookie, proxy và email khi triển khai](AUTH-SECURITY-DEPLOYMENT.md).
