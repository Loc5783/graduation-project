import { useState } from 'react';
import { submitSupportRequest } from '../../../services/supportService.js';

export default function SupportContactForm({ currentUser, isEn }) {
  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [topic, setTopic] = useState('bug');
  const [priority, setPriority] = useState('medium');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);

  const isEmailUnverified = Boolean(currentUser?.emailVerificationRequired && !currentUser?.emailVerifiedAt);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!message.trim() || message.trim().length < 20) {
      setSubmitResult({
        success: false,
        message: isEn ? 'Message must be at least 20 characters long.' : 'Nội dung yêu cầu phải có ít nhất 20 ký tự.'
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitResult(null);

    try {
      const res = await submitSupportRequest({
        fullName: fullName.trim() || currentUser?.name,
        topic,
        priority,
        title: title.trim(),
        message: message.trim(),
        diagnostics: {
          appVersion: '1.0.0-web',
          platform: navigator.userAgent
        },
        includeDiagnostics: true
      });

      if (res.success) {
        setSubmitResult({
          success: true,
          message: isEn
            ? `Support request ${res.data?.requestId || ''} sent successfully to locaz5783@gmail.com!`
            : `Đã gửi yêu cầu hỗ trợ mã [${res.data?.requestId || ''}] thành công tới ban quản trị locaz5783@gmail.com!`
        });
        setMessage('');
        setTitle('');
      } else if (res.status === 503 && res.code === 'EMAIL_NOT_CONFIGURED') {
        const mailtoSubject = encodeURIComponent(res.data?.subject || `[SmartHome Support] ${title}`);
        const mailtoBody = encodeURIComponent(res.data?.body || message);
        const mailtoUrl = `mailto:locaz5783@gmail.com?subject=${mailtoSubject}&body=${mailtoBody}`;
        setSubmitResult({
          success: false,
          isConfigFallback: true,
          mailtoUrl,
          message: isEn
            ? 'Automatic email dispatch is currently in maintenance. You can click below to send directly via your email client to locaz5783@gmail.com.'
            : 'Hệ thống gửi thư tự động đang bảo trì. Bạn có thể bấm vào nút bên dưới để mở ứng dụng email và gửi trực tiếp tới locaz5783@gmail.com.'
        });
      } else {
        setSubmitResult({
          success: false,
          message: res.message || (isEn ? 'Failed to submit request.' : 'Gửi yêu cầu thất bại. Vui lòng thử lại.')
        });
      }
    } catch (err) {
      setSubmitResult({
        success: false,
        message: err?.message || (isEn ? 'Network error occurred.' : 'Lỗi kết nối khi gửi yêu cầu hỗ trợ.')
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="settings-section-group help-section help-contact-section">
      <h3 className="settings-group-heading">
        {isEn ? 'Contact Technical Support' : 'Gửi yêu cầu hỗ trợ kỹ thuật'}
      </h3>
      <p className="settings-group-desc">
        {isEn
          ? 'Encountered an issue or need assistance? Fill out this form to send a ticket directly to locaz5783@gmail.com.'
          : 'Gặp sự cố phần cứng, phần mềm hoặc cần hỗ trợ cấu hình? Điền biểu mẫu để gửi yêu cầu trực tiếp tới locaz5783@gmail.com.'}
      </p>

      {isEmailUnverified && (
        <div className="alert alert-warning help-alert" role="alert">
          ⚠️ {isEn
            ? 'Your email address is unverified. Please verify your email before submitting technical support requests.'
            : 'Tài khoản chưa xác minh địa chỉ email. Vui lòng hoàn tất xác minh email trước khi gửi yêu cầu hỗ trợ kỹ thuật.'}
        </div>
      )}

      {submitResult && (
        <div
          className={`alert ${submitResult.success ? 'alert-success' : 'alert-danger'} help-alert`}
          role="alert"
        >
          <div>{submitResult.message}</div>
          {submitResult.isConfigFallback && submitResult.mailtoUrl && (
            <a
              href={submitResult.mailtoUrl}
              className="btn btn-outline btn-sm"
              style={{ marginTop: '0.75rem', display: 'inline-block' }}
            >
              ✉️ {isEn ? 'Open Email App to Send' : 'Mở ứng dụng Email để gửi ngay'}
            </a>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="support-form">
        <div className="form-row-2col">
          <div className="form-group">
            <label htmlFor="support-fullname">{isEn ? 'Your Name' : 'Họ và tên'}</label>
            <input
              id="support-fullname"
              type="text"
              className="form-control"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isEn ? 'E.g. John Doe' : 'Ví dụ: Nguyễn Văn A'}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="support-email-readonly">{isEn ? 'Reply Email' : 'Email phản hồi'}</label>
            <div
              id="support-email-readonly"
              className="support-email-readonly"
              style={{
                padding: '0.625rem 0.75rem',
                backgroundColor: 'var(--color-bg-subtle)',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                fontSize: '0.875rem',
                color: 'var(--color-text)'
              }}
            >
              {isEn ? 'Responses will be sent to: ' : 'Phản hồi sẽ được gửi tới: '}
              <strong>{currentUser?.email || '—'}</strong>
            </div>
          </div>
        </div>

        <div className="form-row-2col">
          <div className="form-group">
            <label htmlFor="support-topic">{isEn ? 'Topic' : 'Chủ đề hỗ trợ'}</label>
            <select
              id="support-topic"
              className="form-control settings-select"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              <option value="account">{isEn ? 'Account & Security' : 'Tài khoản & Bảo mật'}</option>
              <option value="device">{isEn ? 'Device hardware & Pairing' : 'Thiết bị & Ghép nối'}</option>
              <option value="alerts">{isEn ? 'Alerts & Safety' : 'Cảnh báo & An toàn'}</option>
              <option value="privacy">{isEn ? 'Privacy & Data Export' : 'Quyền riêng tư & Dữ liệu'}</option>
              <option value="sharing">{isEn ? 'Family Sharing' : 'Chia sẻ quyền'}</option>
              <option value="bug">{isEn ? 'Software Bug' : 'Lỗi ứng dụng'}</option>
              <option value="other">{isEn ? 'Other' : 'Khác'}</option>
            </select>
          </div>

          <div className="form-group">
            <label>{isEn ? 'Priority Level' : 'Mức độ ưu tiên'}</label>
            <div className="priority-btn-group" role="radiogroup" aria-label="Mức độ ưu tiên">
              {[
                ['low', isEn ? 'Low' : 'Thấp', 'priority-low'],
                ['medium', isEn ? 'Medium' : 'Vừa', 'priority-medium'],
                ['urgent', isEn ? 'Urgent' : 'Khẩn cấp', 'priority-urgent']
              ].map(([pVal, pLabel, pClass]) => (
                <button
                  key={pVal}
                  type="button"
                  role="radio"
                  aria-checked={priority === pVal}
                  className={`btn-choice btn-priority ${pClass} ${priority === pVal ? 'active' : ''}`}
                  onClick={() => setPriority(pVal)}
                >
                  {pLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="support-title">{isEn ? 'Subject / Title' : 'Tiêu đề yêu cầu'}</label>
          <input
            id="support-title"
            type="text"
            className="form-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isEn ? 'Brief summary of the issue' : 'Tóm tắt ngắn gọn vấn đề gặp phải'}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="support-message">
            {isEn ? 'Detailed Description (minimum 20 characters)' : 'Mô tả chi tiết vấn đề (tối thiểu 20 ký tự)'}
          </label>
          <textarea
            id="support-message"
            className="form-control support-textarea"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              isEn
                ? 'Please describe what happened, steps to reproduce, or questions you have…'
                : 'Vui lòng mô tả chi tiết hiện tượng gặp phải, thiết bị liên quan hoặc thời điểm xảy ra sự cố…'
            }
            required
          />
          <div className="textarea-char-count">
            {message.trim().length} / 3000 {isEn ? 'characters' : 'ký tự'}
            {message.trim().length > 0 && message.trim().length < 20 && (
              <span className="char-count-warning">
                {' '}({isEn ? `Need ${20 - message.trim().length} more` : `Cần thêm ${20 - message.trim().length} ký tự`})
              </span>
            )}
          </div>
        </div>

        <div className="support-form-actions">
          <button
            type="submit"
            className="btn btn-primary btn-submit-support"
            disabled={isSubmitting || message.trim().length < 20 || isEmailUnverified}
          >
            {isSubmitting
              ? (isEn ? 'Sending Request…' : 'Đang gửi yêu cầu…')
              : (isEn ? 'Send Support Request' : 'Gửi yêu cầu hỗ trợ')}
          </button>
        </div>
      </form>
    </section>
  );
}
