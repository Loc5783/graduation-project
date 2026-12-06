import { formatMeasurement } from '../formatMeasurement.js';
import { useState, useEffect } from 'react';
import { getAlertGuidance, getEmergencyContacts, addEmergencyContact } from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import './AlertGuidanceModal.css';

function formatLiveDataEvidence(raw, isEn) {
  if (!raw || typeof raw !== 'object') return [];
  const labels = {
    gasRaw: isEn ? 'Gas sensor reading' : 'Giá trị cảm biến Gas (MQ-2)',
    temperature: isEn ? 'Temperature' : 'Nhiệt độ (DHT11)',
    humidity: isEn ? 'Humidity' : 'Độ ẩm (DHT11)',
    doorOpen: isEn ? 'Door sensor' : 'Cảm biến cửa từ',
    windowOpen: isEn ? 'Window sensor' : 'Cảm biến cửa sổ',
    tamperDetected: isEn ? 'Tamper switch' : 'Công tắc chống cạy',
    currentAmps: isEn ? 'Current' : 'Dòng điện',
    voltage: isEn ? 'Voltage' : 'Điện áp',
    powerWatts: isEn ? 'Power' : 'Công suất',
    wifiRssi: isEn ? 'Wi-Fi RSSI' : 'Tín hiệu Wi-Fi',
    brokerConnected: isEn ? 'Gateway bridge' : 'Kết nối Gateway'
  };

  const rows = [];
  for (const [key, val] of Object.entries(raw)) {
    if (val === null || val === undefined) continue;
    const label = labels[key] || key;
    const display = typeof val === 'number' ? formatMeasurement(val, isEn) : String(val);
    let formattedVal = display;
    if (key === 'gasRaw') formattedVal = `${display} ADC thô`;
    else if (key === 'temperature') formattedVal = `${display} °C`;
    else if (key === 'humidity') formattedVal = `${display} %`;
    else if (key === 'doorOpen' || key === 'windowOpen') formattedVal = val ? (isEn ? 'Open' : 'Đang mở') : (isEn ? 'Closed' : 'Đang đóng');
    else if (key === 'tamperDetected') formattedVal = val ? (isEn ? 'Tamper detected' : 'Phát hiện cạy phá') : (isEn ? 'Normal' : 'Bình thường');
    else if (key === 'currentAmps') formattedVal = `${display} A`;
    else if (key === 'voltage') formattedVal = `${display} V`;
    else if (key === 'powerWatts') formattedVal = `${display} W`;
    else if (key === 'wifiRssi') formattedVal = `${display} dBm`;
    else if (key === 'brokerConnected') formattedVal = val ? (isEn ? 'Connected' : 'Đã kết nối') : (isEn ? 'Disconnected' : 'Mất kết nối');
    rows.push({ key, label, value: formattedVal });
  }
  return rows;
}

export default function AlertGuidanceModal({ alertType, deviceId, onClose }) {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [guidance, setGuidance] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEvidence, setShowEvidence] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactRole, setNewContactRole] = useState('FAMILY');
  const [contactError, setContactError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchData() {
      try {
        setLoading(true);
        const [guideRes, contactRes] = await Promise.all([
          getAlertGuidance(alertType, deviceId),
          getEmergencyContacts()
        ]);
        if (isMounted) {
          if (guideRes.success && guideRes.data) {
            setGuidance(guideRes.data);
          }
          if (contactRes.success && Array.isArray(contactRes.data?.contacts)) {
            setContacts(contactRes.data.contacts);
          }
        }
      } catch (err) {
        console.warn('Lỗi tải hướng dẫn xử lý cảnh báo:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchData();
    return () => { isMounted = false; };
  }, [alertType, deviceId]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSaveContact = async (e) => {
    e.preventDefault();
    setContactError(null);
    if (!newContactName.trim() || !newContactPhone.trim()) {
      setContactError(isEn ? 'Please enter name and phone number.' : 'Vui lòng nhập tên và số điện thoại.');
      return;
    }
    try {
      const res = await addEmergencyContact({
        name: newContactName.trim(),
        phone: newContactPhone.trim(),
        role: newContactRole
      });
      if (res.success && res.data?.contacts) {
        setContacts(res.data.contacts);
        setShowAddContact(false);
        setNewContactName('');
        setNewContactPhone('');
      } else {
        setContactError(res.message || (isEn ? 'Error saving contact' : 'Lỗi lưu liên hệ'));
      }
    } catch (err) {
      setContactError(err.message || (isEn ? 'Network error' : 'Lỗi mạng'));
    }
  };

  const evidenceRows = guidance ? formatLiveDataEvidence(guidance.liveDataEvidence, isEn) : [];

  return (
    <div
      className="guidance-modal-backdrop"
      onClick={onClose}
      data-testid="alert-guidance-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guidance-modal-title"
    >
      <div className="guidance-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="guidance-modal-header">
          <div className="header-badge-title">
            <span className="guidance-icon" aria-hidden="true">💡</span>
            <div>
              <h3 id="guidance-modal-title" className="guidance-title">
                {isEn ? 'What should I do?' : 'Tôi cần làm gì?'}
              </h3>
              <p className="guidance-subtitle">
                {isEn ? guidance?.enTitle || 'Actionable Safety Steps' : guidance?.title || 'Chỉ dẫn an toàn từng bước'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="close-btn"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Đóng'}
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="guidance-loading" aria-live="polite">
            {isEn ? 'Loading safety guidance…' : 'Đang tải hướng dẫn an toàn…'}
          </div>
        ) : guidance ? (
          <div className="guidance-modal-body">
            {/* Tình huống và độ tươi */}
            <div className="situation-card">
              <div className="freshness-row">
                <span className="freshness-tag">⏱️ {guidance.freshness}</span>
                {guidance.evidenceTimestamp && (
                  <span className="timestamp-tag">
                    {new Date(guidance.evidenceTimestamp).toLocaleTimeString(isEn ? 'en-US' : 'vi-VN')}
                  </span>
                )}
              </div>
              <p className="situation-text">{guidance.situation}</p>
            </div>

            {/* Các bước ưu tiên */}
            <div className="steps-section">
              <h5 className="section-title">🚨 {isEn ? 'Priority Action Steps:' : 'Các bước ưu tiên cần làm ngay:'}</h5>
              <ol className="priority-steps-list">
                {guidance.prioritySteps?.map((s) => (
                  <li key={s.step} className="priority-step-item">
                    <span className="step-num">{s.step}</span>
                    <span className="step-text">{s.text}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Khi nào cần hỗ trợ chuyên môn */}
            {guidance.whenToSeekHelp && (
              <div className="seek-help-box">
                <strong>👨‍🔧 {isEn ? 'When to call for professional help?' : 'Khi nào cần hỗ trợ chuyên môn / khẩn cấp?'}</strong>
                <p>{guidance.whenToSeekHelp}</p>
              </div>
            )}

            {/* Nút xem dữ liệu gốc */}
            <div className="evidence-toggle-row">
              <button
                type="button"
                className="btn-toggle-evidence"
                onClick={() => setShowEvidence(!showEvidence)}
                aria-expanded={showEvidence}
              >
                {showEvidence
                  ? (isEn ? '▲ Hide raw readings' : '▲ Ẩn số đo cảm biến')
                  : (isEn ? '▼ View raw sensor telemetry' : '▼ Xem số liệu cảm biến gốc')}
              </button>
            </div>

            {showEvidence && (
              <div className="raw-evidence-box">
                {evidenceRows.length > 0 ? (
                  <div className="evidence-keyvals-list">
                    {evidenceRows.map((item) => (
                      <div key={item.key} className="evidence-kv-item">
                        <span className="evidence-kv-label">{item.label}:</span>
                        <span className="evidence-kv-value">{item.value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-evidence-text">
                    {isEn ? 'No live sensor readings available.' : 'Chưa có số đo cảm biến tức thời.'}
                  </p>
                )}
                {guidance.disclaimer && (
                  <small className="disclaimer-note">{guidance.disclaimer}</small>
                )}
              </div>
            )}

            {/* Danh bạ khẩn cấp */}
            <div className="contacts-section">
              <div className="contacts-header">
                <h5 className="section-title">📞 {isEn ? 'Emergency Contacts' : 'Liên hệ người thân / Thợ'}</h5>
                <button
                  type="button"
                  className="btn-add-contact-link"
                  onClick={() => setShowAddContact(!showAddContact)}
                >
                  {showAddContact ? (isEn ? 'Cancel' : 'Hủy') : (isEn ? '+ Add contact' : '+ Thêm số')}
                </button>
              </div>

              {showAddContact && (
                <form className="add-contact-form" onSubmit={handleSaveContact}>
                  {contactError && <div className="contact-form-error" role="alert">{contactError}</div>}
                  <div className="form-group-inline">
                    <input
                      type="text"
                      placeholder={isEn ? 'Full name' : 'Tên người liên hệ'}
                      value={newContactName}
                      onChange={(e) => setNewContactName(e.target.value)}
                      required
                    />
                    <input
                      type="tel"
                      placeholder={isEn ? 'Phone number' : 'Số điện thoại'}
                      value={newContactPhone}
                      onChange={(e) => setNewContactPhone(e.target.value)}
                      required
                    />
                    <select
                      value={newContactRole}
                      onChange={(e) => setNewContactRole(e.target.value)}
                    >
                      <option value="FAMILY">{isEn ? 'Family' : 'Người thân'}</option>
                      <option value="TECHNICIAN">{isEn ? 'Technician' : 'Thợ kỹ thuật'}</option>
                      <option value="SECURITY">{isEn ? 'Security' : 'Bảo vệ / BQL'}</option>
                      <option value="FIRE_DEPARTMENT">{isEn ? 'Fire 114' : 'Cứu hỏa 114'}</option>
                    </select>
                    <button type="submit" className="btn btn-primary btn-sm">
                      {isEn ? 'Save' : 'Lưu'}
                    </button>
                  </div>
                </form>
              )}

              {contacts.length > 0 ? (
                <ul className="contacts-list">
                  {contacts.map((c, idx) => (
                    <li key={c._id || idx} className="contact-item">
                      <div className="contact-info">
                        <strong>{c.name}</strong>
                        <span className="contact-role">
                          {c.role === 'TECHNICIAN' ? (isEn ? 'Technician' : 'Thợ kỹ thuật') : c.role === 'SECURITY' ? (isEn ? 'Security' : 'Bảo vệ') : (isEn ? 'Family' : 'Người thân')}
                        </span>
                        <span className="contact-phone-num">{c.phone}</span>
                      </div>
                      {/* CHỈ hiện nút gọi khi có số hợp lệ */}
                      {c.phone && /^[0-9+() -]{8,20}$/.test(c.phone) && (
                        <a
                          href={`tel:${c.phone.replace(/[^0-9+]/g, '')}`}
                          className="btn-call-phone"
                          aria-label={`${isEn ? 'Call' : 'Gọi cho'} ${c.name}`}
                        >
                          📞 {isEn ? 'Call' : 'Gọi ngay'}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="no-contacts-text">
                  {isEn
                    ? 'No saved emergency contacts. Add one above to call quickly.'
                    : 'Chưa lưu liên hệ khẩn cấp nào. Thêm người cần liên hệ ở trên để bấm gọi nhanh khi có sự cố.'}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="guidance-error">{isEn ? 'Guidance not found.' : 'Không tìm thấy hướng dẫn phù hợp.'}</div>
        )}

        <div className="guidance-modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            {isEn ? 'Close' : 'Đóng'}
          </button>
        </div>
      </div>
    </div>
  );
}
