import PrivacyPreviewModal from './PrivacyPreviewModal.jsx';
import PrivacyReportModal from './PrivacyReportModal.jsx';

export default function PrivacyExportSection({
  copy,
  isEn,
  lang,
  preview,
  busy,
  message,
  downloadSuccess,
  isOnlyViewer,
  selectedGroups,
  toggleGroup,
  days,
  setDays,
  previewLoading,
  showPreviewModal,
  setShowPreviewModal,
  previewData,
  report,
  setReport,
  csv,
  handlePreview,
  handleDownloadFile,
  showReport
}) {
  return (
    <section className="settings-section-group privacy-export-section">
      <h3 className="settings-group-heading">{copy.exportTitle}</h3>
      <p className="settings-group-desc">{copy.exportDesc}</p>

      {isOnlyViewer && (
        <div className="alert alert-warning" role="alert" style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
          ⚠️ <strong>{isEn ? 'Viewer Account Notice:' : 'Thông báo tài khoản Người xem:'}</strong>{' '}
          {isEn
            ? 'You only have viewer access to shared devices. Telemetry and sharing access logs can only be exported by the device Owner.'
            : 'Tài khoản của bạn chỉ có quyền Người xem đối với các thiết bị được chia sẻ. Theo chính sách quyền riêng tư, dữ liệu viễn trắc và lịch sử chia sẻ chỉ được xuất bởi Chủ sở hữu.'}
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>
          {isEn ? 'Step 1: Select data categories to export' : 'Bước 1: Chọn loại dữ liệu muốn xuất'}
        </strong>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.5rem' }}>
          {[
            ['telemetry', isEn ? 'Device Telemetry History' : 'Lịch sử telemetry cảm biến', isOnlyViewer],
            ['alerts', isEn ? 'Safety Events & Alerts' : 'Sự kiện và cảnh báo an toàn', false],
            ['security', isEn ? 'Sign-ins & Active Sessions' : 'Lịch sử đăng nhập & phiên làm việc', false],
            ['sharing', isEn ? 'Access & Sharing Log' : 'Lịch sử chia sẻ quyền xem', isOnlyViewer],
            ['profile', isEn ? 'Account Profile & Role' : 'Hồ sơ tài khoản & vai trò', false],
            ['devices', isEn ? 'Paired Hardware Metadata' : 'Danh sách thiết bị liên kết', false]
          ].map(([k, label, disabled]) => (
            <label
              key={k}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.875rem',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.5 : 1
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(selectedGroups[k])}
                disabled={disabled}
                onChange={() => toggleGroup(k)}
              />
              <span>{label} {disabled && <small>({isEn ? 'Owner only' : 'Chỉ chủ sở hữu'})</small>}</span>
            </label>
          ))}
        </div>
      </div>

      <div style={{ marginTop: '1.25rem' }}>
        <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>
          {isEn ? 'Step 2: Select time range' : 'Bước 2: Chọn khoảng thời gian'}
        </strong>
        <div className="btn-toggle-row" aria-label="Khoảng thời gian xuất">
          {[
            [7, isEn ? 'Last 7 days' : '7 ngày qua'],
            [30, isEn ? 'Last 30 days' : '30 ngày qua'],
            [90, isEn ? 'All (90 days)' : 'Toàn bộ (90 ngày)']
          ].map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`btn-choice ${days === val ? 'active' : ''}`}
              onClick={() => setDays(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={csv}
          disabled={busy || preview}
        >
          {copy.csv}
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={handlePreview}
          disabled={busy || preview || previewLoading}
        >
          {previewLoading ? (isEn ? 'Loading Preview…' : 'Đang xem trước…') : `👁️ ${copy.previewBtn}`}
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => handleDownloadFile('csv')}
          disabled={busy || preview}
        >
          📥 {copy.downloadCsvBtn}
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={() => handleDownloadFile('json')}
          disabled={busy || preview}
        >
          📄 {copy.downloadJsonBtn}
        </button>

        <button
          type="button"
          className="btn btn-outline"
          onClick={showReport}
          disabled={busy || preview}
        >
          📊 {copy.pdf}
        </button>
      </div>

      {preview && <p className="settings-disclaimer-note" style={{ marginTop: '0.75rem' }}>{copy.preview}</p>}
      {downloadSuccess && (
        <div className="alert alert-success" role="status" style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem' }}>
          ✓ {downloadSuccess}
        </div>
      )}
      {message && (
        <div className="alert alert-danger" role="alert" style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', fontSize: '0.875rem' }}>
          ⚠️ {message}
        </div>
      )}

      {showPreviewModal && (
        <PrivacyPreviewModal
          previewData={previewData}
          busy={busy}
          isEn={isEn}
          copy={copy}
          onClose={() => setShowPreviewModal(false)}
          onDownloadCsv={() => handleDownloadFile('csv')}
          onDownloadJson={() => handleDownloadFile('json')}
        />
      )}

      <PrivacyReportModal
        report={report}
        lang={lang}
        copy={copy}
        onClose={() => setReport(null)}
      />
    </section>
  );
}
