import RegisteredDevice from '../models/RegisteredDevice.js';
import DeviceObservation from '../models/DeviceObservation.js';
import AnomalyFeedback from '../models/AnomalyFeedback.js';

const DEVICE_FRIENDLY_NAMES = {
  'smart-bin': 'Thùng rác thông minh',
  'smart-door-lock': 'Khóa cửa thông minh',
  'smart-plug': 'Hẹn giờ thiết bị thông minh',
  'environment-sensor': 'Cảm biến môi trường',
  'smart-speaker': 'Loa thông minh',
  'ai-nha': 'Trợ lý AI Nhà',
  fan: 'Quạt bếp',
  lights: 'Đèn 5 khu vực'
};

/**
 * Phân tích phát hiện các mẫu đo đạc bất thường có khả năng giải thích (Explainable Anomaly Detection)
 * Hoàn toàn minh bạch: Dùng quy tắc suy luận kiểm chứng được, không mập mờ AI giả lập.
 */
export async function detectDeviceAnomalies(userId, now = new Date()) {
  const currentTime = now instanceof Date ? now : new Date(now);

  const accessibleDocs = await RegisteredDevice.find({
    $or: [{ ownerUserId: userId }, { viewerUserIds: userId }]
  }).lean();

  if (!accessibleDocs || accessibleDocs.length === 0) {
    return {
      hasDevices: false,
      hasSufficientData: false,
      message: 'Không tìm thấy thiết bị nào để phân tích.',
      enMessage: 'No devices found to analyze.',
      anomalies: [],
      engine: 'RULE_BASED',
      realAiActive: false,
      analyzedAt: currentTime.toISOString()
    };
  }

  const dayAgo = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000);
  const anomalies = [];
  let totalObservationsCount = 0;

  for (const doc of accessibleDocs) {
    const devId = doc.deviceId;
    const devName = doc.customName || DEVICE_FRIENDLY_NAMES[devId] || devId;

    // Cách ly nghiêm ngặt theo ownershipEpoch của lần sở hữu hiện tại
    const filter = {
      deviceId: devId,
      observedAt: { $gte: doc.claimedAt ? new Date(Math.max(doc.claimedAt.getTime(), dayAgo.getTime())) : dayAgo },
      ownershipEpoch: doc.ownershipEpoch || 1
    };

    const observations = await DeviceObservation.find(filter)
      .sort({ observedAt: 1, _id: 1 })
      .limit(100)
      .lean();

    totalObservationsCount += observations.length;

    // Yêu cầu bắt buộc: Phải có ít nhất 5 bản ghi mới phân tích xu hướng
    if (observations.length < 5) {
      continue;
    }

    // 1. Dấu hiệu rớt kết nối lặp đi lặp lại (Repeated Drops Pattern)
    let dropCount = 0;
    const dropTimestamps = [];
    for (let i = 1; i < observations.length; i++) {
      const prev = observations[i - 1];
      const curr = observations[i];
      if (prev.fresh && (!curr.fresh || !curr.brokerConnected)) {
        dropCount++;
        dropTimestamps.push(curr.observedAt);
      }
    }

    if (dropCount >= 3) {
      const anomalyId = `anomaly-drop-${devId}-${currentTime.toISOString().slice(0, 10)}`;
      const existingFb = await AnomalyFeedback.findOne({ anomalyId, userId }).lean();
      anomalies.push({
        id: anomalyId,
        deviceId: devId,
        deviceName: devName,
        anomalyType: 'REPEATED_DROPS',
        title: 'Mất kết nối chập chờn lặp lại',
        enTitle: 'Repeated Connection Drops',
        summary: `Thiết bị đã bị ngắt kết nối và kết nối lại ${dropCount} lần trong 24 giờ qua.`,
        enSummary: `Device disconnected and reconnected ${dropCount} times in the last 24 hours.`,
        timeWindow: '24 giờ qua',
        confidence: 'CAO',
        evidence: {
          consecutiveDrops: dropCount,
          firstDrop: dropTimestamps[0] ? new Date(dropTimestamps[0]).toLocaleTimeString('vi-VN') : null,
          lastDrop: dropTimestamps[dropTimestamps.length - 1] ? new Date(dropTimestamps[dropTimestamps.length - 1]).toLocaleTimeString('vi-VN') : null,
          sampleCount: observations.length
        },
        suggestedAction: 'Kiểm tra độ ổn định nguồn điện adapter và khoảng cách tới router Wi-Fi.',
        userFeedback: existingFb?.feedback || null
      });
    }

    // 2. Dấu hiệu suy hao sóng Wi-Fi nghiêm trọng (Weak Wi-Fi RSSI)
    const rssiReadings = observations
      .map((o) => o.data?.wifiRssi)
      .filter((rssi) => typeof rssi === 'number');

    if (rssiReadings.length >= 5) {
      const avgRssi = rssiReadings.reduce((sum, r) => sum + r, 0) / rssiReadings.length;
      const latestRssi = rssiReadings[rssiReadings.length - 1];
      if (latestRssi < -80 || avgRssi < -82) {
        const anomalyId = `anomaly-rssi-${devId}-${currentTime.toISOString().slice(0, 10)}`;
        const existingFb = await AnomalyFeedback.findOne({ anomalyId, userId }).lean();
        anomalies.push({
          id: anomalyId,
          deviceId: devId,
          deviceName: devName,
          anomalyType: 'WEAK_SIGNAL',
          title: 'Tín hiệu Wi-Fi suy hao nghiêm trọng',
          enTitle: 'Severely Degraded Wi-Fi Signal',
          summary: `Tín hiệu Wi-Fi đo được hiện tại là ${latestRssi} dBm (mức trung bình: ${Math.round(avgRssi)} dBm), có nguy cơ mất kết nối liên tục.`,
          enSummary: `Current Wi-Fi RSSI is ${latestRssi} dBm (average: ${Math.round(avgRssi)} dBm), high risk of disconnection.`,
          timeWindow: '24 giờ qua',
          confidence: 'TRUNG_BÌNH',
          evidence: {
            currentRssi: latestRssi,
            historicalAvgRssi: Math.round(avgRssi),
            sampleCount: rssiReadings.length
          },
          suggestedAction: 'Dời thiết bị lại gần điểm phát Wi-Fi hoặc bổ sung bộ kích sóng (repeater).',
          userFeedback: existingFb?.feedback || null
        });
      }
    }

    // 3. Dấu hiệu biến động nhiệt độ đột ngột (Temperature spike trên environment-sensor)
    if (devId === 'environment-sensor') {
      const temps = observations
        .filter((o) => typeof o.data?.temperature === 'number')
        .map((o) => ({ temp: o.data.temperature, time: o.observedAt }));

      for (let i = 1; i < temps.length; i++) {
        const delta = Math.abs(temps[i].temp - temps[i - 1].temp);
        const timeDiffMins = (new Date(temps[i].time).getTime() - new Date(temps[i - 1].time).getTime()) / 60000;
        if (delta >= 5 && timeDiffMins <= 20) {
          const anomalyId = `anomaly-temp-${devId}-${currentTime.toISOString().slice(0, 10)}`;
          const existingFb = await AnomalyFeedback.findOne({ anomalyId, userId }).lean();
          anomalies.push({
            id: anomalyId,
            deviceId: devId,
            deviceName: devName,
            anomalyType: 'RAPID_TEMPERATURE_SPIKE',
            title: 'Biến động nhiệt độ tăng/giảm đột ngột',
            enTitle: 'Rapid Temperature Spike',
            summary: `Nhiệt độ thay đổi ${delta}°C chỉ trong ${Math.round(timeDiffMins)} phút (${temps[i - 1].temp}°C ➔ ${temps[i].temp}°C).`,
            enSummary: `Temperature shifted by ${delta}°C within ${Math.round(timeDiffMins)} mins (${temps[i - 1].temp}°C ➔ ${temps[i].temp}°C).`,
            timeWindow: '24 giờ qua',
            confidence: 'CAO',
            evidence: {
              tempDelta: delta,
              previousTemp: `${temps[i - 1].temp}°C`,
              currentTemp: `${temps[i].temp}°C`,
              timeDifferenceMins: Math.round(timeDiffMins),
              sampleCount: temps.length
            },
            suggestedAction: 'Kiểm tra xem cảm biến có đặt gần cửa sổ đón nắng gắt, điều hòa phả thẳng vào hay gần nguồn lửa bếp không.',
            userFeedback: existingFb?.feedback || null
          });
          break;
        }
      }
    }
  }

  const hasSufficientData = totalObservationsCount >= 5;

  return {
    hasDevices: true,
    hasSufficientData,
    message: hasSufficientData
      ? (anomalies.length > 0
        ? `Đã phát hiện ${anomalies.length} dấu hiệu bất thường dựa trên quy tắc phân tích dữ liệu lịch sử.`
        : 'Hệ thống hoạt động ổn định; không phát hiện bất thường nào trong 24 giờ qua.')
      : 'Chưa đủ dữ liệu để đánh giá (cần ít nhất 5 bản ghi đo đạc).',
    enMessage: hasSufficientData
      ? (anomalies.length > 0
        ? `Detected ${anomalies.length} potential anomalies based on historical observation analysis.`
        : 'System is operating stably; no anomalies detected in the last 24 hours.')
      : 'Insufficient data for anomaly assessment (requires at least 5 observation records).',
    anomalies,
    engine: 'RULE_BASED',
    realAiActive: false,
    analyzedAt: currentTime.toISOString()
  };
}

/**
 * Lưu phản hồi của người dùng về độ chính xác / hữu ích của dự đoán bất thường
 */
export async function submitAnomalyFeedback(userId, anomalyId, deviceId, feedback, notes = null) {
  if (!['HELPFUL', 'NOT_HELPFUL'].includes(feedback)) {
    throw new Error('INVALID_FEEDBACK_TYPE');
  }

  const doc = await AnomalyFeedback.findOneAndUpdate(
    { anomalyId, userId },
    {
      $set: {
        deviceId,
        feedback,
        notes: notes ? String(notes).slice(0, 300) : null,
        updatedAt: new Date()
      }
    },
    { upsert: true, returnDocument: 'after' }
  );

  return {
    success: true,
    data: {
      anomalyId: doc.anomalyId,
      feedback: doc.feedback,
      updatedAt: doc.updatedAt
    }
  };
}
