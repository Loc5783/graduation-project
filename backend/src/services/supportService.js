import SupportRequest from '../models/SupportRequest.js';
import { isEmailConfigured, sendEmail } from './emailService.js';
import { escapeHtml, validateSupportPayload } from '../validators/supportValidator.js';

export async function submitSupportRequest({
  user,
  payload,
  supportToEmail = process.env.SUPPORT_TO_EMAIL || 'locaz5783@gmail.com',
  emailAdapter = { sendEmail, isConfigured: isEmailConfigured },
  clock = () => new Date()
}) {
  if (user.emailVerificationRequired && !user.emailVerifiedAt) {
    return {
      ok: false,
      statusCode: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Tài khoản chưa xác minh địa chỉ email. Vui lòng xác minh email trước khi gửi yêu cầu hỗ trợ kỹ thuật.'
    };
  }

  const validation = validateSupportPayload(payload, user);
  if (!validation.valid) {
    return {
      ok: false,
      statusCode: validation.statusCode,
      code: validation.code,
      message: validation.message
    };
  }

  const { topic, topicLabel, cleanTitle, priority, priorityLabel, cleanName, trimmedMessage, cleanDiagnostics } = validation.data;
  const now = clock();
  const replyEmail = user.email.toLowerCase().trim();
  const requestId = `SR-${now.getTime().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const supportDoc = new SupportRequest({
    requestId,
    userId: user._id,
    fullName: cleanName,
    replyEmail,
    topic,
    topicLabel,
    title: cleanTitle,
    priority,
    message: trimmedMessage,
    diagnostics: cleanDiagnostics || {},
    recipientEmail: supportToEmail,
    status: 'PENDING'
  });

  const emailSubject = cleanTitle
    ? `[Smart Home Privacy Support] [${priorityLabel}] ${cleanTitle} - ${requestId}`
    : `[Smart Home Privacy Support] [${topicLabel}] - ${requestId}`;

  if (!emailAdapter.isConfigured()) {
    supportDoc.status = 'FAILED_CONFIG';
    supportDoc.sendError = 'EMAIL_NOT_CONFIGURED';
    await supportDoc.save();

    return {
      ok: false,
      statusCode: 503,
      code: 'EMAIL_NOT_CONFIGURED',
      message: `Hệ thống gửi thư tự động chưa sẵn sàng. Bạn có thể mở ứng dụng email để gửi trực tiếp tới ${supportToEmail}.`,
      data: {
        requestId,
        supportEmail: supportToEmail,
        subject: emailSubject,
        body: `Mã yêu cầu: ${requestId}\nNgười gửi: ${cleanName} (${replyEmail})\nChủ đề: ${topicLabel}\nƯu tiên: ${priorityLabel}\nTiêu đề: ${cleanTitle || 'Không có'}\n\nNội dung:\n${trimmedMessage}`
      }
    };
  }

  try {
    const safeUserId = `...${String(user._id).slice(-6)}`;
    const safeTime = now.toISOString();

    const textBody = [
      'YÊU CẦU HỖ TRỢ TỪ ỨNG DỤNG SMART HOME PRIVACY',
      '===========================================',
      `Mã yêu cầu: ${requestId}`,
      `Chủ đề: ${topicLabel}`,
      `Mức độ ưu tiên: ${priorityLabel}`,
      cleanTitle ? `Tiêu đề: ${cleanTitle}` : null,
      `Người gửi: ${cleanName}`,
      `Email phản hồi: ${replyEmail}`,
      `Mã người dùng: ${safeUserId}`,
      `Thời gian: ${safeTime}`,
      cleanDiagnostics ? `Chẩn đoán: App v${cleanDiagnostics.appVersion || 'N/A'}, OS: ${cleanDiagnostics.platform || 'N/A'}` : null,
      `\nNỘI DUNG YÊU CẦU:\n${trimmedMessage}`
    ].filter(Boolean).join('\n');

    const htmlBody = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: #0f766e; border-bottom: 2px solid #0f766e; padding-bottom: 8px;">
            [Smart Home Privacy Support] ${escapeHtml(topicLabel)}
          </h2>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 14px;">
            <tr><td style="padding: 6px; font-weight: bold; width: 140px;">Mã yêu cầu:</td><td style="padding: 6px;"><code>${escapeHtml(requestId)}</code></td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Chủ đề:</td><td style="padding: 6px;">${escapeHtml(topicLabel)}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Người gửi:</td><td style="padding: 6px;">${escapeHtml(cleanName)}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Email phản hồi:</td><td style="padding: 6px;"><a href="mailto:${escapeHtml(replyEmail)}">${escapeHtml(replyEmail)}</a></td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Mã tài khoản:</td><td style="padding: 6px;">${escapeHtml(safeUserId)}</td></tr>
            <tr><td style="padding: 6px; font-weight: bold;">Thời gian gửi:</td><td style="padding: 6px;">${escapeHtml(safeTime)}</td></tr>
            ${cleanDiagnostics ? `<tr><td style="padding: 6px; font-weight: bold;">Chẩn đoán:</td><td style="padding: 6px;">App v${escapeHtml(cleanDiagnostics.appVersion || '1.0.0')} · ${escapeHtml(cleanDiagnostics.platform || 'Android')}</td></tr>` : ''}
          </table>
          <div style="background-color: #f1f5f9; padding: 16px; border-radius: 8px; border-left: 4px solid #0f766e; margin-top: 16px;">
            <h4 style="margin: 0 0 8px 0; color: #334155;">Nội dung phản ánh:</h4>
            <p style="white-space: pre-wrap; margin: 0; line-height: 1.6; font-size: 14px;">${escapeHtml(trimmedMessage)}</p>
          </div>
          <p style="font-size: 12px; color: #64748b; margin-top: 24px;">Email này được gửi tự động từ máy chủ Smart Home Privacy Dashboard.</p>
        </div>
      `;

    const emailResult = await emailAdapter.sendEmail({
      to: supportToEmail,
      subject: emailSubject,
      text: textBody,
      html: htmlBody
    });

    supportDoc.status = 'SENT';
    if (emailResult?.messageId) {
      supportDoc.messageId = emailResult.messageId;
    }
    await supportDoc.save();

    return {
      ok: true,
      statusCode: 200,
      data: {
        requestId,
        messageId: emailResult?.messageId || null,
        message: `Đã gửi yêu cầu hỗ trợ thành công tới đội ngũ kỹ thuật (${supportToEmail}). Chúng tôi sẽ phản hồi qua email của bạn.`
      }
    };
  } catch (err) {
    supportDoc.status = 'FAILED_SEND';
    supportDoc.sendError = err?.message || 'SMTP_ERROR';
    await supportDoc.save();

    return {
      ok: false,
      statusCode: 500,
      code: 'SEND_FAILED',
      message: 'Không thể chuyển tiếp email hỗ trợ lúc này. Vui lòng thử lại sau hoặc gửi email trực tiếp.',
      data: {
        requestId,
        supportEmail: supportToEmail
      }
    };
  }
}
