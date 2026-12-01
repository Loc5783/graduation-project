export const GUIDANCE_DATABASE = Object.freeze({
  gas_danger: {
    title: 'Xử lý Khẩn cấp: Cảm biến Gas vượt ngưỡng Nguy hiểm',
    enTitle: 'Emergency Action: Gas Sensor Exceeded Danger Threshold',
    severity: 'urgent',
    situation: 'Cảm biến khí gas MQ-2 đo được tín hiệu điện áp thô vượt ngưỡng nguy hiểm. Có khả năng cao khí gas bị rò rỉ hoặc có khói đậm đặc quanh khu vực đặt cảm biến.',
    prioritySteps: [
      { step: 1, text: 'RỜI KHỎI KHU VỰC NGUY HIỂM NGAY LẬP TỨC: Sơ tán người già, trẻ nhỏ và thú nuôi ra nơi thoáng khí an toàn.' },
      { step: 2, text: 'TUYỆT ĐỐI KHÔNG BẬT/TẮT CÔNG TẮC ĐIỆN, không cắm rút phích cắm, không bật đèn và không tạo bất kỳ tia lửa hoặc ngọn lửa nào.' },
      { step: 3, text: 'Mở các cửa sổ và cửa ra vào để thông gió CHỈ KHI có thể thực hiện an toàn trên lối thoát hiểm.' },
      { step: 4, text: 'Khóa van bình gas hoặc van đường ống cấp CHỈ KHI tiếp cận an toàn, không có lửa và người dùng biết rõ thao tác.' }
    ],
    whenToSeekHelp: 'Gọi ngay Cứu nạn cứu hộ 114 hoặc Đại lý cung cấp gas từ khoảng cách an toàn (bên ngoài ngôi nhà) khi phát hiện mùi gas nồng hoặc có nguy cơ cháy nổ.',
    disclaimer: 'Cảm biến MQ-2 đo tín hiệu điện áp ADC thô từ môi trường, chưa quy đổi thành ppm chuẩn phòng thí nghiệm. Luôn ưu tiên an toàn thực tế của bạn.'
  },
  gas_warning: {
    title: 'Cảnh báo: Chỉ số Gas tăng cao hơn mức bình thường',
    enTitle: 'Warning: Gas Level Higher Than Normal',
    severity: 'warning',
    situation: 'Cảm biến MQ-2 ghi nhận chỉ số gas hoặc khói ở mức cảnh báo vừa phải (có thể do đun nấu, cồn, hoặc rò rỉ nhỏ).',
    prioritySteps: [
      { step: 1, text: 'Kiểm tra ngay bếp gas xem có bị tắt lửa trong khi gas vẫn xì ra không.' },
      { step: 2, text: 'Bật quạt thông gió nếu khu vực an toàn, mở cửa sổ thông thoáng.' },
      { step: 3, text: 'Theo dõi lại chỉ số trên bảng điều khiển sau 2-3 phút xem có giảm về mức An toàn không.' }
    ],
    whenToSeekHelp: 'Nếu chỉ số tiếp tục tăng hoặc chuyển sang Nguy hiểm, thực hiện ngay quy trình khẩn cấp và gọi thợ kiểm tra đường ống.',
    disclaimer: 'Chỉ số đo là ADC thô, có thể chịu ảnh hưởng bởi độ ẩm hoặc cồn lau dọn.'
  },
  power_overload: {
    title: 'Cảnh báo: Quá tải Dòng điện trên Ổ cắm Thông minh',
    enTitle: 'Warning: Electrical Overload on Smart Plug',
    severity: 'urgent',
    situation: 'Thiết bị cắm vào ổ cắm tiêu thụ dòng điện vượt quá công suất an toàn quy định. Rơ-le đã tự động ngắt để bảo vệ đường dây.',
    prioritySteps: [
      { step: 1, text: 'Rút phích cắm của các thiết bị có công suất lớn (bình nóng lạnh, bàn ủi, lò sưởi, bếp từ) ra khỏi ổ cắm.' },
      { step: 2, text: 'Kiểm tra bằng mắt và tay xem thân ổ cắm, dây điện có bị nóng, bốc mùi khét hoặc biến dạng nhựa không.' },
      { step: 3, text: 'Để ổ cắm nguội tự nhiên trước khi xem xét bật lại rơ-le qua bảng điều khiển.' }
    ],
    whenToSeekHelp: 'Nếu phát hiện mùi khét, dây dẫn bị cháy xém hoặc aptomat phòng bị nhảy, liên hệ ngay thợ điện chuyên nghiệp để kiểm tra tải.',
    disclaimer: 'Rơ-le phần mềm chỉ hỗ trợ ngắt bảo vệ; luôn tuân thủ tải điện cho phép của ổ cắm vật lý.'
  },
  door_tamper: {
    title: 'Cảnh báo An ninh: Khóa cửa bị Rung chấn hoặc Mở cưỡng bức',
    enTitle: 'Security Alert: Door Lock Vibration / Forced Open',
    severity: 'urgent',
    situation: 'Cảm biến an ninh ghi nhận cửa bị mở bất thường mà không có lệnh mở khóa hợp lệ hoặc có tác động lực cạy cửa.',
    prioritySteps: [
      { step: 1, text: 'Kiểm tra xem người thân trong nhà có mở cửa bình thường bằng chìa cơ hoặc gạt chốt trong không.' },
      { step: 2, text: 'Nếu đang đi vắng, kiểm tra camera an ninh (nếu có) hoặc nhờ bảo vệ tòa nhà/hàng xóm ngó qua cửa căn hộ.' },
      { step: 3, text: 'Nếu nghi ngờ có kẻ đột nhập, giữ khoảng cách an toàn, không tự ý đối đầu một mình.' }
    ],
    whenToSeekHelp: 'Liên hệ ngay bảo vệ tòa nhà hoặc công an khu vực nếu phát hiện ổ khóa bị phá hoặc có dấu hiệu đột nhập.',
    disclaimer: 'Cảnh báo dựa trên cảm biến tiếp điểm từ và rung chấn của khóa; không thay thế hoàn toàn lực lượng bảo vệ thực địa.'
  },
  window_alarm: {
    title: 'Cảnh báo An ninh: Cửa sổ mở hoặc có Chuyển động trong chế độ vắng nhà',
    enTitle: 'Security Alert: Window Opened / Motion Detected',
    severity: 'urgent',
    situation: 'Cảm biến PIR hoặc công tắc từ ghi nhận có chuyển động hoặc cửa sổ bị mở trong khi nhà đang ở chế độ Đi vắng / Đang ngủ.',
    prioritySteps: [
      { step: 1, text: 'Xác nhận lại với các thành viên trong gia đình xem có ai mở cửa sổ để đón gió không.' },
      { step: 2, text: 'Kiểm tra khu vực cửa sổ có bị gió giật làm rung công tắc từ hoặc rèm cửa lay động trước mắt PIR không.' },
      { step: 3, text: 'Khóa chặt chốt cửa sổ sau khi kiểm tra xong.' }
    ],
    whenToSeekHelp: 'Báo cho ban quản lý nếu cửa sổ ở tầng thấp có dấu hiệu cạy từ bên ngoài.',
    disclaimer: 'Cảm biến PIR hồng ngoại có thể kích hoạt bởi rèm cửa bay hoặc thú cưng trong nhà.'
  },
  device_offline: {
    title: 'Hỗ trợ Kỹ thuật: Thiết bị Mất kết nối (Ngoại tuyến)',
    enTitle: 'Technical Support: Device Disconnected (Offline)',
    severity: 'info',
    situation: 'Gateway không nhận được bản tin dữ liệu mới từ thiết bị trong hơn 15 giây qua.',
    prioritySteps: [
      { step: 1, text: 'Kiểm tra nguồn điện cắm hoặc pin của thiết bị (đèn LED trạng thái trên bo mạch có sáng không).' },
      { step: 2, text: 'Kiểm tra xem bộ phát Wi-Fi gia đình có đang hoạt động bình thường không.' },
      { step: 3, text: 'Khởi động lại thiết bị bằng cách rút nguồn điện trong 5 giây rồi cắm lại.' }
    ],
    whenToSeekHelp: 'Nếu thiết bị vẫn không kết nối lại sau khi khởi động, hãy tạo lịch kiểm tra bảo trì kỹ thuật.',
    disclaimer: 'Trạng thái ngoại tuyến phụ thuộc vào kết nối mạng không dây và Gateway nội bộ.'
  },
  bin_full: {
    title: 'Nhắc nhở: Thùng rác thông minh sắp đầy',
    enTitle: 'Notice: Smart Bin Almost Full',
    severity: 'info',
    situation: 'Cảm biến siêu âm ghi nhận khoảng cách tới rác ngắn lại, mức đầy đã vượt quá 90%.',
    prioritySteps: [
      { step: 1, text: 'Buộc kín túi rác và mang rác đi đổ để tránh bốc mùi hoặc thu hút côn trùng.' },
      { step: 2, text: 'Lau nhẹ mắt cảm biến siêu âm trên nắp thùng nếu có bụi bẩn bám dính.' },
      { step: 3, text: 'Lồng túi rác mới vào thùng.' }
    ],
    whenToSeekHelp: 'Không cần hỗ trợ kỹ thuật trừ khi cảm biến báo đầy ảo dù thùng trống hoàn toàn.',
    disclaimer: 'Cảm biến siêu âm đo khoảng cách mặt phẳng rác cao nhất trong thùng.'
  }
});

/**
 * Lấy hướng dẫn hành động tương ứng với loại cảnh báo
 */
export function getActionGuidance(alertType, liveData = null) {
  const normalizedKey = alertType ? alertType.toLowerCase().replace(/[^a-z0-9_]/g, '_') : 'device_offline';
  let guidance = GUIDANCE_DATABASE[normalizedKey];

  // Fallback matching
  if (!guidance) {
    if (normalizedKey.includes('gas') && normalizedKey.includes('danger')) guidance = GUIDANCE_DATABASE.gas_danger;
    else if (normalizedKey.includes('gas')) guidance = GUIDANCE_DATABASE.gas_warning;
    else if (normalizedKey.includes('overload') || normalizedKey.includes('plug')) guidance = GUIDANCE_DATABASE.power_overload;
    else if (normalizedKey.includes('door') || normalizedKey.includes('lock')) guidance = GUIDANCE_DATABASE.door_tamper;
    else if (normalizedKey.includes('window') || normalizedKey.includes('motion')) guidance = GUIDANCE_DATABASE.window_alarm;
    else if (normalizedKey.includes('bin')) guidance = GUIDANCE_DATABASE.bin_full;
    else guidance = GUIDANCE_DATABASE.device_offline;
  }

  return {
    ...guidance,
    evidenceTimestamp: liveData?.observedAt || new Date().toISOString(),
    liveDataEvidence: liveData?.data || null,
    freshness: liveData?.fresh ? 'Trực tuyến (< 15 giây)' : 'Ngoại tuyến / Dữ liệu cũ'
  };
}
