const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { dosenNipParamSchema, addDosenKepakaranSchema } = require('../validators/user.validator');

// GET /api/v1/dosen (Daftar Dosen)
router.get('/dosen', authenticateJWT, userController.getDosenList);

// POST /api/v1/dosen/:nip/kepakaran (Tambah bidang kepakaran dosen - khusus SuperAdmin)
router.post(
    '/dosen/:nip/kepakaran',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(dosenNipParamSchema, 'params'),
    validateRequest(addDosenKepakaranSchema),
    userController.addDosenKepakaran
);

// GET /api/v1/mahasiswa (Daftar Mahasiswa - SuperAdmin & Admin)
router.get('/mahasiswa', authenticateJWT, requireRole(['SuperAdmin', 'Admin']), userController.getMahasiswaList);

module.exports = router;
