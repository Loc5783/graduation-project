export default function PrivacyRetentionNote({ isEn, copy }) {
  return (
    <div className="retention-policy-block" style={{ marginTop: '1rem' }}>
      <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', fontWeight: 600 }}>
        {isEn ? 'System Data Retention Policies' : 'Chính sách lưu trữ dữ liệu hệ thống'}
      </h4>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
          <strong>{isEn ? 'Telemetry Readings' : 'Dữ liệu viễn trắc cảm biến'}</strong>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {isEn ? 'Stored per user choice (7, 30, or 90 days).' : 'Lưu theo lựa chọn của chủ nhà (7, 30 hoặc 90 ngày).'}
          </p>
        </div>
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
          <strong>{isEn ? 'Safety Incidents & Alerts' : 'Cảnh báo & Sự cố an toàn'}</strong>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {isEn ? 'Retained for 90 days for safety accountability.' : 'Lưu trữ tối thiểu 90 ngày để phục vụ đối soát an toàn.'}
          </p>
        </div>
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
          <strong>{isEn ? 'Security Audit Logs' : 'Nhật ký bảo mật & Đăng nhập'}</strong>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {isEn ? 'Retained for 90 days with masked IP addresses.' : 'Lưu 90 ngày với địa chỉ IP đã ẩn bớt octet.'}
          </p>
        </div>
        <div style={{ padding: '0.75rem', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
          <strong>{isEn ? 'Active Sessions' : 'Phiên đăng nhập'}</strong>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
            {isEn ? 'Expires automatically after 24 hours of inactivity.' : 'Tự động hết hạn sau 24 giờ không hoạt động.'}
          </p>
        </div>
      </div>
      <p className="settings-disclaimer-note" role="note">ℹ️ {copy.retentionNote}</p>
    </div>
  );
}
