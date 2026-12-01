import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { issueChallenge, consumeChallenge } from '../services/securityChallenge.js';
import { idleTimeoutMs, requiredTwoFactor, versionFilter } from '../services/securityPolicy.js';
import { completeLogin } from './authController.js';

const invalid = res => res.status(400).json({ success: false, code: 'INVALID_SECURITY_CODE', message: 'Mã không hợp lệ, hết hạn hoặc đã được sử dụng.' });

export async function verifyLogin(req, res, next) {
  try {
    const challenge = await consumeChallenge(req.body?.challengeId, req.body?.code, 'login');
    if (!challenge) return invalid(res);
    const user = await User.findOne({ _id: challenge.userId, ...versionFilter(challenge.authVersion), isLocked: { $ne: true } });
    if (!user || (user.emailVerificationRequired && !user.emailVerifiedAt)) return invalid(res);
    return completeLogin(req, res, next, user, challenge.remember, true);
  } catch (error) { next(error); }
}

export async function forgotPassword(req, res, next) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) return res.status(400).json({ success: false, message: 'Email không hợp lệ.' });
    let data = { challengeId: crypto.randomBytes(32).toString('hex'), expiresIn: 600 };
    const user = await User.findOne({ email });
    if (user && !user.isLocked && (!user.emailVerificationRequired || user.emailVerifiedAt)) {
      try { data = await issueChallenge(user, 'reset'); }
      catch { /* Keep account existence and SMTP delivery private. */ }
    }
    return res.json({ success: true, message: 'Nếu tài khoản hợp lệ, mã khôi phục sẽ được gửi đến email.', data });
  } catch (error) { next(error); }
}

export async function resetPassword(req, res, next) {
  try {
    const password = req.body?.newPassword;
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ success: false, message: 'Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte.' });
    const challenge = await consumeChallenge(req.body?.challengeId, req.body?.code, 'reset');
    if (!challenge) return invalid(res);
    const passwordHash = await bcrypt.hash(password, 12);
    // Version and password change together; all old sessions/challenges immediately become invalid.
    const user = await User.findOneAndUpdate({ _id: challenge.userId, ...versionFilter(challenge.authVersion), isLocked: { $ne: true } },
      { $set: { passwordHash, authVersion: challenge.authVersion + 1 } });
    if (!user) return invalid(res);
    return res.json({ success: true, message: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.' });
  } catch (error) { next(error); }
}

export function securityStatus(req, res) {
  res.json({ success: true, data: { twoFactorEnabled: requiredTwoFactor() || Boolean(req.user.twoFactorEnabled),
    twoFactorRequired: requiredTwoFactor(), idleTimeoutMs: idleTimeoutMs(), lastActivityAt: req.session.lastUserActivityAt } });
}

export async function requestTwoFactorChange(req, res, next) {
  try {
    const { enabled, password } = req.body || {};
    if (typeof enabled !== 'boolean' || typeof password !== 'string' || Buffer.byteLength(password) > 72) return res.status(400).json({ success: false, message: 'Thông tin không hợp lệ.' });
    if (!enabled && requiredTwoFactor()) return res.status(403).json({ success: false, message: 'Hệ thống yêu cầu xác thực hai bước.' });
    if (!await bcrypt.compare(password, req.user.passwordHash)) return res.status(401).json({ success: false, code: 'INVALID_CREDENTIALS', message: 'Mật khẩu không chính xác.' });
    const data = await issueChallenge(req.user, enabled ? 'enable' : 'disable');
    return res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function confirmTwoFactorChange(req, res, next) {
  try {
    const enabled = req.body?.enabled;
    if (typeof enabled !== 'boolean' || (!enabled && requiredTwoFactor())) return res.status(403).json({ success: false });
    const challenge = await consumeChallenge(req.body?.challengeId, req.body?.code, enabled ? 'enable' : 'disable', req.user._id);
    if (!challenge) return invalid(res);
    const updated = await User.findOneAndUpdate({ _id: req.user._id, ...versionFilter(challenge.authVersion) },
      { $set: { twoFactorEnabled: enabled, emailVerifiedAt: new Date(), authVersion: challenge.authVersion + 1 } });
    if (!updated) return invalid(res);
    await new Promise((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
    return res.json({ success: true, data: { requiresLogin: true } });
  } catch (error) { next(error); }
}

export function recordUserActivity(req, res, next) {
  req.session.lastUserActivityAt = Date.now();
  req.session.save(error => error ? next(error) : res.json({ success: true, data: { lastActivityAt: req.session.lastUserActivityAt, idleTimeoutMs: idleTimeoutMs() } }));
}
