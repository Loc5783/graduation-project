import crypto from 'crypto';
import mongoose from 'mongoose';

const schema = new mongoose.Schema({ _id: String, count: Number, expiresAt: Date });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthAttempt = mongoose.model('AuthAttempt', schema);

// Shared fixed-window account budget. IP limiter remains a separate outer layer.
export async function accountRateLimit(req, res, next) {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || email.length > 255) return next();
    const windowMs = 15 * 60000;
    const bucket = Math.floor(Date.now() / windowMs);
    const key = crypto.createHash('sha256').update(`${req.path}:${email}:${bucket}`).digest('hex');
    let record;
    try {
      record = await AuthAttempt.findOneAndUpdate({ _id: key }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) } }, { upsert: true, returnDocument: 'after' });
    } catch (error) {
      if (error.code !== 11000) throw error;
      record = await AuthAttempt.findOneAndUpdate({ _id: key }, { $inc: { count: 1 } }, { returnDocument: 'after' });
    }
    if (record.count > 15) {
      res.set('Retry-After', String(Math.ceil(((bucket + 1) * windowMs - Date.now()) / 1000)));
      return res.status(429).json({ success: false, code: 'TOO_MANY_REQUESTS', message: 'Vui lòng thử lại sau ít phút.' });
    }
    next();
  } catch (error) { next(error); }
}
