import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import { isEmailConfigured, sendEmail } from '../services/emailService.js';
import { submitSupportRequest } from '../services/supportService.js';

export function createSupportRouter({
  auth = requireAuth,
  csrf = verifyOrigin,
  supportToEmail = process.env.SUPPORT_TO_EMAIL || 'locaz5783@gmail.com',
  sendEmailImpl = sendEmail,
  isConfiguredImpl = isEmailConfigured
} = {}) {
  const router = Router();

  const supportLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { default: false },
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        code: 'TOO_MANY_REQUESTS',
        message: 'Bạn đã gửi nhiều yêu cầu hỗ trợ trong thời gian ngắn. Vui lòng đợi 15 phút.'
      });
    }
  });

  router.post('/requests', auth, csrf, requireJsonContentType, supportLimiter, async (req, res, next) => {
    res.set('Cache-Control', 'no-store, private');
    try {
      const result = await submitSupportRequest({
        user: req.user,
        payload: req.body || {},
        supportToEmail,
        emailAdapter: { sendEmail: sendEmailImpl, isConfigured: isConfiguredImpl }
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({
          success: false,
          code: result.code,
          message: result.message,
          ...(result.data ? { data: result.data } : {})
        });
      }

      return res.status(result.statusCode || 200).json({
        success: true,
        data: result.data
      });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export default createSupportRouter();
