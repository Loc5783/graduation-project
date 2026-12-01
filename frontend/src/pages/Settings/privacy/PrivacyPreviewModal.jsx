export default function PrivacyPreviewModal({
  previewData,
  busy,
  isEn,
  copy,
  onClose,
  onDownloadCsv,
  onDownloadJson
}) {
  if (!previewData) return null;

  return (
    <div
      className="privacy-preview-box"
      style={{
        marginTop: '1.25rem',
        padding: '1.25rem',
        backgroundColor: 'var(--color-bg-subtle)',
        border: '1px solid var(--color-border)',
        borderRadius: '12px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
          📋 {isEn ? 'Export Data Preview (Sanitized Sample)' : 'Xem trước dữ liệu xuất an toàn (Mẫu đã khử định danh)'}
        </h4>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          onClick={onClose}
        >
          ✕ {copy.close}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.5rem', marginBottom: '1rem' }}>
        <div style={{ padding: '0.5rem', backgroundColor: 'var(--color-bg-surface)', borderRadius: '6px', border: '1px solid var(--color-border)' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>{isEn ? 'Total Records' : 'Tổng số bản ghi'}</span>
          <strong style={{ fontSize: '1.2rem', color: 'var(--color-primary)' }}>{previewData.totalRecords}</strong>
        </div>
        {previewData.counts && Object.entries(previewData.counts).map(([grp, cnt]) => (
          <div key={grp} style={{ padding: '0.5rem', backgroundColor: 'var(--color-bg-surface)', borderRadius: '6px', border: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>{grp}</span>
            <strong style={{ fontSize: '1rem' }}>{cnt}</strong>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: '1rem', padding: '0.5rem 0.75rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', borderRadius: '6px', fontSize: '0.8rem', color: 'var(--color-primary)' }}>
        🛡️ <strong>{isEn ? 'Redacted Sensitive Fields:' : 'Các trường bảo mật đã bị loại bỏ an toàn:'}</strong>{' '}
        {previewData.redactedFields?.join(', ') || 'passwordHash, pairingSecret, sessionToken, cookie, csrfToken'}
      </div>

      <div>
        <strong style={{ fontSize: '0.85rem', display: 'block', marginBottom: '0.4rem' }}>
          {isEn ? 'Sample data rows (First few entries):' : 'Các dòng dữ liệu mẫu xem trước (Đã làm sạch):'}
        </strong>
        <div style={{ maxHeight: '220px', overflowY: 'auto', backgroundColor: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: '6px', padding: '0.75rem', fontSize: '0.8rem', fontFamily: 'monospace' }}>
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {JSON.stringify(previewData.samples, null, 2)}
          </pre>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onDownloadCsv}
          disabled={busy}
        >
          📥 {copy.downloadCsvBtn}
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={onDownloadJson}
          disabled={busy}
        >
          📄 {copy.downloadJsonBtn}
        </button>
      </div>
    </div>
  );
}
