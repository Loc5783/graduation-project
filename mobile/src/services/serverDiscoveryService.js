import * as Network from 'expo-network';
import { buildLanCandidates } from '../utils/lanDiscovery';
import { getServerUrl, normalizeServerUrl, setServerUrl, USB_SERVER_URL } from '../utils/storage';

const PROBE_TIMEOUT_MS = 700;
const SAVED_URL_TIMEOUT_MS = 1200;
const BATCH_SIZE = 32;

async function probeServer(candidateUrl, timeoutMs = PROBE_TIMEOUT_MS) {
  const normalized = normalizeServerUrl(candidateUrl);
  if (!normalized) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${normalized}/api/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload?.success === true && payload?.status === 'UP' ? normalized : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function findFirstReachable(candidates) {
  for (let index = 0; index < candidates.length; index += BATCH_SIZE) {
    const batch = candidates.slice(index, index + BATCH_SIZE);
    const results = await Promise.all(batch.map(url => probeServer(url)));
    const found = results.find(Boolean);
    if (found) return found;
  }
  return null;
}

/**
 * Tự tìm backend trong mạng LAN hiện tại.
 * 1. Thử URL đã lưu để không làm chậm khi IP chưa đổi.
 * 2. Nếu thất bại, lấy IP Wi-Fi của điện thoại và quét /24 theo lô hữu hạn.
 * 3. Lưu URL tìm được để toàn bộ API dùng ngay trong lần khởi động này.
 */
export async function discoverAndSaveServerUrl() {
  // Ưu tiên kết nối trực tiếp qua cáp USB. Nếu không có adb reverse,
  // probe hết hạn nhanh rồi app tiếp tục dùng URL đã lưu hoặc tự quét LAN.
  const usbReachable = await probeServer(USB_SERVER_URL, PROBE_TIMEOUT_MS);
  if (usbReachable) {
    await setServerUrl(usbReachable);
    return { success: true, serverUrl: usbReachable, source: 'usb' };
  }

  const savedUrl = await getServerUrl();
  const savedReachable = savedUrl === USB_SERVER_URL
    ? null
    : await probeServer(savedUrl, SAVED_URL_TIMEOUT_MS);
  if (savedReachable) {
    return { success: true, serverUrl: savedReachable, source: 'saved' };
  }

  try {
    const networkState = await Network.getNetworkStateAsync();
    if (!networkState?.isConnected || networkState?.type === Network.NetworkStateType.NONE) {
      return { success: false, serverUrl: savedUrl, reason: 'NETWORK_UNAVAILABLE' };
    }

    const phoneIp = await Network.getIpAddressAsync();
    const candidates = buildLanCandidates(phoneIp);
    const discoveredUrl = await findFirstReachable(candidates);
    if (!discoveredUrl) {
      return { success: false, serverUrl: savedUrl, reason: 'SERVER_NOT_FOUND' };
    }

    await setServerUrl(discoveredUrl);
    return { success: true, serverUrl: discoveredUrl, source: 'lan-scan' };
  } catch (error) {
    return {
      success: false,
      serverUrl: savedUrl,
      reason: 'DISCOVERY_FAILED',
      error: error?.message
    };
  }
}

