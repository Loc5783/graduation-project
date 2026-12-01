import express from 'express';
import {
  getPushStatus,
  listUserIncidents,
  registerInstallation,
  resolveUserIncident,
  sendTestPush,
  unregisterInstallation
} from '../controllers/pushController.js';

export function createPushRouter(options = {}) {
  const router = express.Router();
  const requireAuth = options.requireAuth || ((req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Yêu cầu đăng nhập.' });
    }
    next();
  });

  router.post('/installations', requireAuth, registerInstallation);
  router.delete('/installations/:installationId', requireAuth, unregisterInstallation);
  router.get('/status', requireAuth, getPushStatus);
  router.post('/test', requireAuth, sendTestPush);
  router.get('/incidents', requireAuth, listUserIncidents);
  router.post('/incidents/:incidentId/resolve', requireAuth, resolveUserIncident);

  return router;
}

export default createPushRouter;
