import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String,
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  purpose: { type: String, enum: ['login', 'reset', 'enable', 'disable'], required: true },
  hash: { type: String, required: true },
  authVersion: { type: Number, required: true },
  attempts: { type: Number, default: 0 },
  remember: { type: Boolean, default: false },
  expiresAt: { type: Date, required: true }
});
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.model('SecurityChallenge', schema);
