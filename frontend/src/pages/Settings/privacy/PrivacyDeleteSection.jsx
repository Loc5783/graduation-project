export default function PrivacyDeleteSection({
  copy,
  busy,
  preview,
  confirming,
  setConfirming,
  remove,
  message
}) {
  return (
    <section className="settings-section-group" style={{ border: '1px solid var(--color-danger)', borderRadius: '12px', padding: '1.25rem' }}>
      <h3 style={{ color: 'var(--color-danger)' }}>{copy.deleteTitle}</h3>
      <p style={{ color: 'var(--color-text-muted)' }}>{copy.deleteDesc}</p>
      {!confirming ? (
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setConfirming(true)}
          disabled={busy || preview}
        >
          {copy.delete}
        </button>
      ) : (
        <div role="alert" style={{ marginTop: '0.75rem', padding: '1rem', backgroundColor: 'var(--color-bg-subtle)', borderRadius: '8px' }}>
          <p style={{ fontWeight: 600, margin: '0 0 0.75rem 0' }}>{copy.confirm}</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-danger"
              onClick={remove}
              disabled={busy}
            >
              {copy.delete}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              {copy.cancel}
            </button>
          </div>
        </div>
      )}
      {message && <p role="status" style={{ marginTop: '0.5rem', color: 'var(--color-danger)' }}>{message}</p>}
    </section>
  );
}
