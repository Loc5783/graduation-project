# Kiến Trúc Tái Cấu Trúc Hệ Thống (Architecture Refactor Blueprint & Log)

**Dự án:** Smart Home Privacy Dashboard (`D:\smart-home-privacy-dashboard`)  
**Ngày thực hiện:** 26/11/2026  
**Tính chất:** Tái cấu trúc bảo toàn hành vi (Behavior-preserving refactor) cho Backend, Frontend Web và Mobile App theo phân lớp rõ ràng, layout dùng chung và các nguyên tắc SOLID thực chất.

---

## 1. Ghi Nhận Baseline Trước Tái Cấu Trúc (Đo Trực Tiếp)

| Thành phần | Lệnh kiểm tra | Kết quả Baseline | Ghi chú |
|---|---|---|---|
| **Backend Tests** | `npm test --prefix backend -- --run --fileParallelism=false` | **26/26 files, 486/486 tests PASS** (`195.90s`) | MongoDB thật + transaction + session |
| **Frontend Tests** | `npm test --prefix frontend -- --run` | **25/25 files, 414/414 tests PASS** (`16.93s`) | Vitest + jsdom |
| **Frontend Lint** | `npm run lint --prefix frontend` | **PASS** (0 errors, 0 warnings) | ESLint `--max-warnings 0` |
| **Frontend Build** | `npm run build --prefix frontend` | **PASS** (`4.26s`) | `index-*.js`: **909.11 kB**; `index-*.css`: **186.07 kB** |
| **Mobile Lint** | `npm run lint --prefix mobile` | **PASS** (0 errors, 0 warnings) | `expo lint` |
| **Mobile FCM Check** | `npm run check:fcm --prefix mobile` | **PASS** | `smart-home-privacy` / `846181502062` / `com.anonymous.smarthomeprivacy` |
| **Android APK Baseline** | `Get-FileHash mobile/android/app/build/outputs/apk/release/app-release.apk` | SHA-256: `DAA1F2ABC5DDA256B25E372CD3131A44E6912FE737888772F0A108822FD37A15` | USB `WWLZA67PSGBMCYAI` (`2409BRN2CA`) |

---

## 2. Sơ Đồ Phụ Thuộc Kiến Trúc Sau Tái Cấu Trúc

### 2.1. Backend (`backend/src/`)
```text
HTTP Request
   │
   ▼
[Routes: routes/index.js + routes/*Routes.js]   (Auth, CSRF/Origin, RateLimit, Content-Type)
   │
   ▼
[Controllers: controllers/*Controller.js]        (Request parse, Header/Cache-Control, Status mapping)
   │
   ├──▶ [Validators: validators/*Validator.js]   (Input validation, sanitize, fail-closed checks)
   └──▶ [Services: services/*Service.js / Manager]
           ├──▶ [Models: models/*.js]            (MongoDB schemas, transactions, ownershipEpoch/locks)
           ├──▶ [Utils: utils/*.js]              (privacyMasking, trustProxyParser, ipMasking)
           └──▶ [Adapters: adapters/*.js]        (iotGatewayAdapter, expoPushAdapter, emailService DI)
```

### 2.2. Frontend Web (`frontend/src/`)
```text
App.jsx (Routes)
   │
   ├── AppProviders.jsx (Language → Auth → MyDevices → Device → Settings → Notification → LiveDevice)
   ├── RouteErrorBoundary.jsx (bọc Routes gốc + Outlet nội bộ)
   ├── AuthRouteGuards.jsx (ProtectedRoute, PublicAuthRoute) + DeviceGuard.jsx + PrivacyOwnerRoute.jsx
   └── Layout.jsx (LayoutShell + useLayoutShell)
          ├── AppSidebar.jsx ─▶ DeviceNavigation.jsx ─▶ utils/deviceGroups.js
          ├── AppHeader.jsx ─▶ UserMenu.jsx + HubStatusIndicator + LanguageToggle + NotificationBell
          └── <Outlet />
                 ├── Overview.jsx ─▶ overview/{DeviceGroupSection, DeviceStatusCard} + DevicePage.jsx
                 └── SettingsLayout.jsx ─▶ SettingsStatusBar.jsx + pages/Settings/*
                        ├── PrivacyDataActions.jsx ─▶ privacy/{usePrivacyDataActions, Privacy*Section/Modal}
                        └── HelpSettings.jsx ─▶ help/{helpContent, HelpGuidesSection, SupportContactForm}
```

### 2.3. Mobile (`mobile/`)
```text
mobile/App.js
   │
   └── AppProviders.js (AuthContext → ThemeContext → AlertContext → DevicesContext)
          │
          └── AppNavigator.js
                 ├── useNotificationCoordinator.js ─▶ navigationState.js (Router + SubscriptionGuard)
                 ├── Unauthenticated: LoginScreen | RegisterScreen
                 ├── Full-screen sub-route: DeviceDetailScreen
                 └── AuthenticatedLayout.js + BottomTabBar.js
                        └── DashboardScreen | AlertsScreen | NotificationsScreen | SettingsScreen
                               └── settings/{settingsData, settingsStyles, *Section, SettingsMenuView}
```

---

## 3. Chi Tiết Các File Đã Tách, Trách Nhiệm Và Rút Gọn

### 3.1. Backend (`backend/src/`)
- `backend/src/adapters/iotGatewayAdapter.js` (60 dòng): Giao tiếp HTTP tới IoT Gateway (`/api/devices`, `/api/history`), kiểm tra timeout (`3500ms`), `maxBytes` (`128000` / `256000`), `normalizeLiveDevices` và `LIVE_DEVICE_FIELDS`. Được dùng chung cho cả `liveDeviceController.js` và `deviceObservationService.js`.
- `backend/src/adapters/expoPushAdapter.js` (61 dòng): Đóng gói HTTP tới Expo Push API (`sendExpoPushMessages`, `fetchExpoPushReceipts`, `createExpoPushAdapter`), hỗ trợ truyền `fetchImpl` để test không phụ thuộc mạng ngoài.
- `backend/src/validators/privacyDataValidator.js` (74 dòng): Tách `ALLOWED_GROUPS`, `REDACTED_FIELDS`, `validateExportRequest`.
- `backend/src/validators/supportValidator.js` (86 dòng): Tách `TOPIC_LABELS`, `escapeHtml`, `sanitizeHeader`, `validateSupportPayload`.
- `backend/src/utils/privacyMasking.js` (21 dòng): Tách `csvCell`, `maskEmail`, `maskName`.
- `backend/src/config/initIndexes.js` (71 dòng): Tách `initDatabaseIndexes()` và guard kiểm tra unique index `sessionStoreId_1` của `UserSession` từ `app.js`.
- `backend/src/services/incidentEmailTemplates.js` (23 dòng): Tách mẫu email HTML sự cố khẩn cấp khỏi `alertIncidentManager.js`.
- `backend/src/services/privacyDataService.js` (522 dòng): Nghiệp vụ `/report`, `/export.csv`, `/preview`, `/export`, `deleteUserNotifications`; dùng chung helper `resolveExportScope` giữa preview và export.
- `backend/src/services/supportService.js` (153 dòng): Xử lý lưu `SupportRequest`, dựng email thoát ký tự HTML và gửi qua injected `emailAdapter` + `clock`.
- `backend/src/services/myDeviceService.js` (278 dòng): Nghiệp vụ claim/unclaim/share/revoke/rename/collection bảo toàn `ownershipEpoch` và `$inc: { incidentResolutionVersion: 1 }`.
- `backend/src/services/maintenanceService.js` (262 dòng): Nghiệp vụ sổ bảo trì thiết bị, đổi trạng thái và xác nhận hoàn tất.
- **Các Controller mới:** `privacyDataController.js` (119 dòng), `myDeviceController.js` (127 dòng), `maintenanceController.js` (54 dòng), `pushController.js` (291 dòng), `liveDeviceController.js` (118 dòng).
- **DI trong Service:** `emailService.js` (41 dòng, thêm `createEmailAdapter` với lazy `transportFactory`), `emailAlertService.js` (47 dòng), `emailVerificationService.js` (69 dòng), `pushNotificationService.js` (518 dòng), `alertIncidentManager.js` (596 dòng).
- **Routes gọn nhẹ + Entry:** `routes/index.js` (42 dòng), rút gọn `privacyDataRoutes.js` (731 → **28 dòng**, vẫn re-export `csvCell`, `maskEmail`, `maskName`, `validateExportRequest`), `supportRoutes.js` (240 → **64 dòng**), `myDeviceRoutes.js` (230 → **39 dòng**), `maintenanceRoutes.js` (319 → **25 dòng**), `pushRoutes.js` (337 → **30 dòng**), `liveDeviceRoutes.js` (166 → **27 dòng**, re-export `LIVE_DEVICE_FIELDS`, `normalizeLiveDevices`), `app.js`, và `server.js` (thêm `isMainEntry` guard để import trong test không tự mở cổng hay DB).

### 3.2. Frontend Web (`frontend/src/`)
- `frontend/src/utils/safeStorage.js` (53 dòng) & `utils/demoAuthStorage.js` (125 dòng): Tách từ `AuthContext.jsx` (vẫn re-export toàn bộ helper giữ tương thích test).
- `frontend/src/utils/deviceGroups.js` (27 dòng): Tách `SMART_BIN_METADATA`, `partitionDevicesByAccess`, `getDeviceMetadata` dùng chung cho `DeviceNavigation.jsx` và `Overview.jsx`.
- `frontend/src/shared/hooks/useIsDesktop.js` (32 dòng): Tách hook responsive từ `SettingsIndex.jsx`.
- `frontend/src/app/AppProviders.jsx` (30 dòng), `shared/components/AuthRouteGuards.jsx` (64 dòng), `shared/components/RouteErrorBoundary.jsx` (69 dòng): Làm gọn `App.jsx` và bổ sung Error Boundary an toàn khi render.
- **Layout tách nhỏ (`shared/components/layout/`):** `Layout.jsx` (402 → **103 dòng**), `AppSidebar.jsx` (92 dòng), `AppHeader.jsx` (70 dòng), `UserMenu.jsx` (105 dòng), `DeviceNavigation.jsx` (56 dòng), `useLayoutShell.js` (107 dòng), `getPageTitle.js` (29 dòng).
- **Settings Layout & Pages:** `SettingsLayout.jsx` (126 → **69 dòng**), `SettingsIndex.jsx` (86 → **47 dòng**, re-export `SETTINGS_SECTIONS`, `useIsDesktop`), `settingsSections.js` (13 dòng), `SettingsStatusBar.jsx` (65 dòng); `Overview.jsx` tách `overview/DeviceGroupSection.jsx` (56 dòng) & `overview/DeviceStatusCard.jsx` (59 dòng); `PrivacyDataActions.jsx` (676 → **55 dòng**) tách vào `privacy/{privacyDataCopy.js, usePrivacyDataActions.js, PrivacyRetentionNote.jsx, PrivacyExportSection.jsx, PrivacyPreviewModal.jsx, PrivacyReportModal.jsx, PrivacyDeleteSection.jsx}`; `HelpSettings.jsx` (446 → **27 dòng**) tách vào `help/{helpContent.js, HelpGuidesSection.jsx, SupportContactForm.jsx}`.

### 3.3. Mobile (`mobile/`)
- **App Shell & Navigation:** `mobile/App.js` (380 → **11 dòng**), `src/app/AppProviders.js` (19 dòng), `src/navigation/AppNavigator.js` (157 dòng), `src/navigation/navigationState.js` (118 dòng), `src/hooks/useNotificationCoordinator.js` (112 dòng), `src/layouts/AuthenticatedLayout.js` (42 dòng), `src/components/BottomTabBar.js` (190 dòng).
- **Sửa lỗi vòng đời listener & dọn state đăng xuất/đổi tài khoản:**
  - Listener push trong `useNotificationCoordinator.js` được đăng ký **đúng 1 lần** theo mount với `createNotificationSubscriptionGuard` (không hủy/đăng ký lại mỗi khi `isAuthenticated` đổi).
  - `resolveAuthTransitionState` và `AppNavigator.js` dọn sạch `currentScreen`, `selectedDevice`, `verificationEmail`, `pendingDestination` và `handledNotificationIds` khi đăng xuất hoặc đổi tài khoản, nhưng giữ nguyên màn hình `Register` khi chưa đăng nhập.
  - `AuthContext.js` (171 dòng), `DevicesContext.js` (185 dòng) và `AlertContext.js` (310 dòng) thêm sequence guard chống race condition và khóa dữ liệu theo `userKey`, chủ động xóa state (`devices`, `liveData`, `activeAlerts`, `notifications`, `unreadNotificationsCount`) khi `!isAuthenticated`.
- **Settings Screen (`mobile/src/screens/`):** `SettingsScreen.js` (1,751 → **479 dòng**) tách 9 file con trong `src/screens/settings/`: `settingsData.js` (130), `settingsStyles.js` (425), `SettingsMenuView.js` (80), `AppearanceSection.js` (167), `PrivacyExportSection.js` (276), `HelpSupportSection.js` (186), `AccountSection.js` (56), `SecuritySection.js` (52), `NotificationsSection.js` (155).

---

## 4. Lỗi Đã Phát Hiện Trong Quá Trình Rà Soát

### 4.1. Đã khắc phục trong đợt refactor
1. **Mobile listener push đăng ký lại theo `[isAuthenticated]` & chưa dọn state khi logout/đổi tài khoản** (`mobile/App.js`, `DevicesContext.js`, `AlertContext.js`, `AuthContext.js`): Đã sửa triệt để qua `useNotificationCoordinator.js`, `navigationState.js` và cô lập state theo `userKey` + sequence guard.
2. **Mobile `SettingsScreen.js` thiếu 4 key style trong `StyleSheet.create`** (`badge`, `badgeText`, `actionBtn`, `actionBtnText` dùng ở phần Notification Push): Nút "Thử nghiệm (Test Push)" / "Làm mới thiết bị" và badge trạng thái từng tham chiếu style `undefined` làm chữ nút tối màu trên nền xanh. Đã bổ sung đúng 4 style còn thiếu trong `src/screens/settings/settingsStyles.js`.
3. **Backend `createEmailAdapter` capture `nodemailer.createTransport` tại thời điểm import**: Khi tách DI adapter, binding sớm làm `vi.spyOn(nodemailer, 'createTransport')` không chặn được lời gọi mặc định. Đã chuyển sang wrapper gọi động `(...args) => nodemailer.createTransport(...args)`.

### 4.2. Lỗi có sẵn ghi nhận riêng (giữ nguyên hành vi theo phạm vi)
1. **Mobile `NotificationsSection` chưa nối API lưu/đọc tùy chọn kênh thông báo:** Các `Switch` (`push`, `email`, `inAppWeb`) trong `SettingsScreen.js` chỉ cập nhật state cục bộ (`notificationPreferences`), chưa đồng bộ với `GET/PATCH /api/settings/notifications`.
2. **Mobile `AlertContext` tạo ID cảnh báo bằng `Date.now()`** trong mỗi chu kỳ polling 2.5s (tạo key mới liên tục cho cảnh báo đang mở).
3. **Mobile `pushNotificationService.js` (dòng 150) và `HelpSupportSection` gán cứng `appVersion: '1.0.0'`** thay vì đọc động từ cấu hình Expo.
4. **Backend legacy `GET /api/privacy-data/export.csv`** vẫn xuất `user.email`/`user.name` chưa mask (đã giữ nguyên để tương thích backward contract với client/test cũ; luồng mới `POST /api/privacy-data/preview` và `POST /api/privacy-data/export` áp dụng đầy đủ masking và redaction).

---

## 5. Kết Quả Kiểm Chứng Sau Tái Cấu Trúc (Đo Trực Tiếp)

| Thành phần | Lệnh thực thi | Exit Code | Kết quả thực tế |
|---|---|---|---|
| **Backend Tests (Full + Boundary)** | `npm test --prefix backend -- --run --fileParallelism=false` | `0` | **27/27 files, 498/498 tests PASS** (`129.19s`, gồm `12` test mới tại `tests/architectureBoundaries.test.js`) |
| **Frontend Tests (Full + Boundary)** | `npm test --prefix frontend -- --run` | `0` | **26/26 files, 419/419 tests PASS** (`14.51s`, gồm `5` test mới tại `src/tests/layoutAndArchitecture.test.jsx`) |
| **Frontend Lint** | `npm run lint --prefix frontend` | `0` | **PASS** (0 errors, 0 warnings) |
| **Frontend Build** | `npm run build --prefix frontend` | `0` | **PASS** (`2.61s`, `190` modules, `index-BjUoGtD0.js` **915.45 kB**, `index-vOKlPUkY.css` **186.07 kB**) |
| **Mobile Lint** | `npm run lint --prefix mobile -- --max-warnings 0` | `0` | **PASS** (0 errors, 0 warnings) |
| **Mobile FCM Check** | `npm run check:fcm --prefix mobile` | `0` | **PASS** (`com.anonymous.smarthomeprivacy` đồng bộ `google-services.json`) |
| **Mobile Unit Tests** | `node --test mobile/tests/architecture.test.mjs` | `0` | **6/6 tests PASS** (`151.79ms`) |
| **Android Release APK** | `Push-Location mobile\android; .\gradlew.bat assembleRelease` | `0` | **BUILD SUCCESSFUL (`30s`)**, `792 modules` bundled; `70,200,202 bytes`, SHA-256: `2FB7DFA665D8878DB60821DDA21B8E280D77F0216BEF24FDC87508BF6B94E2A0` |
| **USB Phone Install & Boot** | `adb -s WWLZA67PSGBMCYAI reverse tcp:5000 tcp:5000` & `adb install -r ...` & `am start` | `0` | Cài thành công (`INSTALL=0`), `base.apk` sha256 trùng khớp `2fb7dfa6...`; app khởi động cold start (`PID=30218`), nạp bundle không crash, kết nối `http://127.0.0.1:5000` và lấy `GET /api/my-devices` HTTP 200 (6 thiết bị). Tương tác chạm UI trực tiếp bị chặn bởi màn hình khóa PIN phần cứng của điện thoại (`keyguard_pin_view`). |

---

## 6. Hướng Dẫn Mở Rộng Hệ Thống

### 6.1. Thêm một màn hình mới
- **Web (`frontend/src/`):** Tạo page trong `frontend/src/pages/` -> khai báo `<Route>` bên trong `ProtectedRoute` + `Layout` (hoặc `SettingsLayout` nếu nằm dưới `/settings/*`) trong `frontend/src/App.jsx`; dùng `PrivacyOwnerRoute` nếu trang dành riêng cho Owner; thêm tiêu đề route vào `shared/components/layout/getPageTitle.js` và liên kết trong `AppSidebar.jsx` / `settingsSections.js`.
- **Mobile (`mobile/src/`):** Tạo screen trong `mobile/src/screens/`, đăng ký case render mới trong `src/navigation/AppNavigator.js`; nếu là tab mới thì thêm nút vào `src/components/BottomTabBar.js`, nếu nhận điều hướng từ thông báo đẩy thì thêm ánh xạ trong `normalizeNotificationTarget` tại `src/navigation/navigationState.js`.

### 6.2. Thêm một nghiệp vụ Backend mới
1. Tạo schema trong `backend/src/models/` (nếu cần collection mới) và adapter ngoài trong `backend/src/adapters/` (nếu gọi HTTP/SMTP/FCM bên thứ ba).
2. Viết hàm kiểm tra đầu vào thuần trong `backend/src/validators/`.
3. Cài đặt nghiệp vụ thuần + phân quyền fail-closed trong `backend/src/services/` (nhận optional adapter để unit test độc lập).
4. Viết controller mỏng trong `backend/src/controllers/` để map `req` → service → status/JSON/`Cache-Control`.
5. Khai báo route + middleware (`requireAuth`, `verifyOrigin`, `requireJsonContentType`, rate limiter) trong `backend/src/routes/*Routes.js` và gắn vào `backend/src/routes/index.js`.

### 6.3. Thêm một loại thiết bị IoT mới
1. **Backend:** Bổ sung trường telemetry hợp lệ vào `backend/src/constants/deviceDataCatalog.js` và `LIVE_DEVICE_FIELDS` trong `backend/src/adapters/iotGatewayAdapter.js`; bổ sung quy tắc quan sát sự cố (kèm `ownershipEpoch`) trong `services/deviceObservationService.js` nếu thiết bị có cảnh báo tự động.
2. **Web Frontend:** Tạo thư mục module `frontend/src/modules/<device-id>/` với `config.js` (dữ liệu thuần) và component `index.jsx` (dùng `DevicePage` + `DeviceGuard`); đăng ký vào `frontend/src/modules/configs.js` (dữ liệu) và `frontend/src/modules/registry.js` (component). Routes + sidebar sẽ tự động cập nhật từ registry.
3. **Mobile:** Bổ sung hiển thị telemetry ở `mobile/src/components/DeviceCard.js`, điều khiển/chi tiết trong `DeviceDetailScreen.js` và logic cảnh báo tại `AlertContext.js` / `utils/safetySummary.js`.
