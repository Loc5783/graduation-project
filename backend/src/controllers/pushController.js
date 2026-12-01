import {
  registerPushInstallation,
  unregisterPushInstallation,
  sendPushToUsers
} from '../services/pushNotificationService.js';
import PushInstallation from '../models/PushInstallation.js';
import Incident from '../models/Incident.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import { recordActivity } from '../services/activityLog.js';
import { getIncidentsForUser, resolveIncident } from '../services/alertIncidentManager.js';
import { extractClientIp, maskIp } from '../utils/ipMasking.js';

export async function registerInstallation(req, res) {
  try {
    const {
      installationId,
      pushToken,
      tokenType,
      platform,
      appVersion,
      deviceName
    } = req.body || {};

    if (!installationId || !pushToken) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu installationId hoặc pushToken.'
      });
    }

    if (tokenType && tokenType !== 'expo') {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_TOKEN_TYPE',
        message: 'Hệ thống hiện tại chỉ chấp nhận Expo Push Token (tokenType=expo).'
      });
    }

    await registerPushInstallation({
      userId: req.user._id,
      installationId,
      pushToken,
      tokenType,
      platform,
      appVersion,
      deviceName
    });

    return res.status(201).json({
      success: true,
      message: 'Đăng ký nhận thông báo đẩy thành công.'
    });
  } catch (err) {
    if (err.message === 'UNSUPPORTED_TOKEN_TYPE') {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_TOKEN_TYPE',
        message: 'Hệ thống hiện tại chỉ chấp nhận Expo Push Token (tokenType=expo).'
      });
    }
    if (err.message === 'INVALID_PUSH_TOKEN_FORMAT') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_TOKEN_FORMAT',
        message: 'Định dạng Push Token không hợp lệ.'
      });
    }
    console.error('[Push Router] Đăng ký thất bại:', err?.message);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi đăng ký thiết bị nhận thông báo.'
    });
  }
}

export async function unregisterInstallation(req, res) {
  try {
    const { installationId } = req.params;
    await unregisterPushInstallation({
      userId: req.user._id,
      installationId
    });

    return res.json({
      success: true,
      message: 'Hủy đăng ký thiết bị nhận thông báo thành công.'
    });
  } catch (err) {
    console.error('[Push Router] Hủy đăng ký thất bại:', err?.message);
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi hủy đăng ký thiết bị.'
    });
  }
}

export async function getPushStatus(req, res) {
  try {
    const installations = await PushInstallation.find({
      userId: req.user._id,
      enabled: true
    }).select('installationId platform deviceName appVersion lastSeenAt').lean();

    return res.json({
      success: true,
      hasActivePush: installations.length > 0,
      deviceCount: installations.length,
      devices: installations.map(inst => ({
        installationId: inst.installationId,
        platform: inst.platform,
        deviceName: inst.deviceName,
        appVersion: inst.appVersion,
        lastSeenAt: inst.lastSeenAt
      }))
    });
  } catch (err) {
    console.error('[Push Router] Lấy trạng thái thất bại:', err?.message);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ.' });
  }
}

export async function sendTestPush(req, res) {
  try {
    const pushResult = await sendPushToUsers({
      userIds: [req.user._id],
      title: '🔔 [Thử nghiệm] Cảnh báo An toàn Smart Home',
      body: 'Hệ thống xác nhận điện thoại của bạn nhận thông báo đẩy thành công!',
      data: {
        test: true,
        screen: 'Alerts',
        sentAt: new Date().toISOString()
      },
      channelId: 'critical-alerts',
      priority: 'high'
    });

    return res.json({
      success: true,
      message: pushResult.sentCount > 0
        ? `Đã gửi thông báo tới ${pushResult.sentCount} thiết bị đăng ký.`
        : 'Tài khoản chưa có thiết bị nào đang kích hoạt nhận push.',
      sentCount: pushResult.sentCount,
      tickets: pushResult.tickets || []
    });
  } catch (err) {
    console.error('[Push Router] Thử nghiệm thất bại:', err?.message);
    return res.status(500).json({
      success: false,
      message: 'Lỗi khi gửi thông báo thử nghiệm.'
    });
  }
}

export async function listUserIncidents(req, res) {
  try {
    const incidents = await getIncidentsForUser(req.user._id);
    return res.json({
      success: true,
      data: incidents
    });
  } catch (err) {
    console.error('[Push Router] Lấy danh sách sự cố thất bại:', err?.message);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ.' });
  }
}

export async function resolveUserIncident(req, res) {
  try {
    const { incidentId } = req.params;
    const incident = await Incident.findOne({ incidentId });
    if (!incident) {
      return res.status(404).json({
        success: false,
        code: 'INCIDENT_NOT_FOUND',
        message: 'Không tìm thấy sự cố này.'
      });
    }

    const device = await RegisteredDevice.findOne({ deviceId: incident.deviceId });
    if (!device) {
      return res.status(404).json({
        success: false,
        code: 'DEVICE_NOT_FOUND',
        message: 'Không tìm thấy thiết bị liên kết với sự cố.'
      });
    }

    const currentOwnerId = device.ownerUserId ? String(device.ownerUserId) : null;
    const userId = String(req.user._id);

    if (!currentOwnerId || currentOwnerId !== userId) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_OWNER_REQUIRED',
        message: 'Chỉ chủ sở hữu hiện tại của thiết bị mới có quyền đánh dấu xử lý sự cố.'
      });
    }

    const incidentEpoch = incident.ownershipEpoch;
    if (incidentEpoch === undefined || incidentEpoch === null || typeof incidentEpoch !== 'number' || Number.isNaN(incidentEpoch)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_INVALID_EPOCH',
        message: 'Sự cố không có thông tin epoch hợp lệ (legacy incident). Không thể xử lý theo quy định bảo mật fail-closed.'
      });
    }

    const deviceEpoch = typeof device.ownershipEpoch === 'number' ? device.ownershipEpoch : 0;
    if (Number(incidentEpoch) !== Number(deviceEpoch)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_OWNERSHIP_EXPIRED',
        message: 'Quyền sở hữu thiết bị đã thay đổi kể từ khi sự cố phát sinh.'
      });
    }

    if (incident.state === 'RESOLVED') {
      return res.status(200).json({
        success: true,
        code: 'ALREADY_RESOLVED',
        message: 'Sự cố này đã được đánh dấu giải quyết trước đó.',
        data: incident
      });
    }

    const resolveResult = await resolveIncident({
      incidentId: incident.incidentId,
      deviceId: incident.deviceId,
      type: incident.type,
      actorUserId: req.user._id,
      expectedOwnershipEpoch: deviceEpoch,
      resolveTitle: 'Người dùng đã xử lý sự cố',
      resolveMessage: `Sự cố ${incident.incidentId} đã được đánh dấu giải quyết bởi chủ thiết bị.`
    });

    if (!resolveResult.resolved) {
      if (resolveResult.code === 'ALREADY_RESOLVED') {
        return res.status(200).json({
          success: true,
          code: 'ALREADY_RESOLVED',
          message: resolveResult.reason || 'Sự cố này đã được đánh dấu giải quyết trước đó.',
          data: resolveResult.incident || incident
        });
      }
      if (resolveResult.code === 'INCIDENT_NOT_FOUND' || resolveResult.code === 'DEVICE_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          code: resolveResult.code,
          message: resolveResult.reason
        });
      }
      if (
        resolveResult.code === 'FORBIDDEN_OWNER_REQUIRED' ||
        resolveResult.code === 'FORBIDDEN_OWNERSHIP_EXPIRED' ||
        resolveResult.code === 'FORBIDDEN_INVALID_EPOCH'
      ) {
        return res.status(403).json({
          success: false,
          code: resolveResult.code,
          message: resolveResult.reason
        });
      }
      return res.status(409).json({
        success: false,
        code: resolveResult.code || 'RESOLVE_FAILED',
        message: resolveResult.reason || 'Không thể giải quyết sự cố.'
      });
    }

    const clientIp = extractClientIp(req);
    const ipMasked = maskIp(clientIp);

    await recordActivity({
      action: 'INCIDENT_RESOLVED',
      actorId: req.user._id,
      ownerId: req.user._id,
      deviceId: incident.deviceId,
      detail: `Đã xử lý sự cố ${incident.incidentId} (${incident.type})`,
      deviceLabel: req.headers?.['user-agent']?.slice(0, 100) || 'Web Dashboard',
      ipMasked
    });

    return res.json({
      success: true,
      message: 'Đã đánh dấu xử lý sự cố thành công.'
    });
  } catch (err) {
    console.error('[Push Router] Đánh dấu xử lý sự cố thất bại:', err?.message);
    return res.status(500).json({ success: false, message: 'Lỗi khi xử lý sự cố.' });
  }
}
