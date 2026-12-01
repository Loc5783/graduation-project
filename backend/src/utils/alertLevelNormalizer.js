/**
 * alertLevelNormalizer.js
 * Chuẩn hóa mức độ cảnh báo cảm biến môi trường / khí gas giữa Firmware (số 0, 1, 2, 3)
 * và chuỗi văn bản (WARMUP, SAFE, WARNING, DANGER).
 * Tuyệt đối không quy đổi gasRaw thành ppm giả.
 */

const ALERT_LEVEL_MAP = {
  0: { code: 'WARMUP', level: 0, severity: 'INFO', labelVi: 'Đang làm nóng cảm biến', labelEn: 'Sensor warming up' },
  1: { code: 'SAFE', level: 1, severity: 'SAFE', labelVi: 'An toàn', labelEn: 'Safe' },
  2: { code: 'WARNING', level: 2, severity: 'WARNING', labelVi: 'Cảnh báo mức độ vừa', labelEn: 'Gas warning' },
  3: { code: 'DANGER', level: 3, severity: 'CRITICAL', labelVi: 'Khẩn cấp mức độ cao', labelEn: 'Gas danger' }
};

const TEXT_TO_LEVEL = {
  WARMUP: 0,
  SAFE: 1,
  WARNING: 2,
  DANGER: 3
};

/**
 * Chuẩn hóa mức cảnh báo từ payload telemetry
 * @param {Object} data - Payload telemetry từ firmware hoặc observation
 * @returns {Object} { level, code, severity, labelVi, labelEn, hasDiscrepancy }
 */
export function normalizeAlertLevel(data) {
  if (!data || typeof data !== 'object') {
    return {
      level: null,
      code: 'UNKNOWN',
      severity: 'UNKNOWN',
      labelVi: 'Chưa đủ dữ liệu để đánh giá',
      labelEn: 'Insufficient data to evaluate',
      hasDiscrepancy: false
    };
  }

  // 1. Phân tích giá trị số (alertLevel: 0, 1, 2, 3)
  let numericLevel = null;
  if (typeof data.alertLevel === 'number' && Number.isInteger(data.alertLevel) && data.alertLevel >= 0 && data.alertLevel <= 3) {
    numericLevel = data.alertLevel;
  } else if (typeof data.alertLevel === 'string' && /^[0-3]$/.test(data.alertLevel.trim())) {
    numericLevel = parseInt(data.alertLevel.trim(), 10);
  }

  // 2. Phân tích giá trị chuỗi (alertLevelText: 'WARMUP', 'SAFE', 'WARNING', 'DANGER')
  let textLevel = null;
  const rawText = (typeof data.alertLevelText === 'string' ? data.alertLevelText : (typeof data.alertLevel === 'string' && isNaN(data.alertLevel) ? data.alertLevel : null));
  if (rawText && typeof rawText === 'string') {
    const upper = rawText.trim().toUpperCase();
    if (upper in TEXT_TO_LEVEL) {
      textLevel = TEXT_TO_LEVEL[upper];
    }
  }

  // 3. Xử lý trường hợp mâu thuẫn giữa 2 nguồn
  let finalLevel = null;
  let hasDiscrepancy = false;

  if (numericLevel !== null && textLevel !== null) {
    if (numericLevel !== textLevel) {
      hasDiscrepancy = true;
      // Chọn mức độ nghiêm trọng hơn để đảm bảo an toàn tối đa cho người dùng
      finalLevel = Math.max(numericLevel, textLevel);
      console.warn(`[AlertLevelNormalizer] Discrepancy detected: numeric=${numericLevel}, text=${textLevel}. Selected higher severity: ${finalLevel}`);
    } else {
      finalLevel = numericLevel;
    }
  } else if (numericLevel !== null) {
    finalLevel = numericLevel;
  } else if (textLevel !== null) {
    finalLevel = textLevel;
  }

  // Nếu còi đang kêu mà level < 2, nâng lên cảnh báo tối thiểu mức 2
  if (data.buzzerOn && (finalLevel === null || finalLevel < 2)) {
    finalLevel = 2;
  }

  // Nếu đang làm nóng
  if (data.isWarmingUp && finalLevel === null) {
    finalLevel = 0;
  }

  if (finalLevel === null || !(finalLevel in ALERT_LEVEL_MAP)) {
    return {
      level: null,
      code: 'UNKNOWN',
      severity: 'UNKNOWN',
      labelVi: 'Chưa đủ dữ liệu để đánh giá',
      labelEn: 'Insufficient data to evaluate',
      hasDiscrepancy
    };
  }

  const result = ALERT_LEVEL_MAP[finalLevel];
  return {
    ...result,
    hasDiscrepancy
  };
}
