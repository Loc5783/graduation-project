# Smart Home Privacy Dashboard: bàn giao cho trợ lý AI trên máy khác

Cập nhật: 05/12/2026. Repo `https://github.com/Loc5783/graduation-project`, nhánh **`integration`**.

Tài liệu này đủ để một máy Windows mới `git clone`/`git pull` về rồi chạy toàn bộ hệ thống: backend, web, app Android và 7 board ESP32 thật. Chủ dự án nói tiếng Việt; trả lời bằng tiếng Việt.

## 1. Hệ thống gồm gì

```text
7 board ESP32 ──Wi-Fi hotspot "uauauauauauaua" (2.4 GHz)──► Laptop 192.168.137.1
                                                             ├─ Broker MQTT :1883 (nhúng trong backend, gói aedes)
                                                             ├─ Backend Express :5000 ── MongoDB :27017
                                                             ├─ Web React/Vite :5180 (proxy /api → :5000)
                                                             └─ App Android (USB adb reverse, hoặc điện thoại vào hotspot)
```

| Thư mục | Nội dung |
|---|---|
| `backend/` | Node.js/Express, MongoDB, đăng nhập phiên cookie `shp_sid`, sở hữu/chia sẻ thiết bị, cảnh báo, thông báo, push. `src/iot/deviceHub.js` nghe MQTT `home/+/status\|telemetry\|alert\|ack` và gửi lệnh `home/<id>/command` |
| `frontend/` | Web dashboard. Nút điều khiển thiết bị: `src/modules/home-controls/HomeControlPanel.jsx` |
| `mobile/` | App Expo/React Native (Android). Có `mobile/AGENTS.md` riêng về Expo |
| `iot/firmware/` | Firmware PlatformIO của 7 board đang chạy, xem `iot/firmware/README.md`. Các nhánh `module/*` giữ bản cũ hơn (sáng 05/12); bản mới nhất là ở đây |
| `iot/gateway/` | Gateway Python cũ. **Không cần** khi `IOT_SOURCE=hub` (mặc định) |
| `docs/` | Kiến trúc, MQTT, chạy web (`docs/run-local.md`), Kiểm tra nhà (`docs/home-check.md`). Một số báo cáo cũ chỉ còn giá trị lịch sử |

Luồng dữ liệu: ESP gửi `status` (retain + LWT), `telemetry`, `alert` → backend giữ bản tin mới nhất (tươi trong 15 giây), tạo cảnh báo/thông báo/push → web và app hỏi `GET /api/live-devices` mỗi 3 giây. Lệnh: web/app `POST /api/live-devices/:id/command` (chỉ chủ thiết bị, lệnh phải nằm trong `backend/src/iot/deviceCommands.js`) → backend publish `home/<id>/command`.

## 2. Cài đặt một lần trên máy mới

Cần cài: **Git**, **Node.js 24** (kèm npm), **MongoDB Community Server** (chạy dạng dịch vụ, cổng 27017). Khi làm app: **Android Studio** (Android SDK, `adb`) và **JDK 17**. Khi nạp firmware: **PlatformIO**.

```powershell
git clone --branch integration https://github.com/Loc5783/graduation-project.git
cd graduation-project
# đã clone rồi thì: git checkout integration; git pull

cd backend
npm ci
Copy-Item .env.example .env
notepad .env
```

Sửa trong `backend/.env` (file riêng, **không commit**):

| Biến | Đặt thành |
|---|---|
| `SESSION_SECRET` | chuỗi ngẫu nhiên: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` |
| `MONGODB_URI` | giữ `mongodb://127.0.0.1:27017/smart_home_privacy` (MongoDB cài trên máy) |
| `EMAIL_VERIFICATION_REQUIRED` | `false` nếu chưa có tài khoản SMTP (nếu để `true` mà thiếu SMTP thì **không đăng ký được**) |
| `SMTP_*` | chỉ cần khi muốn gửi mã email (xác minh, quên mật khẩu, đăng nhập 2 bước) |
| `IOT_SOURCE`, `MQTT_*` | giữ mặc định trong `.env.example` |

```powershell
cd ..\frontend
npm ci
cd ..\mobile
npm ci
```

**MongoDB phải chạy replica set** (chức năng "đã xử lý sự cố" dùng transaction; MongoDB cài mặc định chạy đơn lẻ sẽ báo lỗi ở chức năng đó). Làm một lần:

1. PowerShell **quyền admin**: mở `C:\Program Files\MongoDB\Server\<phiên bản>\bin\mongod.cfg`, thêm vào cuối:

   ```yaml
   replication:
     replSetName: rs0
   ```

   rồi `Restart-Service MongoDB`.
2. PowerShell thường: `npm --prefix backend run db:replset` (báo "Đã bật replica set" hoặc "Đã là replica set"). `MONGODB_URI` giữ nguyên.

## 3. Dữ liệu ban đầu (database mới trống)

Database nằm trên từng máy. Tài khoản và thiết bị ở máy gốc (ví dụ `test123@gmail.com`) **không** có trên máy mới.

1. Tạo 9 thiết bị trong database và file mã ghép nối riêng `backend/device-pairing-codes.local.txt` (gitignored, không in ra, không commit):

   ```powershell
   cd backend
   npm run devices:provision
   ```

   | Mã | Device id | Board thật |
   |---|---|---|
   | `AINH01` | `ai-nha` | có |
   | `CBMT01` | `environment-sensor` (cảm biến bếp) | có |
   | `QUAT01` | `fan` (quạt bếp) | có |
   | `DEN501` | `lights` | có |
   | `CBCC01` | `window-sensor` (cửa sổ) | có |
   | `TRTM01` | `smart-bin` | có |
   | `KCTM01` | `smart-door-lock` | có |
   | `LOTM01` | `smart-speaker` | chưa |
   | `OCTM01` | `smart-plug` | chưa |

2. Chạy backend và web (mục 4), mở http://localhost:5180 và **đăng ký** một tài khoản (mật khẩu ≥ 8 ký tự).
3. Gán tất cả thiết bị cho tài khoản đó:

   ```powershell
   cd backend
   npm run devices:claim -- ban@example.com
   ```

   Script đi qua đúng hàm nhận thiết bị của web, bỏ qua thiết bị đã có chủ, không in mã ghép nối. Cách thủ công: web → **Thêm thiết bị**, nhập mã + mã ghép nối trong file.

## 4. Chạy hằng ngày

### 4.1 Mạng cho ESP (bắt buộc khi dùng board thật)

Các board đã nạp sẵn: tự vào Wi-Fi `uauauauauauaua` và broker `mqtt://192.168.137.1:1883`. **Không cần nạp lại**, chỉ cần laptop chạy hệ thống tạo đúng mạng đó:

1. **Cài đặt → Mạng & Internet → Điểm phát sóng di động (Mobile hotspot) → Chỉnh sửa**: tên `uauauauauauaua`, mật khẩu do chủ dự án cung cấp (không ghi vào git hay chat), **băng tần 2.4 GHz**. Bật hotspot. Laptop cần đang có Wi-Fi/Ethernet để Windows cho bật hotspot. Tắt mục tiết kiệm pin "tự tắt khi không có thiết bị".
2. Windows luôn cấp IP `192.168.137.1` cho laptop phát hotspot, đúng địa chỉ firmware dùng.
3. **Tường lửa:** lần đầu Node.js mở cổng, Windows hỏi quyền → cho phép cả mạng Private và Public. Hoặc chạy PowerShell **quyền admin**:

   ```powershell
   New-NetFirewallRule -DisplayName "SmartHome MQTT 1883" -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow -Profile Any
   New-NetFirewallRule -DisplayName "SmartHome Backend 5000" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow -Profile Any
   ```

4. **Broker:** backend tự mở broker nhúng ở `0.0.0.0:1883` nếu cổng còn trống. Nếu máy có cài **mosquitto** (`Get-Service mosquitto`), mosquitto thường chỉ nghe `127.0.0.1` → ESP không vào được. Cách dễ nhất: dừng nó (PowerShell admin: `Stop-Service mosquitto; Set-Service mosquitto -StartupType Manual`) rồi khởi động lại backend. Không dùng `iot/mqtt/mosquitto.conf.example` cho các board này: file đó bắt đăng nhập, firmware thì không đăng nhập.

### 4.2 Backend và web

Cách nhanh: chạy `chay-demo.bat` ở thư mục gốc (mở 2 cửa sổ backend + web, rồi mở trình duyệt). Hoặc 2 cửa sổ PowerShell:

```powershell
npm --prefix backend run dev       # cửa sổ 1, cổng 5000
npm --prefix frontend run dev      # cửa sổ 2, http://localhost:5180
```

Log backend cần thấy:

```text
[Database] Đã kết nối thành công tới MongoDB ...
[MQTT Broker] Broker nhúng đang lắng nghe mqtt://0.0.0.0:1883
[DeviceHub] Đã kết nối mqtt://127.0.0.1:1883, đang nghe home/+/status, ...
[Server] Máy chủ backend đang lắng nghe tại http://0.0.0.0:5000
```

Nếu thấy `Cổng 1883 đã có broker khác` thì đang có mosquitto: xem mục 4.1 bước 4.

Bật nguồn các board: khoảng 10–20 giây sau thiết bị hiện trực tuyến trên web. Xem bản tin MQTT thô:

```powershell
cd backend
npx mqtt_sub -h 127.0.0.1 -t "home/#" -v
```

Không có phần cứng: `npm --prefix backend run devices:simulate` gửi số liệu giả cho 6 thiết bị (không có khóa cửa; web ghi nhãn "Giả lập", không tạo cảnh báo; `SIM_DEVICES=fan,lights` để chọn thiết bị).

### 4.3 App Android

Chi tiết: `mobile/README.md`. Tóm tắt (điện thoại cắm USB, bật Gỡ lỗi USB):

```powershell
cd mobile
adb reverse tcp:8081 tcp:8081
adb reverse tcp:5000 tcp:5000
npx expo run:android      # lần đầu: build + cài app
# lần sau: npx expo start, rồi mở app
```

- Điện thoại không cắm cáp: cho điện thoại vào hotspot `uauauauauauaua`; app tự quét và tìm `http://192.168.137.1:5000`. (Vẫn cần Metro qua USB hoặc cùng mạng để tải mã JS của bản build phát triển.)
- `google-services.json` (push Firebase) không có trong git. Thiếu file vẫn build được, chỉ mất push khi app đóng. Muốn có push: chủ dự án chép file vào `mobile/` (không commit).
- Đăng nhập bằng tài khoản web; tài khoản bật xác thực 2 bước sẽ được hỏi mã 6 số qua email.

## 5. Trạng thái 7 board (05/12/2026)

Bảng chân, topic, lệnh: `iot/firmware/README.md` và README của từng thư mục.

| # | Thiết bị | Trạng thái | Việc còn lại |
|---|---|---|---|
| 1 | AI Nhà (`ai-nha`) | Online, nhận lệnh `TONE:*` từ web/app | Trợ lý giọng nói tải audio từ `http://192.168.137.1:8001/api/assistant/audio/<mã>`; server đó **không có trong repo** |
| 2 | Cảm biến bếp (`environment-sensor`) | 06/12: board ESP32 riêng **hỏng**. Code đã gộp vào firmware AI Nhà (`smart-speaker/src/kitchen_sensor.cpp`, task riêng, MQTT riêng), topic giữ nguyên. Sấy MQ-2 2 phút; gas ≥ 1200 cảnh báo, ≥ 2200 nguy hiểm; ≥ 40 °C còi kêu | Nối lại dây theo `smart-speaker/PINOUT.md` rồi nạp board AI Nhà (build OK, **chưa nạp**). Kiểm tra lại số ADC gas trên ESP32-S3. Còi nhỏ: chưa xác định loại còi 2 chân hay 3 chân |
| 3 | Quạt bếp (`fan`) | Chạy: `ON`/`OFF`/`auto` (tự bật theo gas) | — |
| 4 | Đèn 5 phòng (`lights`) | Board chạy firmware cũ, vẫn điều khiển được | Bản trong repo chưa nạp được (lỗi "Wrong boot mode": giữ nút BOOT khi nạp) |
| 5 | Cửa sổ (`window-sensor`) | Board nhận lệnh `open`/`close` | Servo không quay: kiểm tra dây GPIO25 / 5V / GND (phần cứng) |
| 6 | Thùng rác (`smart-bin`) | Board chạy bản cũ, vẫn gửi số đo | Bản mới trong repo (bỏ servo, cảnh báo `BIN_FULL`/`BIN_EMPTIED`) **chưa nạp** |
| 7 | Khóa cửa (`smart-door-lock`) | Chạy, có Wi-Fi: `lock`/`unlock`, cảnh báo cạy cửa/rung/cần chốt | Chủ dự án dặn **hỏi trước khi sửa logic khóa** |

Web/app: cửa sổ và khóa cửa là 2 trang riêng; thùng rác chỉ hiển thị (không có lệnh); Tổng quan có **Kiểm tra nhà** (cửa sổ, cửa chính, mức khí; chỉ kết luận từ số đo mới trong 15 giây).

## 6. Kiểm tra sau khi sửa code

```powershell
npm --prefix backend test                       # 560 test (vitest)
npm --prefix frontend test                      # 465 test
npm --prefix frontend run build
cd mobile; node --test tests/architecture.test.mjs; npx expo lint
```

`npx expo lint` có sẵn 7 lỗi trong `mobile/src/components/CriticalAlertOverlay.js` (`react-hooks/immutability`), có từ trước. Firmware: `pio run` trong từng thư mục `iot/firmware/<board>`.

Kết quả test chỉ chứng minh phần mềm. Board thật, push và hiển thị trên điện thoại phải thử trực tiếp; báo cáo đúng phần nào đã thử thật.

## 7. Quy tắc khi làm việc

- **Bí mật:** không in, không dán vào chat, không commit: `backend/.env`, `backend/device-pairing-codes*.local.txt`, `iot/firmware/**/secrets.h`, `smart-bin/src/wifi_config.h` và `mqtt_config.h`, `mobile/google-services.json`, mật khẩu Wi-Fi, mã thẻ RFID, token, cookie. Các file này đã bị `.gitignore` chặn; dùng các file `*.example*` làm mẫu.
- **Git:** làm trên nhánh `feature/*` hoặc `fix/*` rồi gộp vào `integration` (xem `docs/branch-strategy.md`). Không push thẳng `main`, không `push --force`, không xóa nhánh của người khác. Chỉ commit/push khi chủ dự án yêu cầu.
- **Firmware:** không nạp board khi chưa được chủ dự án đồng ý. Chủ dự án cắm từng board và báo "đã cắm"; xác định đúng board (`esptool read_mac` hoặc COM) trước khi nạp. Khóa cửa: hỏi trước khi đổi logic, giữ code đơn giản, sửa từng phần nhỏ.
- **Lệnh thiết bị** phải nằm trong `backend/src/iot/deviceCommands.js`; viewer chỉ xem, quyền chủ thiết bị kiểm ở backend.
- Không gửi email, push hay lệnh tới thiết bị thật khi chưa được yêu cầu.

## 8. Tham khảo: đường dẫn trên máy gốc (không có trên máy mới)

- Code app chạy hằng ngày: `C:\Users\PhamDinhDong\Documents\APP LOC NGU`, giống thư mục `mobile/` của repo.
- Bản làm việc của firmware: `C:\Users\PhamDinhDong\Documents\esp-firmware\` (`ai-nha`, `kitchen-sensor`, `kitchen-fan`, `lights-5-zones`, `smart-window`, `door-lock-simple`, `_repo-staging\smart-bin`). Bản sạch, không mật khẩu đã đưa vào `iot/firmware/`.
- Máy gốc có mosquitto chỉ nghe `127.0.0.1`, nên dùng thêm `esp-firmware\mqtt-dieu-khien\chuyen-tiep.js` để chuyển `192.168.137.1:1883` → `127.0.0.1:1883`. Máy mới dùng broker nhúng nên **không cần**.

## 9. Câu mở đầu gợi ý cho trợ lý AI

> Đọc `CLAUDE_HANDOFF.md` ở thư mục gốc repo và làm theo quy tắc bí mật/Git trong đó. Kiểm tra máy đã có Node.js 24, MongoDB, Git chưa. Cài phụ thuộc, tạo `backend/.env` từ `.env.example` (chỉ hỏi tôi những giá trị bí mật, đừng in chúng ra), tạo thiết bị, chờ tôi đăng ký tài khoản trên web rồi gán thiết bị cho tài khoản đó. Sau đó chạy backend + web, hướng dẫn tôi bật hotspot `uauauauauauaua` 2.4 GHz và báo cho tôi thiết bị nào đã online.
