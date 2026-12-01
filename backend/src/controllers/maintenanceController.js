import {
  createDeviceMaintenance,
  listDeviceMaintenance,
  resolveMaintenanceRecord,
  updateMaintenanceStatus
} from '../services/maintenanceService.js';

function sendResult(res, result) {
  if (result.ok) {
    res.set('Cache-Control', 'no-store, private');
    return res.status(result.statusCode || 200).json({ success: true, data: result.data });
  }
  return res.status(result.statusCode || 400).json({
    success: false,
    code: result.code,
    message: result.message
  });
}

export async function listMaintenance(req, res, next) {
  try {
    const result = await listDeviceMaintenance(req.user._id, req.params.deviceId);
    return sendResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function createMaintenance(req, res, next) {
  try {
    const result = await createDeviceMaintenance(req.user._id, req.params.deviceId, req.body);
    return sendResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function patchMaintenanceStatus(req, res, next) {
  try {
    const result = await updateMaintenanceStatus(req.user._id, req.params.deviceId, req.params.id, req.body);
    return sendResult(res, result);
  } catch (error) {
    return next(error);
  }
}

export async function resolveMaintenance(req, res, next) {
  try {
    const result = await resolveMaintenanceRecord(req.user._id, req.params.deviceId, req.params.id, req.body);
    return sendResult(res, result);
  } catch (error) {
    return next(error);
  }
}
