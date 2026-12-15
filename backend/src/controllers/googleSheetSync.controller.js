/**
 * googleSheetSync.controller.js - Controller untuk sync Google Sheets
 */
const service = require('../services/googleSheetSync.service');
const { successResponse } = require('../utils/response');

/**
 * POST /api/v1/sync/google-sheets
 * Trigger sync jadwal kosong ruangan dari Google Sheets
 */
async function triggerSync(req, res, next) {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userEmail = req.user?.email || 'system';

    const options = {
      buatRuangBaru: req.body.buatRuangBaru === true,
      userEmail,
      ip: clientIp,
    };

    const result = await service.syncJadwalKosongRuangan(options);

    return successResponse(res, result, result.message);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/sync/google-sheets/status
 * Get status sync terakhir
 */
async function getStatusSync(req, res, next) {
  try {
    const status = await service.getStatusSyncTerakhir();
    return successResponse(res, status, 'Status sync berhasil diambil');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  triggerSync,
  getStatusSync,
};
