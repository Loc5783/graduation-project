import {
  claimDeviceForUser,
  getDeviceActivityForOwner,
  getDeviceDetailsForUser,
  getDevicePrivacySummaryForUser,
  listDeviceSharesForOwner,
  listUserDevices,
  renameDeviceForOwner,
  revokeDeviceShareForUser,
  shareDeviceWithUser,
  unclaimDeviceForOwner,
  updateDeviceCollectionSetting
} from '../services/myDeviceService.js';

function sendServiceResult(res, result, { noStore = false } = {}) {
  if (noStore && result.ok) {
    res.set('Cache-Control', 'no-store, private');
  }
  if (!result.ok) {
    return res.status(result.statusCode).json({
      success: false,
      code: result.code,
      ...(result.message ? { message: result.message } : {})
    });
  }
  return res.status(result.statusCode || 200).json({ success: true, data: result.data });
}

export async function listMyDevices(req, res, next) {
  try {
    const devices = await listUserDevices(req.user._id);
    res.set('Cache-Control', 'no-store, private');
    return res.json({ success: true, data: { devices } });
  } catch (error) {
    return next(error);
  }
}

export async function claimMyDevice(req, res, next) {
  try {
    const result = await claimDeviceForUser(req.user._id, req.body);
    return sendServiceResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function getMyDevice(req, res, next) {
  try {
    const result = await getDeviceDetailsForUser(req.user._id, req.params.deviceId);
    return sendServiceResult(res, result, { noStore: true });
  } catch (error) {
    return next(error);
  }
}

export async function getMyDevicePrivacySummary(req, res, next) {
  try {
    const result = await getDevicePrivacySummaryForUser(req.user._id, req.params.deviceId);
    return sendServiceResult(res, result, { noStore: true });
  } catch (error) {
    return next(error);
  }
}

export async function getMyDeviceActivity(req, res, next) {
  try {
    const result = await getDeviceActivityForOwner(req.user._id, req.params.deviceId);
    return sendServiceResult(res, result, { noStore: true });
  } catch (error) {
    return next(error);
  }
}

export async function patchMyDeviceCollection(req, res, next) {
  try {
    const result = await updateDeviceCollectionSetting(req.user._id, req.params.deviceId, req.body);
    return sendServiceResult(res, result, { noStore: true });
  } catch (error) {
    return next(error);
  }
}

export async function listMyDeviceShares(req, res, next) {
  try {
    const result = await listDeviceSharesForOwner(req.user._id, req.params.deviceId);
    return sendServiceResult(res, result, { noStore: true });
  } catch (error) {
    return next(error);
  }
}

export async function addMyDeviceShare(req, res, next) {
  try {
    const result = await shareDeviceWithUser(req.user._id, req.params.deviceId, req.body);
    return sendServiceResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function removeMyDeviceShare(req, res, next) {
  try {
    const result = await revokeDeviceShareForUser(req.user._id, req.params.deviceId, req.params.userId);
    return sendServiceResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function renameMyDevice(req, res, next) {
  try {
    const result = await renameDeviceForOwner(req.user._id, req.params.deviceId, req.body);
    return sendServiceResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function unclaimMyDevice(req, res, next) {
  try {
    const result = await unclaimDeviceForOwner(req.user._id, req.params.deviceId);
    return sendServiceResult(res, result);
  } catch (error) {
    return next(error);
  }
}
