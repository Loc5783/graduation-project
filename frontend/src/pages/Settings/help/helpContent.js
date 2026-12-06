export const FAQ_ITEMS = [
  {
    q_vi: '“Trực tuyến” và “Dữ liệu cũ (Stale)” khác nhau như thế nào?',
    q_en: 'What is the difference between “Online” and “Stale data”?',
    a_vi: 'Trực tuyến có nghĩa là Gateway vừa nhận được bản tin đo mới từ thiết bị trong vòng 15 giây qua. Nếu quá 15 giây không có gói tin mới, thiết bị sẽ chuyển sang trạng thái Ngoại tuyến; các thông số hiển thị chỉ là bản tin cũ cuối cùng nhận được.',
    a_en: 'Online means the Gateway received new telemetry within the last 15 seconds. If no message arrives for over 15 seconds, the device switches to Offline; shown values are merely the last known readings.'
  },
  {
    q_vi: 'Cảm biến khí gas MQ-2 hiển thị giá trị gì? Có phải ppm phòng thí nghiệm?',
    q_en: 'What does the MQ-2 gas sensor measure? Is it lab-calibrated ppm?',
    a_vi: 'Không. Giá trị gasRaw là số đọc ADC thô từ cảm biến tương tự, chưa qua hiệu chuẩn phòng thí nghiệm thành nồng độ ppm tuyệt đối. Hệ thống sử dụng giá trị này để phát hiện xu hướng tăng đột ngột của khí dễ cháy và kích hoạt cảnh báo an toàn.',
    a_en: 'No. The gasRaw value is a raw analog ADC reading, not lab-calibrated ppm. The system uses it to detect sharp rising trends of combustible gas and trigger safety warnings.'
  },
  {
    q_vi: 'Tại sao người được chia sẻ (Viewer) không thể xuất dữ liệu hoặc đổi tên thiết bị?',
    q_en: 'Why can’t shared viewers export telemetry or rename devices?',
    a_vi: 'Để tuân thủ nguyên tắc Quyền riêng tư theo thiết kế (Privacy by Design), chỉ Chủ sở hữu (Owner) - người trực tiếp quản lý thiết bị vật lý - mới có quyền tải toàn bộ lịch sử viễn trắc, đổi tên hoặc gỡ thiết bị. Người xem chỉ được phép theo dõi trạng thái hiện tại.',
    a_en: 'Under Privacy-by-Design principles, only the physical Owner can export historical telemetry, rename, or unclaim devices. Viewers have read-only access to live status.'
  },
  {
    q_vi: 'Tôi cần làm gì khi thiết bị báo Ngoại tuyến (Offline)?',
    q_en: 'What should I do when a device shows Offline?',
    a_vi: '1. Kiểm tra nguồn cấp điện của thiết bị (đèn LED nguồn trên board ESP32).\n2. Kiểm tra bộ phát Wi-Fi nhà bạn và Gateway trung tâm.\n3. LƯU Ý AN TOÀN QUAN TRỌNG: Ngoại tuyến KHÔNG đồng nghĩa với an toàn. Khi thiết bị mất tín hiệu, hệ thống không thể xác nhận có sự cố rò rỉ gas hay cháy nổ hay không.',
    a_en: '1. Check the device power supply (LED on the ESP32 board).\n2. Check your home Wi-Fi and the central Gateway.\n3. IMPORTANT SAFETY NOTE: Offline does NOT mean safe. When offline, the system cannot verify whether leaks or hazards exist.'
  },
  {
    q_vi: 'Hệ thống lưu trữ dữ liệu cá nhân trong bao lâu?',
    q_en: 'How long does the system retain personal data?',
    a_vi: 'Chủ sở hữu có thể tùy chọn thời gian lưu trữ dữ liệu viễn trắc (7 ngày, 30 ngày hoặc 90 ngày) trong mục Cài đặt → Quyền riêng tư. Dữ liệu sự cố an ninh và nhật ký kiểm toán phiên đăng nhập được lưu trữ tối thiểu 90 ngày để phục vụ bảo mật.',
    a_en: 'Owners can configure telemetry retention (7, 30, or 90 days) in Settings → Privacy. Security incident and session audit logs are kept for 90 days for safety integrity.'
  },
  {
    q_vi: 'Làm thế nào để nhận thông báo đẩy trên điện thoại khi có sự cố khẩn cấp?',
    q_en: 'How can I receive push notifications on mobile for emergency alerts?',
    a_vi: 'Tải ứng dụng di động SmartHome Privacy Mobile, đăng nhập vào tài khoản của bạn, và vào Cài đặt → Thông báo để kích hoạt kênh Thông báo đẩy (Push). Đảm bảo cấp quyền hiển thị thông báo cho ứng dụng trong cài đặt hệ điều hành Android.',
    a_en: 'Install the SmartHome Privacy Mobile app, sign in to your account, and go to Settings → Notifications to enable Push. Ensure notification permissions are granted in Android settings.'
  }
];

export const GUIDES = [
  {
    id: 'register',
    icon: '📝',
    title_vi: '1. Đăng ký tài khoản & Xác minh email OTP',
    title_en: '1. Account Registration & Email OTP Verification',
    steps_vi: [
      'Nhập họ tên, email chính chủ và mật khẩu mạnh (tối thiểu 8 ký tự, bao gồm chữ hoa, chữ thường và số).',
      'Kiểm tra hòm thư đến hoặc thư rác để nhận mã OTP gồm 6 chữ số.',
      'Nhập mã OTP trong vòng 15 phút để kích hoạt tài khoản thành công.'
    ],
    steps_en: [
      'Enter your name, primary email and strong password (min 8 chars with upper, lower and numbers).',
      'Check your inbox or spam folder for a 6-digit OTP verification code.',
      'Enter the 6-digit code within 15 minutes to activate your account.'
    ]
  },
  {
    id: 'claim',
    icon: '📡',
    title_vi: '2. Thêm thiết bị mới vào hệ thống (Ghép nối Claim)',
    title_en: '2. Claiming & Pairing New Devices',
    steps_vi: [
      'Tìm tem nhãn vật lý dán trên thân vỏ thiết bị thông minh.',
      'Ghi nhận Mã nhận diện (Device Code, ví dụ: TRTM01) và Mã ghép nối bí mật (Pairing Secret gồm ít nhất 12 ký tự ngẫu nhiên).',
      'Tại trang Tổng quan, bấm nút "+ Thêm thiết bị", điền mã và bấm "Ghép nối thiết bị".',
      'Sau khi ghép nối thành công, bạn trở thành Chủ sở hữu duy nhất của thiết bị đó.'
    ],
    steps_en: [
      'Locate the physical label on your smart device enclosure.',
      'Read the Device Code (e.g. TRTM01) and private Pairing Secret (at least 12 random chars).',
      'On Overview, click "+ Add Device", enter both codes, and submit.',
      'Once verified, you become the exclusive physical owner of that device.'
    ]
  },
  {
    id: 'share',
    icon: '👥',
    title_vi: '3. Chia sẻ thiết bị cho thành viên (Chủ sở hữu vs Người xem)',
    title_en: '3. Sharing Devices with Family (Owner vs Viewer)',
    steps_vi: [
      'Chủ sở hữu có toàn quyền: đổi tên gợi nhớ, cấu hình quyền riêng tư, tải lịch sử dữ liệu, chia sẻ hoặc gỡ thiết bị.',
      'Để chia sẻ cho người thân: Người đó cần có tài khoản trong hệ thống. Nhập email của họ vào mục "Chia sẻ thiết bị".',
      'Người được chia sẻ (Người xem) chỉ có thể xem số đo viễn trắc; không thể đổi tên, điều khiển bật/tắt van, hay xuất dữ liệu cá nhân của chủ nhà.',
      'Chủ nhà có thể thu hồi quyền xem bất kỳ lúc nào chỉ bằng một cú nhấp chuột.'
    ],
    steps_en: [
      'The Owner retains full control: renaming, privacy toggles, data export, sharing, and unclaiming.',
      'To share with family: Ensure they registered an account, then enter their email in "Device Sharing".',
      'Viewers have read-only access: they cannot rename, actuate relays/valves, or download owner records.',
      'The Owner can revoke view permissions instantly at any time.'
    ]
  },
  {
    id: 'offline',
    icon: '⚠️',
    title_vi: '4. Xử lý khi thiết bị báo Ngoại tuyến hoặc Mất kết nối Hub',
    title_en: '4. Troubleshooting Disconnected Devices & Hub Offline',
    steps_vi: [
      'Kiểm tra đèn LED trạng thái trên bo mạch phần cứng ESP32. Nếu đèn tắt, cắm lại nguồn 5V/Type-C.',
      'Kiểm tra tín hiệu Wi-Fi tại vị trí lắp đặt thiết bị.',
      'Kiểm tra chỉ báo "Trạng thái Hub" trên thanh công cụ trên cùng. Nếu Hub báo "Ngoại tuyến", máy chủ Gateway IoT đang tạm gián đoạn.',
      'LƯU Ý AN TOÀN: Khi thiết bị hoặc Hub ngoại tuyến, hệ thống sẽ KHÔNG BAO GIỜ báo an toàn, vì dữ liệu cũ không thể chứng minh hiện tại không có rò rỉ gas hay cháy nổ.'
    ],
    steps_en: [
      'Check the hardware status LED on the ESP32. If off, reconnect the 5V power supply.',
      'Verify Wi-Fi reception at the installation spot.',
      'Inspect the "Hub Status" indicator in the topbar. If "Offline", the IoT Gateway is disconnected.',
      'SAFETY WARNING: When devices or Hub are offline, the system NEVER reports safe, because stale data cannot guarantee safety.'
    ]
  },
  {
    id: 'privacy_export',
    icon: '🔒',
    title_vi: '5. Cấu hình thông báo & Xuất dữ liệu quyền riêng tư',
    title_en: '5. Notification Preferences & Privacy Data Export',
    steps_vi: [
      'Vào Cài đặt → Thông báo để cấu hình kênh nhận cảnh báo (Push trên điện thoại, Email khẩn cấp, Giờ yên lặng DND).',
      'Vào Cài đặt → Quyền riêng tư & Dữ liệu để chọn thời gian lưu trữ viễn trắc (7/30/90 ngày).',
      'Sử dụng tính năng "Xem trước dữ liệu" để kiểm tra số lượng bản ghi và các trường thông tin trước khi tải file CSV hoặc JSON.',
      'Hệ thống tự động loại bỏ các thông tin nhạy cảm (mật khẩu, khóa bí mật, token phiên) trong file xuất.'
    ],
    steps_en: [
      'Open Settings → Notifications to manage channels (Mobile Push, Emergency Email, Quiet Hours).',
      'Open Settings → Privacy to adjust telemetry retention periods (7, 30, or 90 days).',
      'Use "Data Preview" to review record counts and sanitized samples before downloading CSV or JSON.',
      'Sensitive tokens, pairing secrets, and password hashes are automatically redacted from exports.'
    ]
  }
];
