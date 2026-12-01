import crypto from 'crypto';
import SecurityChallenge from '../models/SecurityChallenge.js';
import User from '../models/User.js';
import { sendEmail, isEmailConfigured } from './emailService.js';

export function digestCode(id, code) {
  const secret = process.env.EMAIL_CODE_SECRET || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Email code secret must contain at least 32 characters');
  return crypto.createHmac('sha256', secret).update(`${id}:${code}`).digest('hex');
}

export async function issueChallenge(user, purpose, remember = false) {
  if (!isEmailConfigured()) throw Object.assign(new Error('Máy chủ chưa cấu hình email.'), { status: 503 });
  const now = new Date();
  // One cooldown across purposes; atomic across all application instances.
  const claimed = await User.findOneAndUpdate({ _id: user._id,
    $or: [{ securityCodeSentAt: null }, { securityCodeSentAt: { $lte: new Date(+now - 60000) } }]
  }, { $set: { securityCodeSentAt: now } });
  if (!claimed) throw Object.assign(new Error('Vui lòng chờ 60 giây trước khi yêu cầu mã mới.'), { status: 429 });
  const id = crypto.randomBytes(32).toString('hex');
  const code = String(crypto.randomInt(1000000)).padStart(6, '0');
  await SecurityChallenge.deleteMany({ userId: user._id, purpose });
  await SecurityChallenge.create({ _id: id, userId: user._id, purpose, remember,
    authVersion: user.authVersion || 0, hash: digestCode(id, code), expiresAt: new Date(+now + 600000) });
  try {
    await sendEmail({ to: user.email, subject: 'Mã bảo mật Smart Home',
      text: `Mã bảo mật: ${code}\nThao tác: ${purpose}\nMã hết hạn sau 10 phút. Không chia sẻ mã với bất kỳ ai.` });
  } catch (error) {
    await SecurityChallenge.deleteOne({ _id: id });
    throw error;
  }
  return { challengeId: id, expiresIn: 600 };
}

export async function consumeChallenge(id, code, purpose, userId) {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id) || typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const filter = { _id: id, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 }, ...(userId ? { userId } : {}) };
  // Reserve an attempt before comparison so parallel requests cannot exceed the budget.
  const challenge = await SecurityChallenge.findOneAndUpdate(filter, { $inc: { attempts: 1 } }, { returnDocument: 'before' });
  if (!challenge) return null;
  const expected = Buffer.from(challenge.hash, 'hex');
  const actual = Buffer.from(digestCode(id, code), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  const consumed = await SecurityChallenge.findOneAndDelete({ _id: id, hash: challenge.hash, expiresAt: { $gt: new Date() } });
  return consumed ? challenge : null;
}
