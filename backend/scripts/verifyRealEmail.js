import 'dotenv/config';
import { sendEmail, isEmailConfigured } from '../src/services/emailService.js';

async function main() {
  console.log('[Verify SMTP] Kiểm tra cấu hình:', isEmailConfigured());
  if (!isEmailConfigured()) {
    console.error('[Verify SMTP] Lỗi: Biến môi trường SMTP chưa được cấu hình.');
    process.exit(1);
  }

  const timestamp = new Date().toISOString();
  console.log('[Verify SMTP] Bắt đầu gửi email thực tế tới locaz5783@gmail.com...');

  const result = await sendEmail({
    to: 'locaz5783@gmail.com',
    subject: `[Smart Home Privacy Dashboard] Xác nhận nghiệm thu hệ thống email thật - ${timestamp}`,
    text: `Chào bạn,\n\nĐây là email kiểm tra xác nhận máy chủ Smart Home Privacy Dashboard đã kết nối và gửi thành công qua máy chủ SMTP thực tế.\n\nThời gian gửi: ${timestamp}\nNgười nhận: locaz5783@gmail.com\nTrạng thái: THÀNH CÔNG.\n`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #10b981; border-radius: 8px;">
        <h2 style="color: #10b981; border-bottom: 2px solid #10b981; padding-bottom: 8px;">Xác nhận gửi email nghiệm thu thành công</h2>
        <p style="font-size: 15px; color: #334155;">Hệ thống máy chủ <strong>Smart Home Privacy Dashboard</strong> đã kết nối và gửi thành công email này qua SMTP thật.</p>
        <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
          <tr><td style="padding: 6px; font-weight: bold; width: 140px;">Người nhận:</td><td style="padding: 6px;">locaz5783@gmail.com</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Thời gian gửi:</td><td style="padding: 6px;">${timestamp}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Kênh:</td><td style="padding: 6px;">Nodemailer (SMTP Gmail SSL)</td></tr>
        </table>
        <p style="font-size: 12px; color: #64748b; margin-top: 24px;">Email nghiệm thu tự động cho Smart Home Privacy Dashboard.</p>
      </div>
    `
  });

  console.log('[Verify SMTP] GỬI EMAIL THỰC TẾ THÀNH CÔNG!');
  console.log('[Verify SMTP] Message ID:', result?.messageId || 'N/A');
  console.log('[Verify SMTP] Response:', result?.response || 'OK');
}

main().catch(err => {
  console.error('[Verify SMTP] LỖI GỬI EMAIL:', err.message);
  process.exit(1);
});
