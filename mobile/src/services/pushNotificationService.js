import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerPushTokenApi, unregisterPushTokenApi } from '../api/pushApi';
import { EAS_PROJECT_ID_UUID_REGEX, isValidExpoProjectId } from '../utils/expoProjectValidator';

export { EAS_PROJECT_ID_UUID_REGEX, isValidExpoProjectId };

/**
 * Đọc phiên bản ứng dụng thực tế từ cấu hình Expo (app.json/app.config.js)
 * thay vì gán cứng, để báo cáo chẩn đoán và đăng ký push luôn đúng với bản build hiện tại.
 */
export function getAppVersion() {
  return Constants?.expoConfig?.version || 'unknown';
}

const INSTALLATION_ID_KEY = '@shp_installation_id';
const PENDING_UNREGISTER_KEY = '@shp_pending_unregister_installation';

// Mức độ quan trọng thông báo Android (AndroidImportance enum)
const ANDROID_IMPORTANCE_MAX = 7;
const ANDROID_IMPORTANCE_HIGH = 6;
const ANDROID_IMPORTANCE_DEFAULT = 5;
const ANDROID_VISIBILITY_PUBLIC = 1;

// Cấu hình cách hiển thị thông báo khi ứng dụng đang mở ở Foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true
  })
});

/**
 * Lấy hoặc tạo mới mã định danh cài đặt ứng dụng duy nhất (installationId)
 */
export async function getOrGenerateInstallationId() {
  try {
    let id = await AsyncStorage.getItem(INSTALLATION_ID_KEY);
    if (!id) {
      id = `inst_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      await AsyncStorage.setItem(INSTALLATION_ID_KEY, id);
    }
    return id;
  } catch {
    return `inst_${Date.now()}_fallback`;
  }
}

/**
 * Khởi tạo các Notification Channel chuyên biệt trên Android
 */
export async function setupAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;

  // 1. Kênh cảnh báo nguy hiểm cao (Gas, Đột nhập, Cháy)
  await Notifications.setNotificationChannelAsync('critical-alerts', {
    name: 'Cảnh báo nguy hiểm (Gas / Đột nhập)',
    importance: ANDROID_IMPORTANCE_MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#EF4444',
    sound: 'default',
    enableVibrate: true,
    showBadge: true,
    lockscreenVisibility: ANDROID_VISIBILITY_PUBLIC
  });

  // 2. Kênh trạng thái thiết bị (Mất kết nối, Trực tuyến lại)
  await Notifications.setNotificationChannelAsync('device-status', {
    name: 'Trạng thái thiết bị (Online / Offline)',
    importance: ANDROID_IMPORTANCE_HIGH,
    sound: 'default',
    vibrationPattern: [0, 200],
    enableVibrate: true,
    showBadge: true
  });

  // 3. Kênh thông báo thông thường
  await Notifications.setNotificationChannelAsync('general', {
    name: 'Thông báo chung',
    importance: ANDROID_IMPORTANCE_DEFAULT,
    sound: 'default',
    showBadge: true
  });
}

/**
 * Xin quyền và đăng ký Push Token với máy chủ backend
 *
 * Chốt một loại token duy nhất: Expo Push Service
 * Truyền rõ projectId từ expo-constants, không fallback giả sang FCM.
 */
export async function registerPushNotificationWithServer() {
  await setupAndroidNotificationChannels();

  // Kiểm tra quyền thông báo trên Android 13+
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return {
      success: false,
      reason: 'PERMISSION_DENIED',
      message: 'Người dùng từ chối cấp quyền thông báo hệ thống.'
    };
  }

  // Lấy projectId chính thức từ cấu hình EAS / app.json
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId || Constants?.easConfig?.projectId;
  if (!isValidExpoProjectId(projectId)) {
    return {
      success: false,
      reason: 'UNCONFIGURED_PUSH_SERVICE',
      message: 'Chưa cấu hình dịch vụ thông báo đẩy'
    };
  }

  // Lấy Expo Push Token thật
  let pushToken = null;
  try {
    const tokenObj = await Notifications.getExpoPushTokenAsync({ projectId });
    if (tokenObj && tokenObj.data) {
      pushToken = tokenObj.data;
    }
  } catch (err) {
    return {
      success: false,
      reason: 'EXPO_TOKEN_ERROR',
      message: err?.message || 'Không thể lấy Expo Push Token từ dịch vụ Expo.'
    };
  }

  if (!pushToken) {
    return {
      success: false,
      reason: 'TOKEN_FETCH_FAILED',
      message: 'Không nhận được token từ dịch vụ Expo Push Service.'
    };
  }

  const installationId = await getOrGenerateInstallationId();
  const deviceName = Device.modelName || Device.deviceName || 'Android Phone';

  try {
    await registerPushTokenApi({
      installationId,
      pushToken,
      tokenType: 'expo',
      platform: Platform.OS,
      appVersion: getAppVersion(),
      deviceName
    });

    // Thử gửi các yêu cầu thu hồi còn tồn đọng nếu có
    await flushPendingUnregisters().catch(() => {});

    return {
      success: true,
      installationId,
      tokenType: 'expo'
    };
  } catch (err) {
    return {
      success: false,
      reason: 'BACKEND_REGISTER_FAILED',
      error: err?.message
    };
  }
}

/**
 * Hủy đăng ký nhận Push của thiết bị này (khi đăng xuất, hoặc khi người dùng
 * tắt kênh Push trong Cài đặt thông báo).
 * Xử lý khi mất mạng: Lưu vào pending unregister để thu hồi ở lần kết nối sau.
 */
export async function unregisterPushOnLogout() {
  try {
    const installationId = await AsyncStorage.getItem(INSTALLATION_ID_KEY);
    if (installationId) {
      try {
        await unregisterPushTokenApi(installationId);
        await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
      } catch {
        // Gặp lỗi mạng khi đăng xuất: lưu vào pending unregister để thu hồi sau
        await AsyncStorage.setItem(PENDING_UNREGISTER_KEY, installationId);
      }
    }
  } catch {
    // Không chặn luồng đăng xuất nếu lỗi bộ nhớ
  }
}

/**
 * Thu hồi các token đang chờ hủy (pending unregister) khi máy có mạng trở lại
 */
export async function flushPendingUnregisters() {
  try {
    const pendingId = await AsyncStorage.getItem(PENDING_UNREGISTER_KEY);
    if (pendingId) {
      await unregisterPushTokenApi(pendingId);
      await AsyncStorage.removeItem(PENDING_UNREGISTER_KEY);
    }
  } catch {}
}

/**
 * Đọc notification response ban đầu khi mở app từ trạng thái đóng hoàn toàn (Cold Start)
 */
export async function getInitialNotificationResponseAsync() {
  try {
    return await Notifications.getLastNotificationResponseAsync();
  } catch {
    return null;
  }
}

/**
 * Lắng nghe sự kiện thông báo (Foreground và Tương tác khi nhấn)
 */
export function setupNotificationListeners(onNavigate) {
  // 1. Khi nhận thông báo khi app đang ở foreground
  const foregroundSubscription = Notifications.addNotificationReceivedListener(() => {});

  // 2. Khi người dùng bấm vào thông báo từ khay hệ thống
  const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
    try {
      const data = response?.notification?.request?.content?.data || {};
      const targetScreen = data.screen || 'Alerts';
      if (typeof onNavigate === 'function') {
        onNavigate(targetScreen, data);
      }
    } catch {
      // Xử lý an toàn không để crash app
    }
  });

  return () => {
    foregroundSubscription.remove();
    responseSubscription.remove();
  };
}
