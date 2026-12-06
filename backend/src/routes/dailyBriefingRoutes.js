import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import { generateDailyBriefing } from '../services/dailyBriefingService.js';

export function createDailyBriefingRouter({ auth = requireAuth, deviceHub } = {}) {
  const router = Router();
  router.use(auth);

  router.get('/', async (req, res, next) => {
    try {
      const data = await generateDailyBriefing(req.user._id, new Date(), { deviceHub });
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export const dailyBriefingRoutes = createDailyBriefingRouter();
export default dailyBriefingRoutes;
