export const SUPPORT_EMAIL = 'locaz5783@gmail.com';

export const SECTION_TITLES = {
  menu: 'Cài đặt',
  appearance: 'Giao diện ứng dụng',
  privacy: 'Quyền riêng tư & Dữ liệu',
  help: 'Trợ giúp & Hỗ trợ kỹ thuật',
  account: 'Tài khoản',
  security: 'Bảo mật phiên',
  notifications: 'Cài đặt thông báo'
};

export const SETTINGS_MENU_ITEMS = [
  ['appearance', 'color-palette-outline', 'Giao diện ứng dụng', 'Chủ đề, ngôn ngữ, cỡ chữ, tương phản'],
  ['privacy', 'shield-checkmark-outline', 'Quyền riêng tư & Dữ liệu', 'Thời gian lưu trữ, xem trước và xuất dữ liệu'],
  ['help', 'help-circle-outline', 'Trợ giúp & Hỗ trợ kỹ thuật', 'Hướng dẫn sử dụng, xử lý lỗi và gửi email'],
  ['account', 'person-outline', 'Hồ sơ tài khoản', 'Thông tin cá nhân và nhật ký bảo mật'],
  ['security', 'key-outline', 'Bảo mật phiên đăng nhập', 'Theo dõi và đăng xuất các phiên'],
  ['notifications', 'notifications-outline', 'Tùy chọn thông báo', 'Khung giờ yên lặng, kênh nhận']
];

export const HELP_SECTIONS = [
  {
    id: 'get-started',
    title: '1. Bắt đầu sử dụng',
    icon: 'rocket-outline',
    content: [
      '• Đăng ký tài khoản: Sử dụng email thật của bạn. Hệ thống sẽ gửi mã xác thực 6 chữ số qua hòm thư.',
      '• Xác minh email: Nhập mã xác minh trên ứng dụng để hoàn tất kích hoạt.',
      '• Cấu hình máy chủ LAN: Khi dùng điện thoại thật và laptop cùng mạng Wi-Fi, nhập địa chỉ dạng http://<IP-Laptop>:5000 (Ví dụ: http://192.168.2.39:5000).',
      '• Kiểm tra kết nối: Bấm nút "Kiểm tra kết nối" để xác nhận ứng dụng gửi nhận lệnh tốt tới máy chủ.'
    ]
  },
  {
    id: 'add-devices',
    title: '2. Thêm thiết bị mới',
    icon: 'hardware-chip-outline',
    content: [
      '• Mã thiết bị (Device Code): Mã công khai in trên vỏ máy (Ví dụ: CBMT01, KCTM01, TRTM01).',
      '• Mã ghép nối bí mật (Pairing Secret): Khóa bí mật tối thiểu 12 ký tự in riêng trên tem tem niêm phong để chống chiếm quyền trái phép.',
      '• Phân biệt: Mã thiết bị là định danh mở; Mã bí mật là mật khẩu vật lý xác thực quyền sở hữu lần đầu.',
      '• Xử lý lỗi: Nếu thiết bị đã có chủ sở hữu, bạn không thể ghép nối cho tới khi chủ cũ thực hiện "Gỡ thiết bị" (Unclaim).'
    ]
  },
  {
    id: 'device-status',
    title: '3. Hiểu trạng thái thiết bị',
    icon: 'pulse-outline',
    content: [
      '• Trực tuyến (Online): Thiết bị gửi bản tin cảm biến đều đặn trong vòng dưới 15 giây.',
      '• Ngoại tuyến (Offline): Thiết bị không gửi dữ liệu quá 15 giây hoặc mất kết nối mạng.',
      '• Dữ liệu cũ (Stale): Thông số hiển thị là giá trị lịch sử ghi nhận trước đó, không phản ánh hiện tại.',
      '• Chưa có dữ liệu: Thiết bị mới ghép nối và chưa phát sinh bản tin đầu tiên.',
      '• Hub mất kết nối: Ứng dụng không thể kết nối tới Hub điều khiển trung tâm.',
      '• LƯU Ý BẢO MẬT: Trạng thái Offline KHÔNG đồng nghĩa với an toàn. Khi thiết bị ngoại tuyến, bạn không thể biết sự cố có đang xảy ra hay không.'
    ]
  },
  {
    id: 'alert-center',
    title: '4. Trung tâm cảnh báo & Ứng phó sự cố',
    icon: 'flame-outline',
    content: [
      '• Mức độ cảnh báo: SAFE (An toàn), WARNING (Chú ý), DANGER (Nguy hiểm khẩn cấp), OFFLINE (Mất kết nối), UNKNOWN (Chưa xác định).',
      '• QUY TRÌNH KHI RÒ RỈ GAS: 1. Rời khỏi khu vực nguy hiểm ngay lập tức. 2. TUYỆT ĐỐI KHÔNG bật/tắt công tắc điện, không cắm rút phích cắm, không tạo tia lửa. 3. Mở cửa thông gió CHỈ KHI thực hiện an toàn trên đường thoát. 4. Khóa van gas CHỈ KHI tiếp cận an toàn và biết rõ thao tác. 5. Gọi cứu hộ 114 hoặc đơn vị gas từ bên ngoài. (Lưu ý: Cảm biến đo điện áp ADC thô, không phải ppm phòng lab).',
      '• KHI KHÓA CỬA BÁO ĐỘNG BỊ CẠY: Quan sát camera hoặc khu vực từ vị trí an toàn, khóa chốt cơ dự phòng, thông báo cho người thân hoặc lực lượng bảo vệ/công an.',
      '• KHI THIẾT BỊ MẤT KẾT NỐI: Kiểm tra nguồn điện adapter và sóng Wi-Fi của thiết bị tại vị trí lắp đặt.'
    ]
  },
  {
    id: 'sharing',
    title: '5. Chia sẻ quyền xem thiết bị',
    icon: 'share-social-outline',
    content: [
      '• Chủ sở hữu (Owner): Có toàn quyền điều khiển rơ-le, đổi tên gợi nhớ, quản lý lịch sử bảo trì, chia sẻ hoặc gỡ thiết bị.',
      '• Người chỉ xem (Viewer): Chỉ được xem thông số cảm biến thời gian thực, không thể điều khiển công tắc, không thể chia sẻ lại cho người khác.',
      '• Thu hồi quyền xem: Chủ sở hữu có thể thu hồi quyền của bất kỳ tài khoản người xem nào bất kỳ lúc nào.'
    ]
  },
  {
    id: 'privacy-mgmt',
    title: '6. Quyền riêng tư & Dữ liệu cá nhân',
    icon: 'lock-closed-outline',
    content: [
      '• Dữ liệu thu thập: Chỉ thu thập các chỉ số vật lý phục vụ an ninh (nhiệt độ, độ ẩm, nồng độ gas thô, trạng thái đóng/mở cửa).',
      '• KHÔNG BAO GIỜ THU THẬP: Không có hình ảnh camera lén, không ghi âm mic thoại.',
      '• Dữ liệu không bao giờ xuất: Khóa ghép nối bí mật, mật khẩu hash, token phiên, cookie đăng nhập.',
      '• Xuất báo cáo minh bạch: Bạn có quyền xem trước và xuất toàn bộ lịch sử dữ liệu của tài khoản dưới định dạng CSV hoặc JSON.'
    ]
  },
  {
    id: 'account-sec',
    title: '7. Tài khoản và Bảo mật phiên',
    icon: 'shield-checkmark-outline',
    content: [
      '• Quản lý phiên: Theo dõi tất cả các điện thoại hoặc trình duyệt đang đăng nhập tài khoản của bạn.',
      '• Đăng xuất mọi nơi: Thu hồi lập tức toàn bộ phiên làm việc khác khi nghi ngờ lộ mật khẩu.',
      '• Đổi mật khẩu: Mật khẩu mới bảo vệ tài khoản và tự động làm hết hạn các phiên cũ.'
    ]
  },
  {
    id: 'faq',
    title: '8. Câu hỏi thường gặp & Xử lý lỗi',
    icon: 'help-buoy-outline',
    content: [
      '• Không kết nối được Backend: Đảm bảo điện thoại và máy tính cùng kết nối 1 mạng Wi-Fi (cùng dải IP 192.168.x.x) và Backend đang chạy.',
      '• Đổi địa chỉ Wi-Fi: Vào Cài đặt > Cấu hình kết nối Backend > Nhập URL IP mới > Bấm Kiểm tra kết nối > Lưu địa chỉ.',
      '• Không thấy thiết bị: Vuốt màn hình từ trên xuống để làm mới danh sách.',
      '• Không nhận được email xác nhận: Kiểm tra hộp thư Rác/Spam hoặc liên hệ hỗ trợ kỹ thuật qua form bên dưới.'
    ]
  }
];

export const DATA_GROUPS = [
  { id: 'profile', label: 'Hồ sơ tài khoản', desc: 'Họ tên, email, vai trò, ngày tạo và cài đặt lưu trữ' },
  { id: 'devices', label: 'Danh sách thiết bị', desc: 'Thiết bị sở hữu và thiết bị được chia sẻ quyền xem' },
  { id: 'telemetry', label: 'Lịch sử dữ liệu cảm biến', desc: 'Số đo cảm biến gas, cửa sổ, rơ-le (chỉ dành cho chủ sở hữu)' },
  { id: 'alerts', label: 'Lịch sử cảnh báo & Thông báo', desc: 'Các sự cố an ninh và thông báo hệ thống đã nhận' },
  { id: 'security', label: 'Nhật ký bảo mật & Hoạt động', desc: 'Lịch sử đăng nhập, đổi mật khẩu, ghép nối thiết bị' },
  { id: 'sharing', label: 'Lịch sử người xem truy cập', desc: 'Lượt mở xem của người được chia sẻ thiết bị' }
];

export const SUPPORT_TOPICS = [
  ['account', 'Tài khoản'],
  ['device', 'Thiết bị'],
  ['alerts', 'Cảnh báo'],
  ['privacy', 'Quyền riêng tư'],
  ['sharing', 'Chia sẻ'],
  ['bug', 'Lỗi ứng dụng'],
  ['other', 'Khác']
];
