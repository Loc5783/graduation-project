import mongoose from 'mongoose';

const supportRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    fullName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: ''
    },
    replyEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 150
    },
    topic: {
      type: String,
      required: true,
      enum: ['account', 'device', 'alerts', 'privacy', 'sharing', 'bug', 'other'],
      default: 'other'
    },
    topicLabel: {
      type: String,
      trim: true,
      default: ''
    },
    title: {
      type: String,
      trim: true,
      maxlength: 200,
      default: ''
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'urgent', 'high'],
      default: 'medium'
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 3000
    },
    diagnostics: {
      appVersion: { type: String, default: null },
      platform: { type: String, default: null },
      serverUrlMasked: { type: String, default: null },
      errorType: { type: String, default: null }
    },
    recipientEmail: {
      type: String,
      default: 'locaz5783@gmail.com'
    },
    messageId: {
      type: String,
      default: null
    },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED_CONFIG', 'FAILED_SEND'],
      default: 'PENDING'
    },
    sendError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

export default mongoose.model('SupportRequest', supportRequestSchema);
