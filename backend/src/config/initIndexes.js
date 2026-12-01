import { AuthAttempt } from '../middleware/accountRateLimit.js';
import SecurityChallenge from '../models/SecurityChallenge.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';
import Notification from '../models/Notification.js';
import EmailAlert from '../models/EmailAlert.js';
import DeviceObservation from '../models/DeviceObservation.js';
import RegisteredDevice from '../models/RegisteredDevice.js';
import ActivityLog from '../models/ActivityLog.js';
import { ensurePushInstallationIndexes } from '../models/PushInstallation.js';

/**
 * Khởi tạo và kiểm tra toàn bộ chỉ mục bắt buộc trước khi ứng dụng nhận request.
 * Fail-closed nếu phát hiện index cũ không còn đáp ứng ràng buộc unique.
 */
export async function initDatabaseIndexes() {
  if (mongoose.connection.readyState === 0) {
    throw new Error('MongoDB chưa được kết nối trước khi khởi tạo chỉ mục User.');
  }

  try {
    await User.init();
    await AuthAttempt.init();
    await SecurityChallenge.init();
    console.log('[Database] Chỉ mục Unique Index email của User đã sẵn sàng.');
  } catch (indexError) {
    throw new Error(`Khởi tạo chỉ mục Unique Index email thất bại: ${indexError.message}`);
  }

  try {
    const collection = UserSession.collection;
    const collections = await collection.conn.db.listCollections({ name: collection.collectionName }).toArray();
    if (collections.length > 0) {
      const existingIndexes = await collection.indexes();
      const existingSessionStoreIndex = existingIndexes.find((idx) => idx.name === 'sessionStoreId_1');

      if (existingSessionStoreIndex && !existingSessionStoreIndex.unique) {
        throw new Error(
          'Phát hiện chỉ mục "sessionStoreId_1" trong collection "user_sessions" là chỉ mục không duy nhất (non-unique) từ phiên bản cũ. ' +
          'Server dừng khởi động vì chưa bảo đảm tính duy nhất của phiên đăng nhập. ' +
          'Vui lòng chạy script quản trị: "node scripts/upgradeSessionIndex.js --survey" để khảo sát dữ liệu hoặc "node scripts/upgradeSessionIndex.js --apply" để nâng cấp chỉ mục.'
        );
      }
    }

    await UserSession.init();

    const actualIndexes = await collection.indexes();
    const actualSessionStoreIndex = actualIndexes.find((idx) => idx.name === 'sessionStoreId_1');
    if (!actualSessionStoreIndex || !actualSessionStoreIndex.unique) {
      throw new Error(
        'Chỉ mục "sessionStoreId_1" trên MongoDB chưa đạt yêu cầu unique: true. ' +
        'Server dừng khởi động để bảo đảm tính toàn vẹn dữ liệu. ' +
        'Vui lòng chạy script quản trị: "node scripts/upgradeSessionIndex.js --apply".'
      );
    }

    console.log('[Database] Chỉ mục UserSession (Unique sessionStoreId) đã sẵn sàng.');
  } catch (indexError) {
    throw new Error(`Khởi tạo chỉ mục UserSession thất bại: ${indexError.message}`);
  }

  try {
    await Notification.init();
    await EmailAlert.init();
    await DeviceObservation.init();
    await RegisteredDevice.init();
    await ActivityLog.init();
    await ensurePushInstallationIndexes();
    console.log('[Database] Chỉ mục Notification đã sẵn sàng.');
  } catch (indexError) {
    throw new Error(`Khởi tạo chỉ mục Notification thất bại: ${indexError.message}`);
  }
}
