import HouseMode, { HOUSE_MODES } from '../models/HouseMode.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import { recordActivity } from './activityLog.js';

export const MODE_DESCRIPTIONS = Object.freeze({
  HOME: {
    name: 'Ở nhà',
    enName: 'Home',
    description: 'Chế độ sinh hoạt thường ngày. Mở cửa và chuyển động thông thường chỉ ghi nhận lịch sử, không gửi cảnh báo làm phiền.',
    enDescription: 'Normal daily living mode. Normal door openings and motion are logged without sending intrusive alarms.',
    impact: 'Các cảm biến cửa/cửa sổ không gửi thông báo khẩn cấp khi người nhà đi lại.'
  },
  AWAY: {
    name: 'Đi vắng',
    enName: 'Away',
    description: 'Chế độ vắng nhà. Mọi sự kiện mở cửa, mở cửa sổ hoặc phát hiện chuyển động được nâng lên mức cảnh báo ưu tiên cao.',
    enDescription: 'Away from home. Any door, window opening, or motion is elevated to high-priority alert.',
    impact: 'Phát hiện xâm nhập tức thì và cảnh báo ngay lập tức.'
  },
  SLEEP: {
    name: 'Đang ngủ',
    enName: 'Sleep / Night',
    description: 'Chế độ ban đêm. Giảm thông báo không khẩn cấp; cảnh báo an ninh và khẩn cấp (gas, chập điện, cạy cửa) luôn gửi thông báo ngay.',
    enDescription: 'Night mode. Minimizes non-essential alerts; security and emergency alerts (gas, electrical overload, tamper) always trigger immediately.',
    impact: 'Cảnh báo khẩn cấp kích hoạt ngay lập tức; các thông báo mất kết nối hay rác đầy được giữ yên lặng.'
  }
});

/**
 * Kiểm tra xem người dùng có quyền quản trị/đổi chế độ hay không (phải sở hữu ít nhất 1 thiết bị hoặc là admin/chủ nhà)
 */
export async function canUserManageHouseMode(userId) {
  if (!userId) return false;
  const ownedCount = await RegisteredDevice.countDocuments({ ownerUserId: userId });
  if (ownedCount > 0) return true;
  const viewerCount = await RegisteredDevice.countDocuments({ viewerUserIds: userId });
  if (viewerCount > 0 && ownedCount === 0) {
    return false;
  }
  return true;
}

/**
 * Lấy chế độ nhà hiện tại của người dùng
 */
export async function getHouseMode(userId) {
  if (!userId) {
    return {
      currentMode: 'HOME',
      ...MODE_DESCRIPTIONS.HOME,
      canChange: false
    };
  }

  let doc = await HouseMode.findOne({ userId });
  if (!doc) {
    doc = await HouseMode.create({
      userId,
      currentMode: 'HOME',
      updatedBy: userId,
      updatedAt: new Date()
    });
  }

  const canChange = await canUserManageHouseMode(userId);
  const info = MODE_DESCRIPTIONS[doc.currentMode] || MODE_DESCRIPTIONS.HOME;

  return {
    currentMode: doc.currentMode,
    name: info.name,
    enName: info.enName,
    description: info.description,
    enDescription: info.enDescription,
    impact: info.impact,
    rules: doc.rules || { awayDoorUrgent: true, sleepNoiseReduced: true },
    updatedAt: doc.updatedAt,
    canChange
  };
}

/**
 * Cập nhật chế độ nhà
 */
export async function updateHouseMode(userId, newMode) {
  if (!HOUSE_MODES.includes(newMode)) {
    throw new Error('INVALID_HOUSE_MODE');
  }

  const canChange = await canUserManageHouseMode(userId);
  if (!canChange) {
    const error = new Error('FORBIDDEN_VIEWER_CANNOT_CHANGE_MODE');
    error.statusCode = 403;
    throw error;
  }

  let existing = await HouseMode.findOne({ userId });
  const oldMode = existing ? existing.currentMode : 'HOME';

  const doc = await HouseMode.findOneAndUpdate(
    { userId },
    {
      $set: {
        currentMode: newMode,
        updatedBy: userId,
        updatedAt: new Date()
      }
    },
    { upsert: true, returnDocument: 'after' }
  );

  // Ghi nhật ký hoạt động
  await recordActivity({
    action: 'HOUSE_MODE_CHANGED',
    actorId: userId,
    ownerId: userId,
    detail: `from ${oldMode} to ${newMode}`
  });

  const info = MODE_DESCRIPTIONS[doc.currentMode] || MODE_DESCRIPTIONS.HOME;

  return {
    currentMode: doc.currentMode,
    name: info.name,
    enName: info.enName,
    description: info.description,
    enDescription: info.enDescription,
    impact: info.impact,
    rules: doc.rules,
    updatedAt: doc.updatedAt,
    canChange: true
  };
}

/**
 * Quyết định mức ưu tiên và kênh thông báo của cảnh báo dựa trên chế độ sinh hoạt của người dùng
 * Cam kết an toàn tuyệt đối: Khẩn cấp (Gas, Cạy cửa, Quá tải điện) KHÔNG BAO GIỜ bị tắt tiếng trong bất kỳ chế độ nào!
 *
 * @param {string|ObjectId} userId
 * @param {string} kind - Mã loại cảnh báo (GAS_DANGER, FORCED_OPEN, TAMPER, WINDOW_ALARM, HELD_OPEN, DEVICE_DISCONNECTED, v.v.)
 * @param {string} [defaultSeverity='warning']
 * @returns {Promise<Object>} { shouldAlert: boolean, severity: string, suppressed: boolean, reason: string }
 */
export async function evaluateAlertPriorityByHouseMode(userId, kind, defaultSeverity = 'warning') {
  // 1. Các cảnh báo khẩn cấp liên quan đến tính mạng và an ninh nghiêm trọng (An toàn luôn bật)
  const isEmergency = kind === 'GAS_DANGER' || kind === 'FORCED_OPEN' || kind === 'TAMPER' || kind === 'WINDOW_ALARM' || kind === 'power_overload';
  if (isEmergency) {
    return {
      shouldAlert: true,
      severity: 'urgent',
      suppressed: false,
      reason: 'EMERGENCY_NEVER_MUTED'
    };
  }

  // 2. Lấy chế độ nhà hiện tại
  let currentMode = 'HOME';
  if (userId) {
    const doc = await HouseMode.findOne({ userId }).select('currentMode').lean();
    if (doc?.currentMode) {
      currentMode = doc.currentMode;
    }
  }

  // 3. Quy tắc theo từng chế độ
  if (currentMode === 'HOME') {
    // Ở nhà: hoạt động bình thường (mở cửa/cửa sổ, mở lâu, rác đầy) chỉ ghi nhật ký, không báo khẩn
    if (kind === 'DOOR_OPEN' || kind === 'WINDOW_OPEN' || kind === 'HELD_OPEN' || kind === 'BIN_FULL') {
      return {
        shouldAlert: false,
        severity: 'info',
        suppressed: true,
        reason: 'HOME_NORMAL_ACTIVITY'
      };
    }
    return {
      shouldAlert: true,
      severity: defaultSeverity,
      suppressed: false,
      reason: 'HOME_DEFAULT'
    };
  }

  if (currentMode === 'AWAY') {
    // Đi vắng: Mọi mở cửa/cửa sổ hoặc chuyển động được nâng thành cảnh báo ưu tiên cao (urgent)
    if (kind === 'DOOR_OPEN' || kind === 'WINDOW_OPEN' || kind === 'WINDOW_ALARM' || kind === 'DOOR_ALARM' || kind === 'HELD_OPEN') {
      return {
        shouldAlert: true,
        severity: 'urgent',
        suppressed: false,
        reason: 'AWAY_ELEVATED_SECURITY'
      };
    }
    return {
      shouldAlert: true,
      severity: defaultSeverity === 'info' ? 'warning' : defaultSeverity,
      suppressed: false,
      reason: 'AWAY_DEFAULT'
    };
  }

  if (currentMode === 'SLEEP') {
    // Đang ngủ: Thông báo thường tắt tiếng ban đêm; khẩn cấp vẫn báo
    if (kind === 'DEVICE_DISCONNECTED' || kind === 'OFFLINE' || kind === 'BIN_FULL' || kind === 'DOOR_OPEN' || kind === 'WINDOW_OPEN' || kind === 'HELD_OPEN' || kind === 'GAS_WARNING') {
      return {
        shouldAlert: false,
        severity: 'info',
        suppressed: true,
        reason: 'SLEEP_QUIET_HOURS'
      };
    }
    return {
      shouldAlert: true,
      severity: defaultSeverity,
      suppressed: false,
      reason: 'SLEEP_SECURITY_ACTIVE'
    };
  }

  return {
    shouldAlert: true,
    severity: defaultSeverity,
    suppressed: false,
    reason: 'DEFAULT'
  };
}

/**
 * Giải thích lý do nhận cảnh báo theo quy tắc và chế độ hiện tại
 */
export function explainAlertReason(alertType, currentMode) {
  const isEmergency = ['gas', 'power', 'tamper', 'forcedOpen', 'GAS_DANGER', 'FORCED_OPEN', 'TAMPER'].includes(alertType);

  if (isEmergency) {
    return {
      alertType,
      currentMode,
      isEmergency: true,
      explanation: 'Đây là cảnh báo an toàn khẩn cấp (Gas/Chập điện/Cạy cửa). Quy tắc hệ thống bắt buộc phát thông báo ưu tiên cao nhất ngay lập tức trong mọi chế độ sinh hoạt để bảo vệ tính mạng.',
      ruleApplied: 'QUY_TAC_KHAN_CAP_KHONG_THE_TAT_TIENG'
    };
  }

  if (currentMode === 'AWAY') {
    return {
      alertType,
      currentMode,
      isEmergency: false,
      explanation: 'Nhà đang ở chế độ "Đi vắng". Mọi phát hiện chuyển động hoặc cửa mở đều được nâng lên mức cảnh báo ưu tiên cao.',
      ruleApplied: 'QUY_TAC_DI_VANG_UU_TIEN_AN_NINH'
    };
  }

  if (currentMode === 'SLEEP') {
    return {
      alertType,
      currentMode,
      isEmergency: false,
      explanation: 'Nhà đang ở chế độ "Đang ngủ". Các thông báo không quan trọng được giữ yên lặng; cảnh báo an ninh, gas, chập điện luôn thông báo ngay.',
      ruleApplied: 'QUY_TAC_BAN_DEM_GIU_YEN_LANG'
    };
  }

  return {
    alertType,
    currentMode,
    isEmergency: false,
    explanation: 'Nhà đang ở chế độ "Ở nhà". Sự kiện sinh hoạt bình thường được ghi nhận theo ngưỡng tiêu chuẩn đã cấu hình.',
    ruleApplied: 'QUY_TAC_O_NHA_TIEU_CHUAN'
  };
}
