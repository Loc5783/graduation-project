import {
  buildLegacyCsvExport,
  buildPrivacyExportCsv,
  buildPrivacyReport,
  deleteUserNotifications,
  generateExportPreview,
  generateFullExport
} from '../services/privacyDataService.js';

export async function getReport(req, res, next) {
  try {
    const report = await buildPrivacyReport(req.user);
    res.set('Cache-Control', 'no-store, private');
    return res.status(200).json({ success: true, data: report });
  } catch (error) {
    return next(error);
  }
}

export async function exportLegacyCsv(req, res, next) {
  try {
    const csv = await buildLegacyCsvExport(req.user);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="my-privacy-data.csv"',
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
}

export async function deleteNotifications(req, res, next) {
  try {
    if (!req.body || Object.keys(req.body).length !== 1 || req.body.confirmation !== 'DELETE_NOTIFICATIONS') {
      return res.status(400).json({ success: false, code: 'CONFIRMATION_REQUIRED', message: 'Cần xác nhận xóa lịch sử thông báo.' });
    }
    const data = await deleteUserNotifications(req.user._id);
    res.set('Cache-Control', 'no-store, private');
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

export async function previewExport(req, res, next) {
  try {
    const result = await generateExportPreview(req.user, req.body || {});
    if (!result.ok) {
      return res.status(result.statusCode || 400).json({
        success: false,
        code: result.code,
        message: result.message
      });
    }
    res.set('Cache-Control', 'no-store, private');
    return res.status(200).json({ success: true, data: result.data });
  } catch (err) {
    return next(err);
  }
}

export async function exportData(req, res, next) {
  try {
    const result = await generateFullExport(req.user, req.body || {});
    if (!result.ok) {
      return res.status(result.statusCode || 400).json({
        success: false,
        code: result.code,
        message: result.message
      });
    }

    const { format, dateStr, safeUserTag, since, until, exportData: payload } = result;

    if (format === 'json') {
      res.set({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="privacy-export-${safeUserTag}-${dateStr}.json"`,
        'Cache-Control': 'no-store, private'
      });
      return res.status(200).json({ success: true, data: payload });
    }

    if (format === 'pdf_data' || format === 'pdf') {
      res.set('Cache-Control', 'no-store, private');
      return res.status(200).json({
        success: true,
        data: {
          title: 'BÁO CÁO MINH BẠCH VÀ QUYỀN RIÊNG TƯ DỮ LIỆU',
          author: req.user.name || req.user.email,
          generatedAt: new Date().toISOString(),
          timeRange: { since: since.toISOString(), until: until.toISOString() },
          summary: {
            devicesCount: payload.devices?.length || 0,
            telemetryCount: payload.telemetry?.length || 0,
            alertsCount: payload.alerts?.length || 0,
            securityCount: payload.security?.length || 0,
            sharingCount: payload.sharing?.length || 0
          },
          exportData: payload
        }
      });
    }

    const csvContent = buildPrivacyExportCsv(req.user._id, payload);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="privacy-export-${safeUserTag}-${dateStr}.csv"`,
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.status(200).send(csvContent);
  } catch (err) {
    return next(err);
  }
}
