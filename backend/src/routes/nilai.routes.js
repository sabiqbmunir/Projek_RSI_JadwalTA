const express = require('express');
const router = express.Router();
const nilaiController = require('../controllers/nilai.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const {
    getRekapNilaiQuerySchema,
    nimParamSchema,
    updateStatusSidangBodySchema
} = require('../validators/nilai.validator');

// GET /api/v1/nilai/rekap?jenis_sidang=Sempro|Sidang TA (khusus SuperAdmin)
router.get(
    '/rekap',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(getRekapNilaiQuerySchema, 'query'),
    nilaiController.getRekapNilai
);

// PATCH /api/v1/nilai/:nim/status-sidang (Lulus / Tidak Lulus - khusus SuperAdmin)
router.patch(
    '/:nim/status-sidang',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(nimParamSchema, 'params'),
    validateRequest(updateStatusSidangBodySchema),
    nilaiController.updateStatusSidang
);

module.exports = router;
