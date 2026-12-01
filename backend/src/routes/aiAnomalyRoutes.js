import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import {
  detectDeviceAnomalies,
  submitAnomalyFeedback
} from '../services/aiAnomalyService.js';

export function createAiAnomalyRouter({ auth = requireAuth } = {}) {
  const router = Router();
  router.use(auth);

  /**
   * Danh sách phát hiện bất thường giải thích được
   */
  router.get('/', async (req, res, next) => {
    try {
      const data = await detectDeviceAnomalies(req.user._id);
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  });

  /**
   * Người dùng đánh giá dự đoán bất thường (Hữu ích / Không hữu ích)
   */
  router.post('/:id/feedback', verifyOrigin, requireJsonContentType, async (req, res, next) => {
    try {
      const { id } = req.params;
      const { feedback, deviceId, notes } = req.body || {};

      if (!feedback || !['HELPFUL', 'NOT_HELPFUL'].includes(feedback)) {
        return res.status(400).json({
          success: false,
          code: 'INVALID_FEEDBACK',
          message: 'Feedback phải là HELPFUL hoặc NOT_HELPFUL.'
        });
      }

      const result = await submitAnomalyFeedback(
        req.user._id,
        id,
        deviceId || 'unknown',
        feedback,
        notes
      );

      res.set('Cache-Control', 'no-store, private');
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export const aiAnomalyRoutes = createAiAnomalyRouter();
export default aiAnomalyRoutes;
