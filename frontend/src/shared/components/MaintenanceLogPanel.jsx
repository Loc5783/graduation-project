import { useState, useEffect, useCallback } from 'react';
import {
  getMaintenanceRecords,
  createMaintenanceRecord,
  updateMaintenanceStatus,
  resolveMaintenanceRecord
} from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './MaintenanceLogPanel.css';

export default function MaintenanceLogPanel({ deviceId }) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [records, setRecords] = useState([]);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form states
  const [techName, setTechName] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [resolution, setResolution] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getMaintenanceRecords(deviceId);
      if (res.success && res.data) {
        setRecords(res.data.records || []);
        setIsOwner(Boolean(res.data.isOwner));
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    if (deviceId) {
      loadRecords();
    }
  }, [deviceId, loadRecords]);

  useEffect(() => {
    if (!showCreateModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setShowCreateModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal]);

  const handleCreateRecord = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (issueDesc.trim().length < 5) {
      setFormError(isEn ? 'Describe the issue in at least 5 characters.' : 'Vui lòng mô tả nội dung cần xử lý (ít nhất 5 ký tự).');
      return;
    }
    try {
      setSubmitting(true);
      if (!scheduledStart || !scheduledEnd || new Date(scheduledEnd) <= new Date(scheduledStart)) {
        setFormError(isEn ? 'Choose a valid planned period.' : 'Chọn thời gian bắt đầu và kết thúc dự kiến hợp lệ.');
        return;
      }
      const res = await createMaintenanceRecord(deviceId, {
        technicianName: techName.trim() || 'Chủ nhà',
        issueDescription: issueDesc.trim(),
        scheduledStart: new Date(scheduledStart).toISOString(),
        scheduledEnd: new Date(scheduledEnd).toISOString()
      });
      if (res.success) {
        setShowCreateModal(false);
        setTechName('');
        setIssueDesc('');
        setScheduledStart('');
        setScheduledEnd('');
        loadRecords();
      } else {
        setFormError(res.message || (isEn ? 'Error creating ticket' : 'Lỗi tạo phiếu'));
      }
    } catch (err) {
      setFormError(err.message || (isEn ? 'Network error' : 'Lỗi mạng'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (recordId, newStatus) => {
    try {
      const res = await updateMaintenanceStatus(deviceId, recordId, newStatus);
      if (res.success) {
        loadRecords();
      } else {
        alert(res.message || (isEn ? 'Error updating status' : 'Lỗi cập nhật'));
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (!resolution) return;
    if (!resolution.isResolved && !resolutionNotes.trim()) {
      setFormError(isEn ? 'Enter why the issue remains.' : 'Vui lòng ghi lý do chưa hết lỗi.');
      return;
    }
    setResolving(true);
    setFormError(null);
    try {
      const res = await resolveMaintenanceRecord(deviceId, resolution.recordId, resolution.isResolved, resolutionNotes.trim());
      if (res.success) {
        setResolution(null);
        setResolutionNotes('');
        setActionMessage(resolution.isResolved
          ? (isEn ? 'Repair confirmed.' : 'Đã xác nhận hết lỗi.')
          : (isEn ? 'Ticket returned to In Progress.' : 'Phiếu đã trở lại trạng thái Đang xử lý.'));
        await loadRecords();
      } else {
        setFormError(res.message || (isEn ? 'Could not confirm the result.' : 'Không xác nhận được kết quả.'));
      }
    } catch (err) {
      setFormError(err.message || (isEn ? 'Connection error.' : 'Lỗi kết nối.'));
    } finally {
      setResolving(false);
    }
  };

  if (loading) {
    return (
      <div className="maintenance-panel-loading" aria-live="polite">
        {isEn ? 'Loading maintenance log…' : 'Đang tải sổ bảo trì…'}
      </div>
    );
  }

  return (
    <div className="maintenance-panel" data-testid="maintenance-log-panel">
      <div className="maintenance-header">
        <div>
          <h4 className="maintenance-title">{isEn ? 'Device Maintenance Log' : 'Sổ Bảo Trì & Sửa Chữa'}</h4>
          <p className="maintenance-desc">
            {isEn
              ? 'Record issues, track work and confirm repair results.'
              : 'Chủ nhà ghi nhận sự cố, theo dõi việc xử lý và xác nhận kết quả sửa chữa.'}
          </p>
        </div>
        {isOwner && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowCreateModal(true)}
            aria-haspopup="dialog"
          >
            🔧 {isEn ? '+ New Ticket' : '+ Tạo phiếu bảo trì'}
          </button>
        )}
      </div>

      {error && <div className="maintenance-error" role="alert">⚠️ {error}</div>}
      {actionMessage && <div className="maintenance-action-message" role="status">{actionMessage}</div>}

      {records.length > 0 ? (
        <div className="maintenance-table-container">
          <table className="maintenance-table">
            <thead>
              <tr>
                <th>{isEn ? 'Performed by' : 'Người thực hiện'}</th>
                <th>{isEn ? 'Issue / Description' : 'Lý do / Nội dung'}</th>
                <th>{isEn ? 'Time Window' : 'Thời gian'}</th>
                <th>{isEn ? 'Status' : 'Trạng thái'}</th>
                <th>{isEn ? 'Actions' : 'Thao tác'}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const isUnderMaintenance = r.status === 'IN_PROGRESS';
                return (
                  <tr key={r._id || r.id} className={isUnderMaintenance ? 'row-in-progress' : ''}>
                    <td>
                      <strong>{r.technicianName}</strong>
                                          </td>
                    <td>
                      <span className="issue-text">{r.issueDescription}</span>
                      {r.ownerResolutionNotes && (
                        <span className="resolution-notes-tag">
                          📝 {isEn ? 'Notes:' : 'Ghi chú:'} {r.ownerResolutionNotes}
                        </span>
                      )}
                    </td>
                    <td className="time-col">
                      <div>{new Date(r.scheduledStart).toLocaleString(isEn ? 'en-US' : 'vi-VN')}</div>
                      {r.scheduledEnd && <div>→ {new Date(r.scheduledEnd).toLocaleString(isEn ? 'en-US' : 'vi-VN')}</div>}

                    </td>
                    <td>
                      <span className={`status-pill status-${(r.status || '').toLowerCase()}`}>
                        {r.status === 'SCHEDULED'
                          ? (isEn ? 'Pending' : 'Chờ xử lý')
                          : r.status === 'IN_PROGRESS'
                          ? (isEn ? 'In Progress' : 'Đang xử lý')
                          : r.status === 'COMPLETED'
                          ? (isEn ? 'Completed' : 'Hoàn tất')
                          : (isEn ? 'Cancelled' : 'Đã hủy')}
                      </span>
                      {(r.resolvedByOwner === true || r.ownerResolved === true) && (
                        <span className="resolved-tag-good">✓ {isEn ? 'Resolved' : 'Đã hết lỗi'}</span>
                      )}
                      {(r.resolvedByOwner === false || r.ownerResolved === false) && (
                        <span className="resolved-tag-bad">✕ {isEn ? 'Unresolved' : 'Chưa hết lỗi'}</span>
                      )}
                    </td>
                    <td className="actions-cell">
                      {isOwner && (
                        <div className="owner-actions-wrap">
                          {r.status === 'SCHEDULED' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => handleStatusChange(r._id || r.id, 'IN_PROGRESS')}
                            >
                              {isEn ? 'Start' : 'Bắt đầu'}
                            </button>
                          )}
                          {r.status === 'IN_PROGRESS' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => handleStatusChange(r._id || r.id, 'COMPLETED')}
                            >
                              {isEn ? 'Finish' : 'Kết thúc'}
                            </button>
                          )}
                          {r.status !== 'CANCELLED' && r.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              className="btn btn-danger-link btn-xs"
                              onClick={() => handleStatusChange(r._id || r.id, 'CANCELLED')}
                            >
                              {isEn ? 'Cancel' : 'Hủy'}
                            </button>
                          )}
                          {r.status === 'COMPLETED' && (r.resolvedByOwner == null && r.ownerResolved == null) && (
                            <div className="resolve-btns-group">
                              <button
                                type="button"
                                className="btn btn-success btn-xs"
                                onClick={() => { setResolution({ recordId: r._id || r.id, isResolved: true }); setResolutionNotes(''); setFormError(null); }}
                              >
                                ✓ {isEn ? 'Fixed' : 'Đã hết lỗi'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-warning btn-xs"
                                onClick={() => { setResolution({ recordId: r._id || r.id, isResolved: false }); setResolutionNotes(''); setFormError(null); }}
                              >
                                ✕ {isEn ? 'Not fixed' : 'Chưa hết lỗi'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="maintenance-empty">
          {isEn
            ? 'No maintenance or repair records for this device.'
            : 'Chưa có nhật ký bảo trì hoặc sửa chữa nào cho thiết bị này.'}
        </div>
      )}

      {resolution && (
        <div className="maintenance-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="maintenance-resolution-title">
          <div className="maintenance-modal">
            <div className="modal-header">
              <h4 id="maintenance-resolution-title">{resolution.isResolved ? (isEn ? 'Confirm issue resolved' : 'Xác nhận đã hết lỗi') : (isEn ? 'Issue still present' : 'Xác nhận chưa hết lỗi')}</h4>
              <button type="button" className="close-btn" onClick={() => setResolution(null)} aria-label={isEn ? 'Close' : 'Đóng'}>✕</button>
            </div>
            <form onSubmit={handleResolve}>
              <div className="modal-body">
                {formError && <div className="form-error-banner" role="alert">{formError}</div>}
                <div className="form-field">
                  <label htmlFor="resolution-notes">{isEn ? 'Result notes' : 'Ghi chú kết quả'}{!resolution.isResolved && ' *'}</label>
                  <textarea id="resolution-notes" rows={3} required={!resolution.isResolved} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResolution(null)}>{isEn ? 'Cancel' : 'Hủy'}</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={resolving}>{resolving ? (isEn ? 'Saving…' : 'Đang lưu…') : (isEn ? 'Confirm' : 'Xác nhận')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal tạo phiếu bảo trì */}
      {showCreateModal && (
        <div
          className="maintenance-modal-backdrop"
          onClick={() => setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="maintenance-modal-title"
        >
          <div className="maintenance-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4 id="maintenance-modal-title">{isEn ? 'Create Maintenance Ticket' : 'Tạo Phiếu Bảo Trì Mới'}</h4>
              <button
                type="button"
                className="close-btn"
                onClick={() => setShowCreateModal(false)}
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateRecord}>
              <div className="modal-body">
                {formError && <div className="form-error-banner" role="alert">{formError}</div>}
                <div className="form-field">
                  <label htmlFor="tech-name-input">{isEn ? 'Performed by (optional):' : 'Người thực hiện (tùy chọn):'}</label>
                  <input
                    id="tech-name-input"
                    type="text"
                    maxLength={100}
                    value={techName}
                    onChange={(e) => setTechName(e.target.value)}
                    placeholder={isEn ? 'Leave blank for homeowner' : 'Để trống nếu chủ nhà tự làm'}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="tech-desc-input">{isEn ? 'Issue / Repair Reason:' : 'Lý do / Nội dung cần sửa chữa:'}</label>
                  <textarea
                    id="tech-desc-input"
                    rows={3}
                    required
                    value={issueDesc}
                    onChange={(e) => setIssueDesc(e.target.value)}
                    placeholder={isEn ? 'Describe problem or replacement work…' : 'Mô tả hiện tượng lỗi, kiểm tra cảm biến hoặc thay linh kiện…'}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="maintenance-start">{isEn ? 'Planned start' : 'Bắt đầu dự kiến'}</label>
                  <input id="maintenance-start" type="datetime-local" required value={scheduledStart} onChange={(e) => setScheduledStart(e.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="maintenance-end">{isEn ? 'Estimated finish' : 'Kết thúc dự kiến'}</label>
                  <input id="maintenance-end" type="datetime-local" required value={scheduledEnd} min={scheduledStart} onChange={(e) => setScheduledEnd(e.target.value)} />
                </div>
                <p className="privacy-safety-note">{isEn ? 'While the ticket is In Progress, sensor readings continue but new server alerts for this device are paused until you finish or cancel.' : 'Khi phiếu ở trạng thái Đang xử lý, số đo vẫn cập nhật nhưng cảnh báo mới từ máy chủ cho thiết bị này tạm dừng đến khi Kết thúc hoặc Hủy.'}</p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={submitting}
                >
                  {submitting ? (isEn ? 'Creating…' : 'Đang tạo…') : (isEn ? 'Create Ticket' : 'Tạo phiếu')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
