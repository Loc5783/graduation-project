import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import verifyOrigin from '../middleware/csrf.js';
import requireJsonContentType from '../middleware/validateContentType.js';
import EmergencyContact from '../models/EmergencyContact.js';
import { getActionGuidance } from '../services/alertGuidanceService.js';
import { getDeviceAccess } from '../services/deviceAccess.js';
import DeviceObservation from '../models/DeviceObservation.js';

export function createAlertGuidanceRouter({ auth = requireAuth } = {}) {
  const router = Router();
  router.use(auth);

  /**
   * Lấy chỉ dẫn hành động "Tôi cần làm gì?" cho cảnh báo
   */
  router.get('/guidance', async (req, res, next) => {
    try {
      const { type, deviceId } = req.query;
      let liveObservation = null;

      if (deviceId) {
        const access = await getDeviceAccess(req.user._id, deviceId, 'history');
        if (access.canView && access.device?.collectionEnabled !== false && access.device?.claimedAt) {
          liveObservation = await DeviceObservation.findOne({
            deviceId,
            ownershipEpoch: access.device.ownershipEpoch,
            observedAt: { $gte: access.device.claimedAt }
          })
            .sort({ observedAt: -1, _id: -1 })
            .lean();
        }
      }

      const guidance = getActionGuidance(type, liveObservation);
      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data: guidance });
    } catch (error) {
      return next(error);
    }
  });

  /**
   * Lấy danh bạ người thân / thợ khẩn cấp của người dùng
   */
  router.get('/emergency-contacts', async (req, res, next) => {
    try {
      const doc = await EmergencyContact.findOne({ userId: req.user._id }).lean();
      res.set('Cache-Control', 'no-store, private');
      return res.json({
        success: true,
        data: {
          contacts: doc?.contacts || []
        }
      });
    } catch (error) {
      return next(error);
    }
  });

  /**
   * Thêm liên hệ khẩn cấp mới
   */
  router.post('/emergency-contacts', verifyOrigin, requireJsonContentType, async (req, res, next) => {
    try {
      const { name, phone, role, isPrimary } = req.body || {};
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({ success: false, code: 'INVALID_NAME', message: 'Tên liên hệ phải có tối thiểu 2 ký tự.' });
      }
      if (!phone || typeof phone !== 'string' || !/^[0-9+() -]{8,20}$/.test(phone.trim())) {
        return res.status(400).json({ success: false, code: 'INVALID_PHONE', message: 'Số điện thoại không hợp lệ.' });
      }

      let doc = await EmergencyContact.findOne({ userId: req.user._id });
      if (!doc) {
        doc = new EmergencyContact({ userId: req.user._id, contacts: [] });
      }

      if (doc.contacts.length >= 10) {
        return res.status(400).json({ success: false, code: 'LIMIT_EXCEEDED', message: 'Tối đa 10 liên hệ khẩn cấp.' });
      }

      if (isPrimary) {
        doc.contacts.forEach((c) => { c.isPrimary = false; });
      }

      doc.contacts.push({
        name: name.trim(),
        phone: phone.trim(),
        role: role || 'FAMILY',
        isPrimary: Boolean(isPrimary)
      });

      await doc.save();
      res.set('Cache-Control', 'no-store, private');
      return res.status(201).json({ success: true, data: { contacts: doc.contacts } });
    } catch (error) {
      return next(error);
    }
  });

  /**
   * Cập nhật danh sách liên hệ khẩn cấp
   */
  router.put('/emergency-contacts', verifyOrigin, requireJsonContentType, async (req, res, next) => {
    try {
      const { contacts } = req.body || {};
      if (!Array.isArray(contacts)) {
        return res.status(400).json({ success: false, code: 'INVALID_BODY', message: 'Contacts phải là một mảng.' });
      }

      const validated = [];
      for (const item of contacts) {
        if (!item.name || typeof item.name !== 'string' || item.name.trim().length < 2) {
          return res.status(400).json({ success: false, code: 'INVALID_NAME' });
        }
        if (!item.phone || typeof item.phone !== 'string' || !/^[0-9+() -]{8,20}$/.test(item.phone.trim())) {
          return res.status(400).json({ success: false, code: 'INVALID_PHONE' });
        }
        validated.push({
          name: item.name.trim(),
          phone: item.phone.trim(),
          role: item.role || 'FAMILY',
          isPrimary: Boolean(item.isPrimary)
        });
      }

      const doc = await EmergencyContact.findOneAndUpdate(
        { userId: req.user._id },
        { $set: { contacts: validated } },
        { upsert: true, returnDocument: 'after' }
      );

      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data: { contacts: doc.contacts } });
    } catch (error) {
      return next(error);
    }
  });

  /**
   * Xóa một liên hệ khẩn cấp
   */
  router.delete('/emergency-contacts/:contactId', verifyOrigin, async (req, res, next) => {
    try {
      const doc = await EmergencyContact.findOneAndUpdate(
        { userId: req.user._id },
        { $pull: { contacts: { _id: req.params.contactId } } },
        { returnDocument: 'after' }
      );

      res.set('Cache-Control', 'no-store, private');
      return res.json({ success: true, data: { contacts: doc?.contacts || [] } });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export const alertGuidanceRoutes = createAlertGuidanceRouter();
export default alertGuidanceRoutes;
