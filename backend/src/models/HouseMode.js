import mongoose from 'mongoose';

export const HOUSE_MODES = Object.freeze(['HOME', 'AWAY', 'SLEEP']);

const houseModeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    currentMode: {
      type: String,
      enum: HOUSE_MODES,
      default: 'HOME',
      required: true
    },
    rules: {
      awayDoorUrgent: { type: Boolean, default: true },
      sleepNoiseReduced: { type: Boolean, default: true }
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    collection: 'house_modes',
    timestamps: false
  }
);

export default mongoose.model('HouseMode', houseModeSchema);
