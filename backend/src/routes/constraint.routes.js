/**
 * constraint.routes.js - Routes untuk constraint jadwal dosen
 */
const express = require('express');
const controller = require('../controllers/constraint.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const {
  createConstraintSchema,
  updateConstraintSchema,
  deleteRangeSchema,
} = require('../validators/constraint.validator');

const router = express.Router();

// GET /api/v1/constraint - Ambil daftar constraint (SuperAdmin & Dosen)
router.get(
  '/',
  authenticateJWT,
  requireRole(['SuperAdmin', 'Admin_Dosen_TA', 'Dosen']),
  controller.getConstraintList
);

// POST /api/v1/constraint - Simpan constraint baru (SuperAdmin only)
router.post(
  '/',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(createConstraintSchema),
  controller.createConstraint
);

// PUT /api/v1/constraint/:id - Update constraint (SuperAdmin only)
router.put(
  '/:id',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(updateConstraintSchema),
  controller.updateConstraint
);

// DELETE /api/v1/constraint/:id - Hapus constraint (SuperAdmin only)
router.delete(
  '/:id',
  authenticateJWT,
  requireRole('SuperAdmin'),
  controller.deleteConstraint
);

// DELETE /api/v1/constraint/range - Hapus constraint by range (SuperAdmin only)
router.delete(
  '/range/bulk',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(deleteRangeSchema),
  controller.deleteConstraintByRange
);

module.exports = router;
