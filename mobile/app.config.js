const fs = require('fs');
const path = require('path');
const staticConfig = require('./app.json');

module.exports = () => {
  const expo = staticConfig.expo;
  // google-services.json (Firebase, cho push FCM) bị .gitignore chặn: máy mới clone về sẽ không có.
  // Thiếu file thì vẫn build được app, chỉ không nhận push khi app đóng.
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || expo.android.googleServicesFile;
  const hasGoogleServices = Boolean(googleServicesFile) &&
    fs.existsSync(path.resolve(__dirname, googleServicesFile));
  if (!hasGoogleServices) {
    console.warn('[app.config] Không thấy google-services.json: build không có push FCM. ' +
      'Chép file từ máy gốc vào mobile/ (hoặc đặt GOOGLE_SERVICES_JSON) để bật push.');
  }

  return {
    ...expo,
    android: {
      ...expo.android,
      googleServicesFile: hasGoogleServices ? googleServicesFile : undefined,
    },
  };
};
