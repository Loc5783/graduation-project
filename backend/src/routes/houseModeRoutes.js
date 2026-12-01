import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import {
  getHouseMode,
  updateHouseMode,
  explainAlertReason
} from '../services/houseModeService.js';

export function createHouseModeRouter({ auth = requireAuth } = {}) {
  const router = Router();
  router.use(auth);

  router.get('/', async (req, res, next) => {
    try {
      const data = await getHouseMode(req.user._id);
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/', verifyOrigin, requireJsonContentType, async (req, res, next) => {
    try {
      const { mode } = req.body || {};
      if (!mode || typeof mode !== 'string') {
        return res.status(400).json({
          success: false,
          code: 'INVALID_BODY',
          message: 'Vui lòng cung cấp chế độ hợp lệ (HOME, AWAY, SLEEP).'
        });
      }

      const updated = await updateHouseMode(req.user._id, mode.toUpperCase());
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data: updated });
    } catch (error) {
      if (error.statusCode === 403 || error.message.includes('FORBIDDEN')) {
        return res.status(403).json({
          success: false,
          code: 'FORBIDDEN',
          message: 'Người chỉ xem không có quyền thay đổi chế độ nhà của chủ thiết bị.'
        });
      }
      if (error.message === 'INVALID_HOUSE_MODE') {
        return res.status(400).json({
          success: false,
          code: 'INVALID_MODE',
          message: 'Chế độ không hợp lệ. Chọn HOME, AWAY hoặc SLEEP.'
        });
      }
      return next(error);
    }
  });

  router.get('/explain-alert', async (req, res, next) => {
    try {
      const alertType = req.query.alertType || 'general';
      const houseModeInfo = await getHouseMode(req.user._id);
      const explanation = explainAlertReason(alertType, houseModeInfo.currentMode);
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data: explanation });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export const houseModeRoutes = createHouseModeRouter();
export default houseModeRoutes;
