import mongoose from 'mongoose';

/**
 * Schema quản lý thiết bị/ứng dụng nhận Push Notification (PushInstallation Model)
 *
 * Tiêu chí:
 * 1. Chốt một loại token duy nhất: 'expo' (Expo Push Token).
 * 2. Upsert nguyên tử theo installationId để khi đổi tài khoản trên cùng thiết bị,
 *    token được gán cho user mới và tách khỏi user cũ.
 * 3. Unique/index bảo vệ cả installationId và pushToken.
 * 4. Tự động vô hiệu hóa khi nhận lỗi DeviceNotRegistered từ push provider.
 */
const pushInstallationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    installationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true
    },
    pushToken: {
      type: String,
      required: true,
      trim: true
    },
    tokenType: {
      type: String,
      enum: ['expo'],
      default: 'expo'
    },
    platform: {
      type: String,
      enum: ['android', 'ios', 'web'],
      default: 'android'
    },
    appVersion: {
      type: String,
      default: '1.0.0',
      trim: true
    },
    deviceName: {
      type: String,
      default: 'Android Device',
      trim: true
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true
    },
    lastSeenAt: {
      type: Date,
      default: Date.now
    },
    invalidatedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    collection: 'push_installations',
    autoIndex: false
  }
);

// Chỉ mục tìm nhanh các thiết bị đang hoạt động của người dùng
pushInstallationSchema.index({ userId: 1, enabled: 1 });

// Chỉ mục duy nhất có điều kiện: một pushToken chỉ được kích hoạt (enabled: true) trên DUY NHẤT 1 installation/user tại một thời điểm
pushInstallationSchema.index(
  { pushToken: 1 },
  { unique: true, partialFilterExpression: { enabled: true } }
);

export async function ensurePushInstallationIndexes() {
  try {
    // Tiền kiểm tra duplicate trước khi khởi tạo unique index
    const dupes = await PushInstallation.aggregate([
      { $match: { enabled: true } },
      { $group: { _id: '$pushToken', count: { $sum: 1 }, ids: { $push: '$_id' } } },
      { $match: { count: { $gt: 1 } } }
    ]);
    if (dupes.length > 0) {
      console.warn(`[Push Security] Phát hiện ${dupes.length} token trùng lặp trạng thái enabled: true. Đang thu hồi các bản ghi cũ để bảo đảm tính duy nhất.`);
      for (const group of dupes) {
        // Giữ bản ghi đầu tiên, thu hồi an toàn các bản ghi còn lại (không xóa dữ liệu)
        const idsToRevoke = group.ids.slice(1);
        await PushInstallation.updateMany(
          { _id: { $in: idsToRevoke } },
          { $set: { enabled: false, invalidatedAt: new Date() } }
        );
      }
    }

    try {
      const existingIndexes = await PushInstallation.collection.indexes();
      const existing = existingIndexes.find(i => i.name === 'pushToken_1');
      if (existing && (!existing.unique || !existing.partialFilterExpression)) {
        await PushInstallation.collection.dropIndex('pushToken_1');
      }
    } catch {
      // Collection chưa tồn tại hoặc chưa có index
    }

    await PushInstallation.collection.createIndex(
      { pushToken: 1 },
      { unique: true, partialFilterExpression: { enabled: true }, background: true }
    );
    await PushInstallation.init();
    console.log('[Database] Chỉ mục PushInstallation (Partial Unique pushToken) đã sẵn sàng.');
  } catch (err) {
    console.warn('[Push Security] Khởi tạo chỉ mục PushInstallation:', err?.message);
  }
}

export const PushInstallation = mongoose.model('PushInstallation', pushInstallationSchema);
export default PushInstallation;
