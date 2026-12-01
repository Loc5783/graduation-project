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
  const [techEmail, setTechEmail] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [durationHours, setDurationHours] = useState('24');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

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
    if (!techName.trim() || !issueDesc.trim()) {
      setFormError(isEn ? 'Please fill in technician name and issue description.' : 'Vui lòng điền tên kỹ thuật viên và lý do bảo trì.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await createMaintenanceRecord(deviceId, {
        technicianName: techName.trim(),
        technicianEmail: techEmail.trim() || undefined,
        issueDescription: issueDesc.trim(),
        durationHours: Number(durationHours) || 24
      });
      if (res.success) {
        setShowCreateModal(false);
        setTechName('');
        setTechEmail('');
        setIssueDesc('');
        setDurationHours('24');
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

  const handleResolve = async (recordId, isResolved) => {
    const notes = window.prompt(
      isEn
        ? `Enter notes for marking ${isResolved ? 'Resolved' : 'Unresolved'}:`
        : `Nhập ghi chú xác nhận ${isResolved ? 'Đã hết lỗi' : 'Chưa hết lỗi'}:`
    );
    if (notes === null) return;
    try {
      const res = await resolveMaintenanceRecord(deviceId, recordId, isResolved, notes);
      if (res.success) {
        loadRecords();
      } else {
        alert(res.message || (isEn ? 'Error confirming status' : 'Lỗi xác nhận'));
      }
    } catch (err) {
      alert(err.message);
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
              ? 'Track repair sessions, technician access permissions, and resolution verification.'
              : 'Theo dõi các đợt sửa chữa, cấp quyền thợ kỹ thuật và xác nhận kết quả.'}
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

      {records.length > 0 ? (
        <div className="maintenance-table-container">
          <table className="maintenance-table">
            <thead>
              <tr>
                <th>{isEn ? 'Technician' : 'Kỹ thuật viên'}</th>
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
                      {r.technicianEmail && <span className="tech-email">{r.technicianEmail}</span>}
                    </td>
                    <td>
                      <span className="issue-text">{r.issueDescription}</span>
                      {r.resolutionNotes && (
                        <span className="resolution-notes-tag">
                          📝 {isEn ? 'Notes:' : 'Ghi chú:'} {r.resolutionNotes}
                        </span>
                      )}
                    </td>
                    <td className="time-col">
                      <div>{new Date(r.scheduledStart).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')}</div>
                      <small className="time-sub">
                        {new Date(r.scheduledStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                        {new Date(r.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </small>
                    </td>
                    <td>
                      <span className={`status-pill status-${(r.status || '').toLowerCase()}`}>
                        {r.status === 'SCHEDULED'
                          ? (isEn ? 'Scheduled' : 'Đã lên lịch')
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
                                onClick={() => handleResolve(r._id || r.id, true)}
                              >
                                ✓ {isEn ? 'Fixed' : 'Đã hết lỗi'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-warning btn-xs"
                                onClick={() => handleResolve(r._id || r.id, false)}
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
                  <label htmlFor="tech-name-input">{isEn ? 'Technician Name:' : 'Tên kỹ thuật viên / Thợ:'}</label>
                  <input
                    id="tech-name-input"
                    type="text"
                    required
                    value={techName}
                    onChange={(e) => setTechName(e.target.value)}
                    placeholder={isEn ? 'e.g. Nguyen Van B' : 'Ví dụ: Nguyễn Văn B'}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="tech-email-input">{isEn ? 'Technician Email (optional for app access):' : 'Email kỹ thuật viên (tùy chọn để cấp quyền app):'}</label>
                  <input
                    id="tech-email-input"
                    type="email"
                    value={techEmail}
                    onChange={(e) => setTechEmail(e.target.value)}
                    placeholder="technician@example.com"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="tech-duration-select">{isEn ? 'Access Duration:' : 'Thời hạn cấp quyền truy cập:'}</label>
                  <select
                    id="tech-duration-select"
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                  >
                    <option value="4">4 {isEn ? 'hours' : 'tiếng'}</option>
                    <option value="12">12 {isEn ? 'hours' : 'tiếng'}</option>
                    <option value="24">24 {isEn ? 'hours (1 day)' : 'tiếng (1 ngày)'}</option>
                    <option value="48">48 {isEn ? 'hours (2 days)' : 'tiếng (2 ngày)'}</option>
                    <option value="72">72 {isEn ? 'hours (3 days)' : 'tiếng (3 ngày)'}</option>
                  </select>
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
                <p className="privacy-safety-note">
                  🛡️ {isEn
                    ? 'Technician will only receive minimum required access during maintenance. Hardware control, renaming, and sharing remain restricted.'
                    : 'Kỹ thuật viên chỉ được cấp quyền xem dữ liệu đo tối thiểu trong thời hạn đã chọn. Không được quyền điều khiển, đổi tên hoặc chia sẻ thiết bị.'}
                </p>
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
