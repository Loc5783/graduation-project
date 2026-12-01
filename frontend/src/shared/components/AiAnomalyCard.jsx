import { useState, useEffect } from 'react';
import { getAiAnomalies, submitAnomalyFeedback } from '../../services/humanCentricService.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { SparkleIcon, InfoIcon, LightbulbIcon, ThumbsUpIcon, ThumbsDownIcon } from './StatusIcons.jsx';
import './AiAnomalyCard.css';

function formatEvidenceSummary(evidence, isEn) {
  if (!evidence || typeof evidence !== 'object') return null;
  const items = [];
  if (evidence.consecutiveDrops !== undefined) {
    items.push({
      label: isEn ? 'Drop frequency' : 'Số lần ngắt kết nối',
      value: `${evidence.consecutiveDrops} ${isEn ? 'times' : 'lần'}`
    });
  }
  if (evidence.currentRssi !== undefined) {
    items.push({
      label: isEn ? 'Current RSSI' : 'Tín hiệu Wi-Fi hiện tại',
      value: `${evidence.currentRssi} dBm`
    });
  }
  if (evidence.historicalAvgRssi !== undefined) {
    items.push({
      label: isEn ? 'Historical average RSSI' : 'Tín hiệu Wi-Fi trung bình',
      value: `${evidence.historicalAvgRssi} dBm`
    });
  }
  if (evidence.tempDelta !== undefined) {
    items.push({
      label: isEn ? 'Temperature jump' : 'Độ lệch nhiệt độ',
      value: `Δ ${evidence.tempDelta} °C`
    });
  }
  if (evidence.sampleCount !== undefined) {
    items.push({
      label: isEn ? 'Evaluated samples' : 'Mẫu số liệu phân tích',
      value: `${evidence.sampleCount} ${isEn ? 'records' : 'bản ghi'}`
    });
  }
  if (items.length === 0) {
    for (const [k, v] of Object.entries(evidence)) {
      if (v !== null && v !== undefined) {
        items.push({ label: k, value: String(v) });
      }
    }
  }
  return items;
}

export default function AiAnomalyCard() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedbacks, setFeedbacks] = useState({});
  const [feedbackSending, setFeedbackSending] = useState({});

  useEffect(() => {
    let isMounted = true;
    async function fetchAnomalies() {
      try {
        setLoading(true);
        const res = await getAiAnomalies();
        if (isMounted && res.success && res.data) {
          setData(res.data);
          const initialFb = {};
          res.data.anomalies?.forEach((a) => {
            if (a.userFeedback) initialFb[a.id] = a.userFeedback;
          });
          setFeedbacks(initialFb);
        }
      } catch (err) {
        console.warn('Lỗi tải dữ liệu nhận xét:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchAnomalies();
    return () => { isMounted = false; };
  }, []);

  const handleFeedback = async (anomalyId, deviceId, feedbackType) => {
    setFeedbackSending((prev) => ({ ...prev, [anomalyId]: true }));
    try {
      const res = await submitAnomalyFeedback(anomalyId, deviceId, feedbackType);
      if (res.success) {
        setFeedbacks((prev) => ({ ...prev, [anomalyId]: feedbackType }));
      }
    } catch (err) {
      alert(err.message || (isEn ? 'Error submitting feedback' : 'Lỗi gửi phản hồi'));
    } finally {
      setFeedbackSending((prev) => ({ ...prev, [anomalyId]: false }));
    }
  };

  if (loading) {
    return (
      <div className="anomaly-loading" aria-live="polite">
        {isEn ? 'Analyzing telemetry patterns…' : 'Đang phân tích các mẫu bất thường từ dữ liệu đo…'}
      </div>
    );
  }

  if (!data || !data.hasDevices) {
    return null;
  }

  const { hasSufficientData, message, enMessage, anomalies = [] } = data;

  return (
    <div className="ai-anomaly-card" data-testid="ai-anomaly-card">
      <div className="anomaly-card-header">
        <div className="anomaly-title-area">
          <SparkleIcon className="ai-sparkle-icon" />
          <div>
            <h4 className="anomaly-main-title">
              {isEn ? 'Explainable Anomaly Insights' : 'Nhận Xét Bất Thường Có Giải Thích'}
            </h4>
            <span className="anomaly-badge-engine">
              {data.realAiActive
                ? (isEn ? 'AI-Assisted Engine' : 'Mô hình AI hỗ trợ')
                : (isEn ? 'Transparent Rule-based Analysis' : 'Phân tích quy tắc minh bạch')}
            </span>
          </div>
        </div>
      </div>

      <p className="anomaly-status-message">
        {isEn ? enMessage : message}
      </p>

      {!hasSufficientData ? (
        <div className="insufficient-data-hint">
          <InfoIcon className="inline-icon" /> {isEn
            ? 'At least 5 historical readings are needed to detect patterns reliably without false alerts.'
            : 'Cần ít nhất 5 bản ghi lịch sử đo đạc để phân tích xu hướng tin cậy, tránh dự đoán sai.'}
        </div>
      ) : anomalies.length > 0 ? (
        <div className="anomalies-list">
          {anomalies.map((a) => {
            const evidenceItems = formatEvidenceSummary(a.evidence, isEn);
            return (
              <div key={a.id} className="anomaly-item">
                <div className="anomaly-item-top">
                  <span className="device-tag">{a.deviceName}</span>
                  <span className={`confidence-tag conf-${(a.confidence || '').toLowerCase()}`}>
                    {isEn ? `Confidence: ${a.confidence}` : `Độ tin cậy: ${a.confidence}`}
                  </span>
                  <span className="window-tag">{a.timeWindow}</span>
                </div>
                <h5 className="anomaly-item-title">{isEn ? a.enTitle || a.title : a.title}</h5>
                <p className="anomaly-summary">{isEn ? a.enSummary || a.summary : a.summary}</p>

                {/* Bằng chứng cụ thể theo bảng thay vì raw JSON */}
                {evidenceItems && evidenceItems.length > 0 && (
                  <div className="anomaly-evidence-box">
                    <span className="evidence-heading">
                      {isEn ? 'Evidence from actual readings:' : 'Bằng chứng từ dữ liệu thật:'}
                    </span>
                    <div className="anomaly-evidence-grid">
                      {evidenceItems.map((item, idx) => (
                        <div key={idx} className="anomaly-evidence-row">
                          <span className="evidence-label-text">{item.label}:</span>
                          <span className="evidence-value-text">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Hành động gợi ý an toàn */}
                <div className="suggested-action-box">
                  <strong><LightbulbIcon className="inline-icon" /> {isEn ? 'Suggested Action:' : 'Gợi ý xử lý:'}</strong> {a.suggestedAction}
                </div>

                {/* Phản hồi của người dùng */}
                <div className="feedback-row">
                  <span className="feedback-prompt">
                    {isEn ? 'Is this insight helpful?' : 'Nhận xét này có hữu ích không?'}
                  </span>
                  <div className="feedback-buttons">
                    <button
                      type="button"
                      className={`btn-fb ${feedbacks[a.id] === 'HELPFUL' ? 'btn-fb-active-good' : ''}`}
                      disabled={feedbackSending[a.id]}
                      onClick={() => handleFeedback(a.id, a.deviceId, 'HELPFUL')}
                      aria-label={isEn ? 'Helpful' : 'Hữu ích'}
                    >
                      <ThumbsUpIcon className="inline-icon" /> {isEn ? 'Helpful' : 'Hữu ích'}
                    </button>
                    <button
                      type="button"
                      className={`btn-fb ${feedbacks[a.id] === 'NOT_HELPFUL' ? 'btn-fb-active-bad' : ''}`}
                      disabled={feedbackSending[a.id]}
                      onClick={() => handleFeedback(a.id, a.deviceId, 'NOT_HELPFUL')}
                      aria-label={isEn ? 'Inaccurate' : 'Không đúng'}
                    >
                      <ThumbsDownIcon className="inline-icon" /> {isEn ? 'Inaccurate' : 'Không đúng'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
