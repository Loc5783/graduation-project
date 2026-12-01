import express from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import {
  getPushStatus,
  listUserIncidents,
  registerInstallation,
  resolveUserIncident,
  sendTestPush,
  unregisterInstallation
} from '../controllers/pushController.js';

/**
 * Router thông báo đẩy & sự cố.
 * Mặc định dùng middleware xác thực phiên thật (requireAuth) và kiểm tra Origin/Referer (verifyOrigin)
 * cho mọi thao tác thay đổi trạng thái. Test có thể thay thế qua options.requireAuth / options.csrf.
 */
export function createPushRouter(options = {}) {
  const router = express.Router();
  const auth = options.requireAuth || requireAuth;
  const csrf = options.csrf || verifyOrigin;

  router.post('/installations', auth, csrf, registerInstallation);
  router.delete('/installations/:installationId', auth, csrf, unregisterInstallation);
  router.get('/status', auth, getPushStatus);
  router.post('/test', auth, csrf, sendTestPush);
  router.get('/incidents', auth, listUserIncidents);
  router.post('/incidents/:incidentId/resolve', auth, csrf, resolveUserIncident);

  return router;
}

export default createPushRouter;
