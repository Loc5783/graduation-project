import mongoose from 'mongoose';

const anomalyFeedbackSchema = new mongoose.Schema(
  {
    anomalyId: {
      type: String,
      required: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    deviceId: {
      type: String,
      required: true
    },
    feedback: {
      type: String,
      enum: ['HELPFUL', 'NOT_HELPFUL'],
      required: true
    },
    notes: {
      type: String,
      maxlength: 300,
      default: null
    }
  },
  {
    collection: 'anomaly_feedbacks',
    timestamps: true
  }
);

anomalyFeedbackSchema.index({ anomalyId: 1, userId: 1 }, { unique: true });

export default mongoose.model('AnomalyFeedback', anomalyFeedbackSchema);
