export function buildEmergencyIncidentEmail({ title, message, deviceId, incidentId, now }) {
  const subject = `[CẢNH BÁO AN TOÀN] ${title} tại thiết bị ${deviceId}`;
  const text = `${title}\n${message}\nThời gian: ${now.toLocaleString('vi-VN')}\nMã sự cố: ${incidentId}\n\nQuy trình an toàn khẩn cấp:\n1. Rời khỏi khu vực nguy hiểm ngay lập tức.\n2. Tuyệt đối KHÔNG bật/tắt công tắc điện hoặc tạo tia lửa.\n3. Mở cửa thông gió CHỈ KHI có thể thực hiện an toàn.\n4. Khóa van gas CHỈ KHI tiếp cận an toàn và biết rõ thao tác.\n5. Gọi 114 hoặc đơn vị gas khi nguy hiểm.`;
  const html = `<div style="font-family:sans-serif;padding:16px;border:1px solid #e53e3e;border-radius:8px;">
            <h2 style="color:#e53e3e;margin:0 0 12px 0;">⚠️ ${title}</h2>
            <p style="font-size:16px;color:#2d3748;"><strong>Thiết bị:</strong> ${deviceId}</p>
            <p style="font-size:15px;color:#4a5568;">${message}</p>
            <div style="background:#fff5f5;padding:14px;border-radius:6px;margin:16px 0;line-height:1.6;">
              <strong style="color:#c53030;">Quy trình xử lý an toàn khẩn cấp:</strong>
              <ol style="margin:8px 0 0 16px;padding:0;">
                <li><strong>Rời khỏi khu vực nguy hiểm ngay lập tức:</strong> Sơ tán người già, trẻ nhỏ ra vị trí thoáng khí an toàn.</li>
                <li><strong>Tuyệt đối KHÔNG tạo tia lửa:</strong> Không bật/tắt công tắc điện, không cắm rút phích cắm, không dùng đèn pin hoặc ngọn lửa trần.</li>
                <li><strong>Mở cửa sổ thông gió:</strong> Chỉ thực hiện khi có thể mở an toàn trên đường di tản.</li>
                <li><strong>Khóa van gas:</strong> Chỉ thao tác khi tiếp cận an toàn và biết rõ cách khóa van.</li>
                <li><strong>Gọi cứu hộ khẩn cấp:</strong> Liên hệ ngay 114 hoặc đơn vị gas từ bên ngoài khu vực nguy hiểm.</li>
              </ol>
            </div>
            <p style="font-size:12px;color:#718096;margin-top:12px;">Lưu ý kỹ thuật: Cảm biến trả về giá trị điện áp ADC thô, chưa quy đổi thành ppm phòng thí nghiệm.</p>
            <p style="font-size:12px;color:#a0aec0;">Mã sự cố hệ thống: ${incidentId}</p>
          </div>`;

  return { subject, text, html };
}
