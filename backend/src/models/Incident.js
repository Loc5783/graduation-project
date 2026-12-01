import mongoose from 'mongoose';

/**
 * Schema quản lý Sự cố Cảnh báo Hệ thống (Incident Model)
 *
 * Hợp đồng dữ liệu chung cho Web và Mobile:
 * - incidentId: Mã sự cố duy nhất (ví dụ: INC-20261119-DEVICE-GAS-1)
 * - deviceId: Mã thiết bị phát sinh sự cố
 * - type: Loại sự cố (GAS_LEAK, BURGLARY, DEVICE_OFFLINE, ANOMALY, etc.)
 * - severity: Mức độ nghiêm trọng (info, warning, urgent, critical)
 * - state: Trạng thái vòng đời sự cố ('OPEN' | 'RESOLVED')
 * - openedAt, updatedAt, resolvedAt: Mốc thời gian
 * - messageCode, title, message: Nội dung hiển thị đồng bộ
 * - metadata: Dữ liệu đo lường đã làm sạch (không có mật khẩu/token)
 */
const incidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    deviceId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    ownershipEpoch: {
      type: Number,
      required: true,
      index: true
    },
    type: {
      type: String,
      required: true,
      trim: true
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'urgent', 'critical'],
      required: true,
      default: 'warning'
    },
    state: {
      type: String,
      enum: ['OPEN', 'RESOLVED'],
      default: 'OPEN',
      index: true
    },
    openedAt: {
      type: Date,
      default: Date.now,
      index: true
    },
    updatedAt: {
      type: Date,
      default: Date.now
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    messageCode: {
      type: String,
      required: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({})
    },
    lastPushSentAt: {
      type: Date,
      default: null
    },
    pushCount: {
      type: Number,
      default: 0
    },
    lastEmailSentAt: {
      type: Date,
      default: null
    },
    emailMessageId: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'incidents'
  }
);

// Chỉ mục tìm nhanh sự cố đang mở của thiết bị theo phiên sở hữu (ownershipEpoch)
incidentSchema.index({ deviceId: 1, type: 1, state: 1, ownershipEpoch: 1 });
incidentSchema.index({ state: 1, openedAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
export default Incident;
