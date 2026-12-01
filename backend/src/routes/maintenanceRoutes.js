import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import {
  createMaintenance,
  listMaintenance,
  patchMaintenanceStatus,
  resolveMaintenance
} from '../controllers/maintenanceController.js';

export function createMaintenanceRouter({ auth = requireAuth } = {}) {
  const router = Router();
  router.use(auth);

  router.get('/:deviceId/maintenance', listMaintenance);
  router.post('/:deviceId/maintenance', verifyOrigin, requireJsonContentType, createMaintenance);
  router.patch('/:deviceId/maintenance/:id/status', verifyOrigin, requireJsonContentType, patchMaintenanceStatus);
  router.patch('/:deviceId/maintenance/:id/resolve', verifyOrigin, requireJsonContentType, resolveMaintenance);

  return router;
}

export const maintenanceRoutes = createMaintenanceRouter();
export default maintenanceRoutes;
