import DeviceObservation from '../models/DeviceObservation.js';
import User from '../models/User.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import { dispatchNotification } from './notificationService.js';
import { readingBelongsToCurrentTenure } from './deviceTenure.js';
import { normalizeAlertLevel } from '../utils/alertLevelNormalizer.js';
import { evaluateAlertPriorityByHouseMode } from './houseModeService.js';
import { raiseIncident, resolveIncident } from './alertIncidentManager.js';
import { fetchGatewayDevices } from '../adapters/iotGatewayAdapter.js';
import { isDeviceUnderMaintenance } from './deviceAccess.js';

const DEVICE_HISTORY_DAYS = 30;
const DAY_MS = 86400000;
// Chống báo động dồn dập khi cảm biến dao động (vd. cảm biến rung của khóa cửa bật/tắt
// liên tục): cùng thiết bị + cùng loại cảnh báo chỉ báo lại khi tín hiệu đã yên đủ lâu,
// hoặc nhắc lại định kỳ nếu vẫn dao động. Cảnh báo khác loại (leo thang) vẫn báo ngay.
export const ALERT_REPEAT_QUIET_MS = 2 * 60 * 1000;
export const ALERT_REPEAT_REMINDER_MS = 10 * 60 * 1000;

function alertKind(item) {
  if (!item.fresh || !item.data) return null;
  if (item.id === 'environment-sensor') {
    const gas = normalizeAlertLevel(item.data);
    if (gas.level === 3) return 'GAS_DANGER';
    if (gas.level === 2) return 'GAS_WARNING';
  }
  if (item.id === 'window-sensor') {
    if (item.data.alarm === true || item.data.tamper === true) return 'WINDOW_ALARM';
    if (item.data.doorOpen === true || item.data.windowOpen === true) return 'WINDOW_OPEN';
  }
  if (item.id === 'smart-bin' && (Number.isFinite(item.data.fillPercent) ? item.data.fillPercent >= 85 : item.data.full === true)) return 'BIN_FULL';
  if (item.id === 'smart-door-lock') {
    if (item.data.forcedOpen === true) return 'FORCED_OPEN';
    if (item.data.tamper === true) return 'TAMPER';
    if (item.data.alarm === true) return 'DOOR_ALARM';
    if (item.data.heldOpen === true) return 'HELD_OPEN';
    if (item.data.doorOpen === true) return 'DOOR_OPEN';
  }
  return null;
}

export function getAlertDetails(item, kind) {
  if (kind === 'GAS_DANGER') {
    return {
      severity: 'critical',
      title: 'RÒ RỈ KHÍ GAS NGUY HIỂM',
      message: `Cảm biến ${item.id} phát hiện nồng độ khí gas vượt ngưỡng nguy hiểm (ADC thô: ${item.data?.gasRaw ?? item.data?.gas_adc ?? 'Cao'}). Sơ tán ngay và không bật/tắt thiết bị điện!`
    };
  }
  if (kind === 'GAS_WARNING') {
    return {
      severity: 'warning',
      title: 'CẢNH BÁO NỒNG ĐỘ KHÍ GAS TĂNG',
      message: `Cảm biến ${item.id} ghi nhận nồng độ gas tăng (ADC thô: ${item.data?.gasRaw ?? item.data?.gas_adc ?? 'Chú ý'}). Kiểm tra khu vực an toàn.`
    };
  }
  if (kind === 'FORCED_OPEN') {
    return {
      severity: 'critical',
      title: 'CẢNH BÁO ĐỘT NHẬP: CỬA BỊ CẠY',
      message: `Khóa cửa thông minh ${item.id} phát hiện cửa bị cạy mở cưỡng bức!`
    };
  }
  if (kind === 'TAMPER' && item.id === 'smart-door-lock') {
    return {
      severity: 'critical',
      title: 'CẢNH BÁO: CỬA BỊ RUNG MẠNH',
      message: 'Khóa cửa thông minh phát hiện rung mạnh khi đang chốt, có thể có người đang phá cửa.'
    };
  }
  if (kind === 'TAMPER') {
    return {
      severity: 'critical',
      title: 'CẢNH BÁO PHÁ HOẠI THIẾT BỊ',
      message: `Thiết bị ${item.id} phát hiện hành vi cạy phá hoặc tác động lực vật lý bất thường.`
    };
  }
  if (kind === 'WINDOW_ALARM') {
    return {
      severity: 'warning',
      title: 'CẢNH BÁO CỬA SỔ MỞ BẤT THƯỜNG',
      message: `Cảm biến cửa sổ ${item.id} đang phát tín hiệu cảnh báo.`
    };
  }
  if (kind === 'BIN_FULL') {
    const pct = typeof item.data?.fillPercent === 'number' ? `${Math.round(item.data.fillPercent)}%` : 'từ 85%';
    return {
      severity: 'warning',
      title: 'THÙNG RÁC ĐÃ ĐẦY',
      message: `Thùng rác thông minh đã đầy (${pct}). Hãy đổ rác.`
    };
  }
  if (kind === 'DOOR_OPEN' || kind === 'WINDOW_OPEN') {
    return {
      severity: 'warning',
      title: kind === 'WINDOW_OPEN' ? 'CẢNH BÁO MỞ CỬA SỔ KHI ĐI VẮNG' : 'CẢNH BÁO MỞ CỬA CHÍNH KHI ĐI VẮNG',
      message: `Thiết bị ${item.id} ghi nhận cửa vừa mở.`
    };
  }
  if (kind === 'DOOR_ALARM' || kind === 'HELD_OPEN') {
    return {
      severity: 'warning',
      title: 'CẢNH BÁO CỬA MỞ QUÁ LÂU',
      message: `Khóa cửa ${item.id} cảnh báo cửa đang bị mở hoặc không thể khóa.`
    };
  }
  return {
    severity: 'warning',
    title: `Cảnh báo thiết bị ${item.id}`,
    message: `Thiết bị ${item.id} phát sinh cảnh báo loại ${kind}.`
  };
}

async function notifyResponsibleUsers(item, eventCode, kind, observedAt) {
  const reg = await RegisteredDevice.findOne({ deviceId: item.id }).select('ownerUserId viewerUserIds').lean();
  if (!reg) return;
  const userIds = [reg.ownerUserId, ...(reg.viewerUserIds || [])].filter(Boolean);
  if (!userIds.length) return;
  const recipients = await User.find({ _id: { $in: userIds } }).select('_id settings');
  const eventType = eventCode === 'DEVICE_DISCONNECTED' ? 'deviceDisconnected' : 'unusualAccess';
  const baseSeverity = kind === 'GAS_DANGER' || kind === 'FORCED_OPEN' || kind === 'TAMPER' ? 'urgent' : 'warning';
  let alertedCount = 0;
  for (const user of recipients) {
    const modeEval = await evaluateAlertPriorityByHouseMode(user._id, kind, baseSeverity);
    if (!modeEval.shouldAlert) {
      continue;
    }
    alertedCount += 1;
    await dispatchNotification({
      user,
      eventCode,
      type: eventType,
      severity: modeEval.severity,
      eventParams: { deviceId: item.id, alertKind: kind, houseModeReason: modeEval.reason },
      dedupKey: `device:${item.id}:${eventCode}:${kind}:${observedAt.getTime()}`,
      now: observedAt
    });
  }
  return alertedCount;
}

export function createDeviceObserver({ fetchImpl = globalThis.fetch, gatewayUrl = process.env.IOT_GATEWAY_URL || 'http://127.0.0.1:8001', now = () => new Date() } = {}) {
  const lastWritten = new Map();
  // `${deviceId}:${signal}` -> { alertedAt, lastSeenAt, epoch }
  const recentAlerts = new Map();
  let busy = false;
  async function poll() {
    if (busy) return false;
    busy = true;
    try {
      const devices = await fetchGatewayDevices({ fetchImpl, gatewayUrl });
      const observedAt = now();
      for (const item of devices) {
        // Dữ liệu giả lập không bao giờ vào lịch sử, thông báo hay sự cố.
        if (item.simulated) {
          lastWritten.delete(item.id);
          continue;
        }
        const reg = await RegisteredDevice.findOne({ deviceId: item.id }).select('ownerUserId viewerUserIds ownershipEpoch collectionEnabled claimedAt').lean();
        if (!reg?.ownerUserId || reg.collectionEnabled === false || !readingBelongsToCurrentTenure(item, reg, observedAt.getTime())) {
          lastWritten.delete(item.id);
          continue;
        }
        const fingerprint = JSON.stringify([item.fresh, item.brokerConnected, item.data, reg?.ownershipEpoch ?? null]);
        const prior = lastWritten.get(item.id);
        // Write transitions and changed readings immediately. Repeat unchanged states
        // at most once per minute, preserving enough points for historical charts.
        const underMaintenance = await isDeviceUnderMaintenance(item.id, observedAt);
        if (prior?.fingerprint === fingerprint && prior.underMaintenance === underMaintenance && observedAt.getTime() - prior.at < 60000) continue;
        if (!item.fresh && !prior) continue; // No history exists for an unseen device.
        await DeviceObservation.create({ deviceId: item.id, observedAt,
          expiresAt: new Date(observedAt.getTime() + DEVICE_HISTORY_DAYS * DAY_MS),
          fresh: item.fresh, brokerConnected: item.brokerConnected, data: item.data,
          ownershipEpoch: reg?.ownershipEpoch ?? null });
        const signal = underMaintenance ? null : alertKind(item);
        const epochChanged = prior && prior.epoch !== undefined && prior.epoch !== reg?.ownershipEpoch;
        lastWritten.set(item.id, { fingerprint, at: observedAt.getTime(), fresh: item.fresh, signal, underMaintenance, epoch: reg?.ownershipEpoch });

        // Vẫn lưu số đo khi đang bảo trì nhưng không phát cảnh báo mới.
        if (underMaintenance) continue;

        // A. Chuyển trạng thái: Thiết bị mất kết nối (OFFLINE)
        if (prior?.fresh && !item.fresh) {
          await notifyResponsibleUsers(item, 'DEVICE_DISCONNECTED', 'OFFLINE', observedAt);
          await raiseIncident({
            deviceId: item.id,
            type: 'DEVICE_OFFLINE',
            severity: 'warning',
            title: `Thiết bị ${item.id} mất kết nối`,
            message: `Thiết bị ${item.id} đã ngắt kết nối hoặc không gửi tín hiệu đo lường.`,
            messageCode: 'DEVICE_OFFLINE',
            now: observedAt,
            fetchImpl
          }).catch(err => console.warn('[Observer Incident] Lỗi raiseIncident offline:', err?.message));
        } else if (prior && !prior.fresh && item.fresh) {
          // B. Thiết bị kết nối lại (ONLINE) -> Giải quyết sự cố OFFLINE
          await resolveIncident({
            deviceId: item.id,
            type: 'DEVICE_OFFLINE',
            resolveTitle: `Thiết bị ${item.id} đã kết nối lại`,
            resolveMessage: `Thiết bị ${item.id} đã trực tuyến trở lại và tiếp tục truyền dữ liệu an toàn.`,
            now: observedAt,
            fetchImpl
          }).catch(err => console.warn('[Observer Incident] Lỗi resolveIncident offline:', err?.message));
        }

        const nowMs = observedAt.getTime();
        const epoch = reg?.ownershipEpoch ?? null;
        const recentKey = signal ? `${item.id}:${signal}` : null;
        const recent = recentKey ? recentAlerts.get(recentKey) : null;

        // C. Chuyển trạng thái: Cảnh báo cảm biến mới hoặc thay đổi mức độ (Gas, Cửa, v.v.)
        if (signal && (!prior || prior.signal !== signal || epochChanged)) {
          const flapping = recent && !epochChanged && recent.epoch === epoch &&
            nowMs - recent.lastSeenAt < ALERT_REPEAT_QUIET_MS &&
            nowMs - recent.alertedAt < ALERT_REPEAT_REMINDER_MS;
          if (flapping) {
            // Cùng sự kiện vừa báo xong còn đang dao động: không mở sự cố/thông báo mới.
            recent.lastSeenAt = nowMs;
            continue;
          }
          const details = getAlertDetails(item, signal);
          const alertedCount = await notifyResponsibleUsers(item, 'DEVICE_ALERT', signal, observedAt);
          if (alertedCount > 0) {
            recentAlerts.set(recentKey, { alertedAt: nowMs, lastSeenAt: nowMs, epoch });
            await raiseIncident({
              deviceId: item.id,
              type: signal,
              severity: details.severity,
              title: details.title,
              message: details.message,
              messageCode: signal,
              metadata: item.data,
              now: observedAt,
              fetchImpl
            }).catch(err => console.warn('[Observer Incident] Lỗi raiseIncident signal:', err?.message));
          }
        } else if (prior?.signal && !signal && item.fresh) {
          // D. Dữ liệu trở lại bình thường an toàn -> Giải quyết sự cố
          await resolveIncident({
            deviceId: item.id,
            type: prior.signal,
            resolveTitle: `Sự cố ${prior.signal} tại ${item.id} đã kết thúc`,
            resolveMessage: `Dữ liệu cảm biến tại thiết bị ${item.id} đã trở lại mức bình thường an toàn.`,
            now: observedAt,
            fetchImpl
          }).catch(err => console.warn('[Observer Incident] Lỗi resolveIncident signal:', err?.message));
        } else if (signal && recent) {
          // Cảnh báo vẫn đang kéo dài: thời gian "yên" tính từ lúc tín hiệu thật sự tắt.
          recent.lastSeenAt = nowMs;
        }
      }
      return true;
    } catch { return false; }
    finally { busy = false; }
  }

  let activeTimer = null;
  function start(intervalMs = 5000) {
    if (activeTimer) clearInterval(activeTimer);
    activeTimer = setInterval(() => { void poll(); }, intervalMs);
    activeTimer.unref?.();
    void poll();
    return () => stop();
  }
  function stop() {
    if (activeTimer) {
      clearInterval(activeTimer);
      activeTimer = null;
    }
  }
  return { poll, start, stop };
}
