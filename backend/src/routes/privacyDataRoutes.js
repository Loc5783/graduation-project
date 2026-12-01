import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import {
  deleteNotifications,
  exportData,
  exportLegacyCsv,
  getReport,
  previewExport
} from '../controllers/privacyDataController.js';

export { csvCell, maskEmail, maskName } from '../utils/privacyMasking.js';
export { validateExportRequest } from '../validators/privacyDataValidator.js';

export function createPrivacyDataRouter({ auth = requireAuth, csrf = verifyOrigin } = {}) {
  const router = Router();

  router.get('/report', auth, getReport);
  router.get('/export.csv', auth, exportLegacyCsv);
  router.delete('/notifications', auth, csrf, requireJsonContentType, deleteNotifications);
  router.post('/preview', auth, csrf, requireJsonContentType, previewExport);
  router.post('/export', auth, csrf, requireJsonContentType, exportData);

  return router;
}

export default createPrivacyDataRouter();
