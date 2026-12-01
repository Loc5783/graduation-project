import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import { createAuthRateLimiter } from '../middleware/rateLimiter.js';
import {
  addMyDeviceShare,
  claimMyDevice,
  getMyDevice,
  getMyDeviceActivity,
  getMyDevicePrivacySummary,
  listMyDeviceShares,
  listMyDevices,
  patchMyDeviceCollection,
  removeMyDeviceShare,
  renameMyDevice,
  unclaimMyDevice
} from '../controllers/myDeviceController.js';

const claimLimiter = createAuthRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 });

export function createMyDeviceRouter({ auth = requireAuth, limiter = claimLimiter } = {}) {
  const router = Router();
  router.use(auth);

  router.get('/', listMyDevices);
  router.post('/claim', verifyOrigin, requireJsonContentType, limiter, claimMyDevice);
  router.get('/:deviceId', getMyDevice);
  router.get('/:deviceId/privacy-summary', getMyDevicePrivacySummary);
  router.get('/:deviceId/activity', getMyDeviceActivity);
  router.patch('/:deviceId/collection', verifyOrigin, requireJsonContentType, patchMyDeviceCollection);
  router.get('/:deviceId/shares', listMyDeviceShares);
  router.post('/:deviceId/shares', verifyOrigin, requireJsonContentType, addMyDeviceShare);
  router.delete('/:deviceId/shares/:userId', verifyOrigin, removeMyDeviceShare);
  router.patch('/:deviceId', verifyOrigin, requireJsonContentType, renameMyDevice);
  router.post('/:deviceId/unclaim', verifyOrigin, unclaimMyDevice);

  return router;
}
