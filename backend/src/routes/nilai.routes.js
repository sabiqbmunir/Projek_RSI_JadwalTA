const express = require('express');
const router = express.Router();
const nilaiController = require('../controllers/nilai.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const {
    getRekapNilaiQuerySchema,
    nimParamSchema,
    updateStatusSidangBodySchema,
    getInputNilaiQuerySchema,
    saveNilaiBodySchema
} = require('../validators/nilai.validator');

// GET /api/v1/nilai/rekap?jenis_sidang=Sempro|Sidang TA (khusus SuperAdmin)
router.get(
    '/rekap',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(getRekapNilaiQuerySchema, 'query'),
    nilaiController.getRekapNilai
);

// GET /api/v1/nilai/input?jenis_sidang=Sempro|Sidang TA&q=&status=&scope=diuji|semua
// Daftar mahasiswa yang diuji dosen login (Jadwal + Menguji) untuk dashboard Input Nilai
router.get(
    '/input',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    validateRequest(getInputNilaiQuerySchema, 'query'),
    nilaiController.getInputNilaiList
);

// PUT /api/v1/nilai/:nim/input  { jenis_sidang, nilai } - simpan nilai dosen penguji
router.put(
    '/:nim/input',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    validateRequest(nimParamSchema, 'params'),
    validateRequest(saveNilaiBodySchema),
    nilaiController.saveNilai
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
