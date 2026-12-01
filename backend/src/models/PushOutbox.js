import mongoose from 'mongoose';

/**
 * Schema hàng đợi Push Outbox (PushOutbox Model)
 *
 * Đảm bảo nguyên tắc:
 * 1. Sự cố (Incident) được lưu trước trong cơ sở dữ liệu.
 * 2. Push job được tạo và xử lý bất đồng bộ (non-blocking).
 * 3. Lưu ticket ID từ /push/send và theo dõi biên nhận (receipt) từ /getReceipts.
 * 4. Xử lý DeviceNotRegistered, MessageTooBig, MessageRateExceeded.
 * 5. Retry hữu hạn có backoff, không thử lại các lỗi vĩnh viễn (permanent errors).
 */
const pushOutboxSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      default: null,
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    installationId: {
      type: String,
      required: true,
      index: true
    },
    pushToken: {
      type: String,
      required: true
    },
    payload: {
      title: { type: String, required: true },
      body: { type: String, required: true },
      data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
      channelId: { type: String, default: 'general' },
      priority: { type: String, default: 'high' },
      sound: { type: String, default: 'default' }
    },
    status: {
      type: String,
      enum: ['queued', 'ticket_ok', 'delivered', 'retrying', 'permanent_failed', 'pending', 'sent', 'failed'],
      default: 'queued',
      index: true
    },
    attempts: {
      type: Number,
      default: 0
    },
    maxAttempts: {
      type: Number,
      default: 3
    },
    nextAttemptAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    ticketId: {
      type: String,
      default: null,
      index: true
    },
    ticketStatus: {
      type: String,
      enum: ['ok', 'error', 'pending'],
      default: 'pending'
    },
    ticketSentAt: {
      type: Date,
      default: null
    },
    receiptStatus: {
      type: String,
      enum: ['ok', 'error', 'pending', 'skipped'],
      default: 'pending'
    },
    receiptAttempts: {
      type: Number,
      default: 0
    },
    maxReceiptAttempts: {
      type: Number,
      default: 5
    },
    nextReceiptCheckAt: {
      type: Date,
      default: null,
      index: true
    },
    deliveredAt: {
      type: Date,
      default: null
    },
    receiptDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    isPermanentError: {
      type: Boolean,
      default: false
    },
    lastError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'push_outbox'
  }
);

pushOutboxSchema.index({ status: 1, nextAttemptAt: 1 });
pushOutboxSchema.index({ ticketId: 1, receiptStatus: 1 });

export const PushOutbox = mongoose.model('PushOutbox', pushOutboxSchema);
export default PushOutbox;
