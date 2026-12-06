import { createAuthRouter } from './authRoutes.js';
import { createSettingsRouter } from './settingsRoutes.js';
import { createAccountRouter } from './accountRoutes.js';
import { createNotificationRouter } from './notificationRoutes.js';
import { createAdminRouter } from './adminRoutes.js';
import { createLiveDeviceRouter } from './liveDeviceRoutes.js';
import { createPrivacyDataRouter } from './privacyDataRoutes.js';
import { createDeviceHistoryRouter } from './deviceHistoryRoutes.js';
import { createMyDeviceRouter } from './myDeviceRoutes.js';
import { createEnvironmentSensorRouter } from '../../modules/environment-sensor/router.js';
import { smartPlugRoutes } from '../../modules/smart-plug/smartPlugRoutes.js';
import { createHouseModeRouter } from './houseModeRoutes.js';
import { createDailyBriefingRouter } from './dailyBriefingRoutes.js';
import { createAssistantRouter } from './assistantRoutes.js';
import { createAlertGuidanceRouter } from './alertGuidanceRoutes.js';
import { createMaintenanceRouter } from './maintenanceRoutes.js';
import { createAiAnomalyRouter } from './aiAnomalyRoutes.js';
import { createSupportRouter } from './supportRoutes.js';
import { createPushRouter } from './pushRoutes.js';

export function registerApiRoutes(app, options = {}, { envTelemetry } = {}) {
  app.use('/api/auth', options.authRouter || createAuthRouter(options));
  app.use('/api/live-devices', createLiveDeviceRouter(options.liveDeviceOptions));
  app.use('/api/settings', options.settingsRouter || createSettingsRouter(options));
  app.use('/api/account', options.accountRouter || createAccountRouter(options));
  app.use('/api/notifications', options.notificationRouter || createNotificationRouter(options));
  app.use('/api/admin', options.adminRouter || createAdminRouter(options));
  app.use('/api/privacy-data', createPrivacyDataRouter());
  app.use('/api/device-history', createDeviceHistoryRouter());
  app.use('/api/my-devices', createMyDeviceRouter(options.myDeviceOptions));
  app.use('/api/my-devices', createMaintenanceRouter());
  app.use('/api/house-mode', createHouseModeRouter());
  app.use('/api/daily-briefing', createDailyBriefingRouter({ deviceHub: options.liveDeviceOptions?.deviceHub }));
  app.use('/api/ai-assistant', createAssistantRouter({ deviceHub: options.liveDeviceOptions?.deviceHub }));
  app.use('/api/alerts', createAlertGuidanceRouter());
  app.use('/api/ai/anomalies', createAiAnomalyRouter());
  app.use('/api/support', createSupportRouter(options.supportOptions));
  app.use('/api/push', createPushRouter(options.pushOptions));

  if (envTelemetry) {
    app.use('/api/environment-sensor', createEnvironmentSensorRouter(envTelemetry, options.environmentSensorOptions));
  }
  app.use('/api/devices/smart-plug', smartPlugRoutes);
}
