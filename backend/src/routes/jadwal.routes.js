const express = require('express');
const controller = require('../controllers/jadwal.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { generateJadwalSchema } = require('../validators/jadwal.validator');

const router = express.Router();

// GET /api/v1/jadwal - Daftar jadwal sidang tersimpan di database
router.get('/', authenticateJWT, controller.getJadwal);

// POST /api/v1/jadwal/generate (dan alias /api/jadwal/generate) - Generate jadwal otomatis (SuperAdmin)
router.post(
  '/generate',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(generateJadwalSchema),
  controller.generate
);

module.exports = router;
