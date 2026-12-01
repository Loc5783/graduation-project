const fs = require('fs');
const path = require('path');

const mobileDir = path.resolve(__dirname, '..');
const googleServicesSrc = path.join(mobileDir, 'google-services.json');
const googleServicesDest = path.join(mobileDir, 'android', 'app', 'google-services.json');

const EXPECTED_PACKAGE_NAME = 'com.anonymous.smarthomeprivacy';

console.log('[FCM Verification] Bắt đầu kiểm tra cấu hình Firebase client...');

if (!fs.existsSync(googleServicesSrc)) {
  console.error(`[FCM Error] Chưa tìm thấy tệp google-services.json tại: ${googleServicesSrc}`);
  console.log('[Hướng dẫn] Hãy tải tệp google-services.json từ Firebase Console và đặt vào thư mục mobile/.');
  process.exit(1);
}

try {
  const content = fs.readFileSync(googleServicesSrc, 'utf8');
  const parsed = JSON.parse(content);

  // 1. Bắt buộc project_info.project_id là chuỗi không rỗng
  const projectId = parsed?.project_info?.project_id;
  if (!projectId || typeof projectId !== 'string' || !projectId.trim()) {
    console.error('[FCM Error] Tệp google-services.json không hợp lệ: thiếu trường project_info.project_id hoặc giá trị rỗng.');
    process.exit(1);
  }

  // 2. Bắt buộc project_info.project_number tồn tại và không rỗng
  const rawProjectNumber = parsed?.project_info?.project_number;
  const projectNumberStr = rawProjectNumber != null ? String(rawProjectNumber).trim() : '';
  if (!projectNumberStr) {
    console.error('[FCM Error] Tệp google-services.json không hợp lệ: thiếu trường project_info.project_number hoặc giá trị rỗng.');
    process.exit(1);
  }

  // 3. Tìm trong toàn bộ parsed.client phần tử có android_client_info.package_name phù hợp (không mặc định client[0])
  const clients = Array.isArray(parsed?.client) ? parsed.client : [];
  if (clients.length === 0) {
    console.error('[FCM Error] Tệp google-services.json không hợp lệ: mảng client rỗng hoặc không tồn tại.');
    process.exit(1);
  }

  const matchingClient = clients.find((c) => {
    const pkg = c?.client_info?.android_client_info?.package_name;
    return typeof pkg === 'string' && pkg.trim() === EXPECTED_PACKAGE_NAME;
  });

  if (!matchingClient) {
    const foundPackages = clients
      .map((c) => c?.client_info?.android_client_info?.package_name)
      .filter(Boolean)
      .join(', ');
    console.error(
      `[FCM Error] Không tìm thấy client nào có package_name '${EXPECTED_PACKAGE_NAME}' trong mảng client! ` +
      `(Các package tìm thấy trong file: ${foundPackages || 'không có'})`
    );
    process.exit(1);
  }

  // 4. In thông tin an toàn (tuyệt đối KHÔNG in api_key, oauth_client secret hoặc private key)
  console.log(`[FCM Info] Firebase Project ID: ${projectId.trim()}`);
  console.log(`[FCM Info] Project Number: ${projectNumberStr}`);
  console.log(`[FCM Info] Android Package Name: ${EXPECTED_PACKAGE_NAME} (đã xác thực trong danh sách client)`);

  // 5. Chỉ copy sang android/app/google-services.json sau khi TOÀN BỘ validation đạt
  const destDir = path.dirname(googleServicesDest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(googleServicesSrc, googleServicesDest);
  console.log(`[FCM Success] Đã đồng bộ sang: ${googleServicesDest}`);
  console.log('[FCM Success] Cấu hình Firebase client hoàn toàn hợp lệ!');
} catch (err) {
  console.error(`[FCM Error] Lỗi đọc/phân tích google-services.json: ${err.message}`);
  process.exit(1);
}
