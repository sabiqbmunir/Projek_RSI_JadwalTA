/**
 * sync.routes.js - Routes untuk sinkronisasi data
 */
const express = require('express');
const controller = require('../controllers/googleSheetSync.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');

const router = express.Router();

/**
 * POST /api/v1/sync/google-sheets
 * Trigger sync jadwal kosong ruangan dari Google Sheets ke database
 * Auth: SuperAdmin only
 */
router.post(
  '/google-sheets',
  authenticateJWT,
  requireRole('SuperAdmin'),
  controller.triggerSync
);

/**
 * GET /api/v1/sync/google-sheets/status
 * Get status sync terakhir
 * Auth: SuperAdmin, Admin_Dosen_TA
 */
router.get(
  '/google-sheets/status',
  authenticateJWT,
  requireRole(['SuperAdmin', 'Admin_Dosen_TA']),
  controller.getStatusSync
);

module.exports = router;
