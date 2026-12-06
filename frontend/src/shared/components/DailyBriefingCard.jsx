import { formatMeasurement } from '../formatMeasurement.js';
import { useState, useEffect } from 'react';
import { getDailyBriefing } from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { HomeIcon, AlertTriangleIcon, InfoIcon, CheckIcon, CloseIcon, ChevronUpIcon, ChevronDownIcon } from './StatusIcons.jsx';
import './DailyBriefingCard.css';

const STORAGE_KEY = 'shp_daily_briefing_collapsed';

function formatEvidenceItems(raw, isEn) {
  if (!raw || typeof raw !== 'object') return [];
  const labels = {
    gasRaw: isEn ? 'Gas sensor' : 'Cảm biến Gas (MQ-2)',
    temperature: isEn ? 'Temperature' : 'Nhiệt độ (DHT11)',
    humidity: isEn ? 'Humidity' : 'Độ ẩm (DHT11)',
    doorOpen: isEn ? 'Door status' : 'Trạng thái cửa',
    windowOpen: isEn ? 'Window status' : 'Trạng thái cửa sổ',
    tamperDetected: isEn ? 'Tamper attempt' : 'Hành vi cạy mở',
    currentAmps: isEn ? 'Current' : 'Dòng điện',
    voltage: isEn ? 'Voltage' : 'Điện áp',
    powerWatts: isEn ? 'Power' : 'Công suất',
    wifiRssi: isEn ? 'Wi-Fi signal' : 'Tín hiệu Wi-Fi',
    brokerConnected: isEn ? 'Gateway connection' : 'Kết nối Gateway',
    distanceCm: isEn ? 'Distance' : 'Khoảng cách'
  };

  const rows = [];
  for (const [key, val] of Object.entries(raw)) {
    if (val === null || val === undefined) continue;
    const label = labels[key] || key;
    const display = typeof val === 'number' ? formatMeasurement(val, isEn) : String(val);
    let formattedVal = display;
    if (key === 'gasRaw') formattedVal = `${display} ADC thô (0–4095)`;
    else if (key === 'temperature') formattedVal = `${display} °C`;
    else if (key === 'humidity') formattedVal = `${display} %`;
    else if (key === 'doorOpen' || key === 'windowOpen') formattedVal = val ? (isEn ? 'Open' : 'Đang mở') : (isEn ? 'Closed' : 'Đang đóng');
    else if (key === 'tamperDetected') formattedVal = val ? (isEn ? 'Detected' : 'Phát hiện cạy') : (isEn ? 'Normal' : 'Bình thường');
    else if (key === 'currentAmps') formattedVal = `${display} A`;
    else if (key === 'voltage') formattedVal = `${display} V`;
    else if (key === 'powerWatts') formattedVal = `${display} W`;
    else if (key === 'wifiRssi') formattedVal = `${display} dBm`;
    else if (key === 'distanceCm') formattedVal = `${display} cm`;
    else if (key === 'brokerConnected') formattedVal = val ? (isEn ? 'Connected' : 'Đã kết nối') : (isEn ? 'Disconnected' : 'Mất kết nối');
    rows.push({ key, label, value: formattedVal });
  }
  return rows;
}

export default function DailyBriefingCard() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedHighlight, setSelectedHighlight] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    let isMounted = true;
    async function fetchBriefing() {
      try {
        setLoading(true);
        setError(null);
        const res = await getDailyBriefing();
        if (isMounted) {
          if (res.success && res.data) {
            setBriefing(res.data);
          } else {
            setError(res.message || (isEn ? 'Unable to load briefing' : 'Không thể tải bản tin'));
          }
        }
      } catch (err) {
        if (isMounted) setError(err.message || (isEn ? 'Server connection error' : 'Lỗi kết nối máy chủ'));
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchBriefing();
    return () => { isMounted = false; };
  }, [isEn, loadAttempt]);

  useEffect(() => {
    if (!selectedHighlight) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedHighlight(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedHighlight]);

  if (loading) {
    return (
      <div className="daily-briefing-card briefing-loading" aria-live="polite">
        <div className="briefing-spinner" aria-hidden="true" />
        <span>{isEn ? "Loading today's briefing…" : 'Đang tổng hợp tình hình hôm nay ở nhà…'}</span>
      </div>
    );
  }

  if (error || !briefing) {
    return (
      <div className="daily-briefing-card">
        <p role="status">{isEn ? "Today's briefing is unavailable." : 'Chưa tải được bản tin hôm nay.'}</p>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setLoadAttempt(value => value + 1)}>
          {isEn ? 'Reload briefing' : 'Tải lại bản tin'}
        </button>
      </div>
    );
  }

  const { hasDevices, summary, enSummary, highlights = [], deviceStats, historyNote, enHistoryNote } = briefing;

  if (isCollapsed) {
    return (
      <div className="daily-briefing-collapsed" data-testid="daily-briefing-collapsed">
        <button
          type="button"
          className="btn-briefing-expand"
          onClick={toggleCollapsed}
          aria-expanded="false"
          aria-label={isEn ? 'Expand Daily Briefing' : 'Mở rộng bản tin Hôm nay ở nhà'}
        >
          <HomeIcon className="briefing-expand-icon" />
          <span className="briefing-expand-text">
            <strong>{isEn ? 'Today at Home:' : 'Hôm nay ở nhà:'}</strong> {isEn ? enSummary : summary}
          </span>
          <ChevronDownIcon className="briefing-toggle-arrow" />
        </button>
      </div>
    );
  }

  return (
    <div className="daily-briefing-card" data-testid="daily-briefing-card">
      <div className="briefing-header">
        <div className="briefing-title-area">
          <HomeIcon className="briefing-badge-icon" />
          <div>
            <h3 className="briefing-title">{isEn ? 'Today at Home' : 'Hôm nay ở nhà'}</h3>
            <p className="briefing-history-note">{isEn ? enHistoryNote : historyNote}</p>
          </div>
        </div>
        <button
          type="button"
          className="briefing-collapse-btn"
          onClick={toggleCollapsed}
          title={isEn ? 'Collapse briefing' : 'Thu gọn bản tin'}
          aria-label={isEn ? 'Collapse briefing' : 'Thu gọn bản tin'}
          aria-expanded="true"
        >
          <ChevronUpIcon />
        </button>
      </div>

      <div className="briefing-body">
        <p className="briefing-summary-text">
          {isEn ? enSummary : summary}
        </p>

        {deviceStats && (
          <div className="briefing-stats-row" role="region" aria-label={isEn ? 'Device connection overview' : 'Tổng quan kết nối thiết bị'}>
            <span className="stat-pill stat-online">
              ● {deviceStats.online} {isEn ? 'Online' : 'Trực tuyến'}
            </span>
            <span className="stat-pill stat-stale">
              ○ {deviceStats.stale} {isEn ? 'Stale' : 'Chờ tin mới'}
            </span>
            <span className="stat-pill stat-offline">
              ✕ {deviceStats.offline} {isEn ? 'Offline' : 'Ngoại tuyến'}
            </span>
          </div>
        )}

        {highlights.length > 0 ? (
          <ul className="briefing-highlights-list">
            {highlights.map((item) => (
              <li
                key={item.id}
                className={`highlight-item highlight-${item.severity}`}
              >
                <div className="highlight-content">
                  <span className="highlight-tag">
                    {item.severity === 'urgent' ? (<><AlertTriangleIcon className="tag-icon" /> {isEn ? 'Urgent' : 'Khẩn cấp'}</>) : item.severity === 'warning' ? (<><AlertTriangleIcon className="tag-icon" /> {isEn ? 'Warning' : 'Chú ý'}</>) : (<><InfoIcon className="tag-icon" /> {isEn ? 'Information' : 'Thông tin'}</>)}
                  </span>
                  <span className="highlight-text">{isEn ? item.enText : item.text}</span>
                </div>
                {item.rawEvidence && (
                  <button className="btn-evidence-link" type="button" aria-haspopup="dialog" onClick={() => setSelectedHighlight(item)}>
                    {isEn ? 'Evidence →' : 'Dữ liệu gốc →'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : hasDevices ? (
          <div className="briefing-empty-events">
            <span><CheckIcon className="inline-icon" /> {isEn ? 'No notable security or environment events recorded in the last 24 hours.' : 'Không có sự kiện an ninh hoặc môi trường bất thường nào trong 24 giờ qua.'}</span>
          </div>
        ) : null}
      </div>

      {/* Modal xem bằng chứng dữ liệu gốc */}
      {selectedHighlight && (
        <div
          className="briefing-evidence-modal-backdrop"
          onClick={() => setSelectedHighlight(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="briefing-modal-title"
        >
          <div className="briefing-evidence-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4 id="briefing-modal-title">{isEn ? 'Source Telemetry Evidence' : 'Dữ liệu đo đạc gốc'}</h4>
              <button
                type="button"
                className="close-btn"
                onClick={() => setSelectedHighlight(null)}
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="modal-body">
              <p className="evidence-row">
                <strong>{isEn ? 'Device:' : 'Thiết bị:'}</strong> {selectedHighlight.deviceName} ({selectedHighlight.sourceDevice})
              </p>
              {selectedHighlight.timestamp && (
                <p className="evidence-row">
                  <strong>{isEn ? 'Timestamp:' : 'Thời điểm đo:'}</strong> {new Date(selectedHighlight.timestamp).toLocaleString(isEn ? 'en-US' : 'vi-VN')}
                </p>
              )}
              <p className="evidence-row">
                <strong>{isEn ? 'Event:' : 'Sự kiện:'}</strong> {isEn ? selectedHighlight.enText : selectedHighlight.text}
              </p>
              <div className="evidence-list-wrap">
                <span className="evidence-label">{isEn ? 'Latest reading snapshot:' : 'Chỉ số bản tin gần nhất:'}</span>
                <div className="evidence-keyvals">
                  {formatEvidenceItems(selectedHighlight.rawEvidence, isEn).map((item) => (
                    <div key={item.key} className="evidence-keyval-row">
                      <span className="evidence-k">{item.label}:</span>
                      <span className="evidence-v">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedHighlight(null)}
              >
                {isEn ? 'Close' : 'Đóng'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
