import mongoose from 'mongoose';

export const MAINTENANCE_STATUSES = Object.freeze([
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
]);

export const MAINTENANCE_SCOPES = Object.freeze([
  'liveTelemetry',
  'history',
  'privacySummary'
]);

const maintenanceRecordSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      index: true
    },
    ownerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    // Epoch sở hữu của thiết bị tại thời điểm tạo phiếu. Phiếu chỉ còn hiệu lực khi
    // thiết bị vẫn cùng chủ sở hữu và cùng epoch (đổi chủ/gỡ thiết bị => phiếu hết hiệu lực).
    ownershipEpoch: {
      type: Number,
      default: null
    },
    technicianUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    technicianName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    technicianEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 255,
      default: null
    },
    issueDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    allowedScopes: {
      type: [String],
      enum: MAINTENANCE_SCOPES,
      default: () => ['liveTelemetry', 'history', 'privacySummary']
    },
    status: {
      type: String,
      enum: MAINTENANCE_STATUSES,
      default: 'SCHEDULED',
      required: true
    },
    scheduledStart: {
      type: Date,
      default: Date.now
    },
    scheduledEnd: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      default: null
    },
    technicianNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null
    },
    // Đánh giá của chủ sở hữu sau bảo trì
    ownerResolved: {
      type: Boolean,
      default: null
    },
    ownerResolutionNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null
    },
    resolvedAt: {
      type: Date,
      default: null
    }
  },
  {
    collection: 'maintenance_records',
    timestamps: true
  }
);

maintenanceRecordSchema.index({ deviceId: 1, status: 1 });
maintenanceRecordSchema.index({ technicianUserId: 1, expiresAt: 1 });

export const MAINTENANCE_MAX_DURATION_HOURS = 168;
export const OPEN_MAINTENANCE_STATUSES = Object.freeze(['SCHEDULED', 'IN_PROGRESS']);

export default mongoose.model('MaintenanceRecord', maintenanceRecordSchema);
