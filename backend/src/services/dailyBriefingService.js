import DeviceObservation from '../models/DeviceObservation.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import Notification from '../models/Notification.js';
import { normalizeAlertLevel } from '../utils/alertLevelNormalizer.js';
import { evaluateFreshness } from '../utils/deviceFreshness.js';
import { normalizeLiveDevices } from '../adapters/iotGatewayAdapter.js';

const DEVICE_FRIENDLY_NAMES = {
  'smart-bin': 'Thùng rác thông minh',
  'smart-door-lock': 'Khóa cửa thông minh',
  'smart-plug': 'Hẹn giờ thiết bị thông minh',
  'environment-sensor': 'Cảm biến môi trường',
  'smart-speaker': 'Loa thông minh',
  'ai-nha': 'Trợ lý Jack',
  fan: 'Quạt bếp',
  lights: 'Đèn 5 khu vực'
};

const DEVICE_FRIENDLY_NAMES_EN = {
  'smart-bin': 'Smart Trash Bin',
  'smart-door-lock': 'Smart Door Lock',
  'smart-plug': 'Smart Device Timer',
  'environment-sensor': 'Environment Sensor',
  'smart-speaker': 'Smart Speaker',
  'ai-nha': 'Jack Assistant',
  fan: 'Kitchen Fan',
  lights: 'Lights (5 zones)'
};

/**
 * Tổng hợp bản tin tóm tắt hằng ngày "Hôm nay ở nhà"
 * @param {string|ObjectId} userId
 * @param {Date} [now=new Date()] - Thời điểm hiện tại (hỗ trợ kiểm thử thời gian giả)
 */
export async function getDailyBriefing(userId, now = new Date(), options = {}) {
  const currentTime = now instanceof Date ? now : new Date(now);
  const { deviceHub } = options;
  const liveById = new Map();
  if (deviceHub && typeof deviceHub.allStates === 'function') {
    const normalized = normalizeLiveDevices(deviceHub.allStates());
    for (const item of normalized) {
      if (item?.id) liveById.set(item.id, item);
    }
  }

  // 1. Lấy danh sách thiết bị mà user sở hữu hoặc được chia sẻ
  const rawDocs = await RegisteredDevice.find({
    $or: [{ ownerUserId: userId }, { viewerUserIds: userId }]
  }).lean();
  const rawIds = new Set(rawDocs.map((d) => d.deviceId));
  const accessibleDocs = rawDocs.filter((d) => {
    if (d.deviceId === 'smart-plug') return false;
    if (d.deviceId === 'fan' && rawIds.has('environment-sensor')) return false;
    if (d.deviceId === 'smart-speaker' && rawIds.has('ai-nha')) return false;
    return true;
  });

  if (!accessibleDocs || accessibleDocs.length === 0) {
    return {
      hasDevices: false,
      summary: 'Chưa có thiết bị nào được ghép nối với tài khoản của bạn.',
      enSummary: 'No devices paired to your account yet.',
      highlights: [],
      deviceStats: { total: 0, online: 0, offline: 0, stale: 0 },
      isSnapshotOnly: true,
      historyNote: 'Chưa có dữ liệu đo đạc.',
      enHistoryNote: 'No telemetry history yet.',
      generatedAt: currentTime.toISOString()
    };
  }

  const dayAgo = new Date(currentTime.getTime() - 24 * 60 * 60 * 1000);

  // 2. Lấy dữ liệu quan sát gần nhất trong 24h qua cho từng thiết bị
  // Cách ly nghiêm ngặt theo ownershipEpoch của lần sở hữu hiện tại
  const observationsByDevice = {};
  for (const doc of accessibleDocs) {
    const filter = {
      deviceId: doc.deviceId,
      observedAt: { $gte: doc.claimedAt ? new Date(Math.max(doc.claimedAt.getTime(), dayAgo.getTime())) : dayAgo },
      ownershipEpoch: doc.ownershipEpoch || 1
    };

    const obs = await DeviceObservation.find(filter)
      .sort({ observedAt: -1, _id: -1 })
      .limit(20)
      .lean();
    observationsByDevice[doc.deviceId] = obs;
  }

  // 3. Đếm số lượng thông báo chưa đọc
  const unreadNotifs = await Notification.find({
    userId,
    isRead: false
  }).sort({ createdAt: -1, _id: -1 }).limit(10).lean();

  // 4. Phân tích trạng thái từng thiết bị
  let onlineCount = 0;
  let offlineCount = 0;
  let staleCount = 0;
  const highlights = [];
  let hasRealHistory = false;

  for (const doc of accessibleDocs) {
    const devId = doc.deviceId;
    const devName = doc.customName || DEVICE_FRIENDLY_NAMES[devId] || devId;
    const history = observationsByDevice[devId] || [];
    const latest = history[0];

    if (history.length >= 2) {
      hasRealHistory = true;
    }

    const live = liveById.get(devId);
    const liveOnline = Boolean(live && live.brokerConnected && live.fresh);

    if (!latest && !live?.data) {
      offlineCount++;
      continue;
    }

    if (liveOnline) {
      onlineCount++;
    } else if (latest) {
      // Đánh giá freshness động theo thời gian hiện tại
      const freshness = evaluateFreshness(latest.observedAt, latest.brokerConnected, currentTime);
      if (freshness.isOnline) {
        onlineCount++;
      } else if (freshness.isStale) {
        staleCount++;
      } else {
        offlineCount++;
      }
    } else {
      offlineCount++;
    }

    const data = (liveOnline && live?.data) ? live.data : (latest?.data || live?.data || {});
    const timestamp = (liveOnline && live?.sampleAt) ? new Date(live.sampleAt) : (latest?.observedAt || currentTime);

    // Phân tích sự kiện theo từng loại thiết bị có liên kết dữ liệu gốc
    if (devId === 'environment-sensor') {
      const gasStatus = normalizeAlertLevel(data);
      const gasRaw = data.gasRaw;
      if (gasStatus.level === 3) {
        highlights.push({
          id: `briefing-gas-danger-${devId}`,
          severity: 'urgent',
          sourceDevice: devId,
          deviceName: devName,
          text: `Cảm biến gas phát hiện nguy hiểm (${gasRaw ?? '--'} ADC thô) lúc ${new Date(timestamp).toLocaleTimeString('vi-VN')}.`,
          enText: `Gas sensor detected danger (${gasRaw ?? '--'} raw ADC) at ${new Date(timestamp).toLocaleTimeString('en-US')}.`,
          timestamp,
          rawEvidence: { gasRaw, alertLevel: gasStatus.code, temperature: data.temperature, humidity: data.humidity }
        });
      } else if (gasStatus.level === 2) {
        highlights.push({
          id: `briefing-gas-warning-${devId}`,
          severity: 'warning',
          sourceDevice: devId,
          deviceName: devName,
          text: `Cảm biến gas chạm ngưỡng cảnh báo (${gasRaw ?? '--'} ADC thô) lúc ${new Date(timestamp).toLocaleTimeString('vi-VN')}.`,
          enText: `Gas sensor touched warning threshold (${gasRaw ?? '--'} raw ADC) at ${new Date(timestamp).toLocaleTimeString('en-US')}.`,
          timestamp,
          rawEvidence: { gasRaw, alertLevel: gasStatus.code }
        });
      }
    }

    if (devId === 'smart-plug') {
      if (data.overload || data.isOverloaded) {
        highlights.push({
          id: `briefing-plug-overload-${devId}`,
          severity: 'urgent',
          sourceDevice: devId,
          deviceName: devName,
          text: `Ổ cắm đã ngắt do cảnh báo quá tải lúc ${new Date(timestamp).toLocaleTimeString('vi-VN')}.`,
          enText: `Smart plug cut off power due to overload warning at ${new Date(timestamp).toLocaleTimeString('en-US')}.`,
          timestamp,
          rawEvidence: { overload: true, relay: data.relay }
        });
      }
    }

    if (devId === 'smart-door-lock') {
      if (data.tamper || data.forcedOpen) {
        highlights.push({
          id: `briefing-door-tamper-${devId}`,
          severity: 'urgent',
          sourceDevice: devId,
          deviceName: devName,
          text: `Phát hiện hành vi cạy cửa/cưỡng bức mở khóa lúc ${new Date(timestamp).toLocaleTimeString('vi-VN')}.`,
          enText: `Door tamper or forced entry attempt detected at ${new Date(timestamp).toLocaleTimeString('en-US')}.`,
          timestamp,
          rawEvidence: { tamper: Boolean(data.tamper), forcedOpen: Boolean(data.forcedOpen) }
        });
      } else if (data.heldOpen) {
        highlights.push({
          id: `briefing-door-held-${devId}`,
          severity: 'warning',
          sourceDevice: devId,
          deviceName: devName,
          text: `Cửa mở quá lâu chưa đóng (${data.heldOpenSeconds ? `${data.heldOpenSeconds}s` : 'trên ngưỡng an toàn'}).`,
          enText: `Door left open for extended duration (${data.heldOpenSeconds ? `${data.heldOpenSeconds}s` : 'exceeds threshold'}).`,
          timestamp,
          rawEvidence: { heldOpen: true, heldOpenSeconds: data.heldOpenSeconds }
        });
      }
    }

    if (devId === 'window-sensor') {
      if (data.alarm || data.open) {
        highlights.push({
          id: `briefing-window-open-${devId}`,
          severity: 'warning',
          sourceDevice: devId,
          deviceName: devName,
          text: `Cửa sổ đang mở lúc ${new Date(timestamp).toLocaleTimeString('vi-VN')}.`,
          enText: `Window opened at ${new Date(timestamp).toLocaleTimeString('en-US')}.`,
          timestamp,
          rawEvidence: { open: Boolean(data.open), alarm: Boolean(data.alarm) }
        });
      }
    }

    if (devId === 'smart-bin') {
      const binPct = typeof data.fillPercent === 'number' ? data.fillPercent : data.fillPercentage;
      if (Number.isFinite(binPct) ? binPct >= 85 : data.full === true) {
        highlights.push({
          id: `briefing-bin-full-${devId}`,
          severity: 'info',
          sourceDevice: devId,
          deviceName: devName,
          text: `Thùng rác đã đầy (${Number.isFinite(binPct) ? Number(binPct.toFixed(2)) : 85}%), nên dọn dẹp sớm.`,
          enText: `Trash bin is full (${Number.isFinite(binPct) ? Number(binPct.toFixed(2)) : 85}%), consider emptying soon.`,
          timestamp,
          rawEvidence: { full: true, fillPercentage: binPct }
        });
      }
    }
  }

  // 5. Bổ sung thông báo khẩn cấp chưa đọc vào highlights
  for (const notif of unreadNotifs) {
    if (notif.severity === 'urgent' && !highlights.some((h) => h.id.includes(notif._id))) {
      highlights.unshift({
        id: `briefing-notif-${notif._id}`,
        severity: 'urgent',
        sourceDevice: notif.params?.deviceId || 'system',
        deviceName: DEVICE_FRIENDLY_NAMES[notif.params?.deviceId] || 'Hệ thống',
        text: `Bạn có thông báo khẩn cấp chưa xử lý: ${notif.eventCode}.`,
        enText: `You have an unread critical alert: ${notif.eventCode}.`,
        timestamp: notif.createdAt,
        rawEvidence: notif.params || {}
      });
    }
  }

  // 6. Tổng kết câu tóm tắt chính (trung thực với tình trạng kết nối)
  let overallSummary = '';
  let overallEnSummary = '';
  const total = accessibleDocs.length;

  if (onlineCount === 0 && total > 0) {
    overallSummary = `Tất cả ${total} thiết bị hiện đang ngoại tuyến hoặc đang chờ bản tin mới từ Gateway.`;
    overallEnSummary = `All ${total} devices are currently offline or awaiting new telemetry from Gateway.`;
  } else if (highlights.some((h) => h.severity === 'urgent')) {
    const urgentCount = highlights.filter((h) => h.severity === 'urgent').length;
    overallSummary = `Chú ý: Có ${urgentCount} sự kiện an toàn cần bạn kiểm tra ngay.`;
    overallEnSummary = `Attention: There are ${urgentCount} safety events requiring your attention.`;
  } else if (highlights.length > 0) {
    overallSummary = `Hôm nay ghi nhận ${highlights.length} sự kiện đáng chú ý; ${onlineCount}/${total} thiết bị đang trực tuyến.`;
    overallEnSummary = `Today recorded ${highlights.length} notable events; ${onlineCount}/${total} devices online.`;
  } else {
    overallSummary = `Không có sự kiện bất thường. ${onlineCount}/${total} thiết bị trực tuyến ổn định.`;
    overallEnSummary = `No unusual events. ${onlineCount}/${total} devices operating stably online.`;
  }

  return {
    hasDevices: true,
    summary: overallSummary,
    enSummary: overallEnSummary,
    highlights,
    deviceStats: {
      total,
      online: onlineCount,
      offline: offlineCount,
      stale: staleCount
    },
    isSnapshotOnly: !hasRealHistory,
    historyNote: !hasRealHistory
      ? 'Dựa trên trạng thái tức thời (chưa có lịch sử đủ lâu để phân tích xu hướng).'
      : 'Dựa trên lịch sử quan sát 24 giờ qua.',
    enHistoryNote: !hasRealHistory
      ? 'Based on instant snapshot (insufficient history to analyze trends).'
      : 'Based on 24-hour observation history.',
    generatedAt: currentTime.toISOString()
  };
}

export const generateDailyBriefing = getDailyBriefing;
export default getDailyBriefing;
