import { verifyLogin, forgotPassword, resetPassword, recordUserActivity } from '../controllers/securityController.js';
import { accountRateLimit } from '../middleware/accountRateLimit.js';
import express from 'express';
import { register, login, me, logout, verifyRegistrationEmail, resendRegistrationCode, cancelRegistration } from '../controllers/authController.js';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import authRateLimiter from '../middleware/rateLimiter.js';
import requireJsonContentType from '../middleware/validateContentType.js';

/**
 * Khởi tạo Auth Router với các middleware bảo mật tương ứng
 */
export function createAuthRouter(options = {}) {
  const router = express.Router();
  const originMiddleware = options.verifyOrigin || verifyOrigin;
  const limiterMiddleware = options.rateLimiter || authRateLimiter;
  const jsonMiddleware = options.requireJsonContentType || requireJsonContentType;

  // Đăng ký tài khoản mới: kiểm tra nguồn, bắt buộc JSON, giới hạn tần suất
  router.post('/register', originMiddleware, jsonMiddleware, limiterMiddleware, register);
  router.post('/verify-email', originMiddleware, jsonMiddleware, limiterMiddleware, verifyRegistrationEmail);
  router.post('/resend-verification', originMiddleware, jsonMiddleware, limiterMiddleware, resendRegistrationCode);
  router.post('/cancel-registration', originMiddleware, jsonMiddleware, limiterMiddleware, cancelRegistration);

  // Đăng nhập: kiểm tra nguồn, bắt buộc JSON, giới hạn tần suất
  router.post('/login', originMiddleware, jsonMiddleware, limiterMiddleware, accountRateLimit, login);

  // Lấy thông tin tài khoản: yêu cầu session đăng nhập hợp lệ
  router.get('/me', requireAuth, me);

  // Đăng xuất: kiểm tra nguồn gửi yêu cầu và bắt buộc JSON
  router.post('/logout', originMiddleware, jsonMiddleware, logout);

  router.post('/verify-login', originMiddleware, jsonMiddleware, limiterMiddleware, verifyLogin);
  router.post('/forgot-password', originMiddleware, jsonMiddleware, limiterMiddleware, accountRateLimit, forgotPassword);
  router.post('/reset-password', originMiddleware, jsonMiddleware, limiterMiddleware, resetPassword);
  router.post('/activity', requireAuth, originMiddleware, jsonMiddleware, recordUserActivity);
  return router;
}

export const authRoutes = createAuthRouter();
export default authRoutes;
