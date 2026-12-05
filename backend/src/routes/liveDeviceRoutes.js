import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import { getAccessibleDeviceIds, getDeviceAccess } from '../services/deviceAccess.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import { createLiveDeviceController } from '../controllers/liveDeviceController.js';
import { createDeviceCommandController } from '../controllers/deviceCommandController.js';

export { LIVE_DEVICE_FIELDS, normalizeLiveDevices } from '../adapters/iotGatewayAdapter.js';

export function createLiveDeviceRouter({
  fetchImpl = globalThis.fetch,
  gatewayUrl = process.env.IOT_GATEWAY_URL || 'http://127.0.0.1:8001',
  auth = requireAuth,
  deviceAccessService = { getAccessibleDeviceIds, getDeviceAccess },
  gatewayAdapter,
  deviceHub = null,
  recordActivity
} = {}) {
  const router = Router();
  const controller = createLiveDeviceController({
    fetchImpl,
    gatewayUrl,
    deviceAccessService,
    ...(gatewayAdapter ? { gatewayAdapter } : {})
  });

  router.get('/', auth, controller.listLiveDevices);
  router.get('/speaker-history', auth, controller.getSpeakerHistory);

  const commands = createDeviceCommandController({ deviceHub, deviceAccessService, ...(recordActivity ? { recordActivity } : {}) });
  router.post('/:deviceId/command', auth, verifyOrigin, requireJsonContentType, commands.sendCommand);

  return router;
}
