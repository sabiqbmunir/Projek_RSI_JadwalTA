const express = require('express');
const router = express.Router();
const bimbinganController = require('../controllers/bimbingan.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { ajukanBimbinganSchema, batalkanBimbinganSchema } = require('../validators/bimbingan.validator');

// Mahasiswa: lihat pengajuan sendiri & kirim persetujuan pembimbing
router.get('/saya', authenticateJWT, requireRole('User'), bimbinganController.getMyBimbingan);
router.post(
    '/ajukan',
    authenticateJWT,
    requireRole('User'),
    validateRequest(ajukanBimbinganSchema),
    bimbinganController.ajukanBimbingan
);

// Dosen: lihat Tabel 1 (disetujui) + Tabel 2 (menunggu), approve dari Tabel 2, dan batalkan dari Tabel 1
router.get('/dosen', authenticateJWT, requireRole(['Admin', 'SuperAdmin']), bimbinganController.getDosenBimbingan);
router.patch(
    '/dosen/:nim/terima',
    authenticateJWT,
    requireRole(['Admin', 'SuperAdmin']),
    bimbinganController.terimaBimbingan
);
router.post(
    '/dosen/:nim/batal',
    authenticateJWT,
    requireRole(['Admin', 'SuperAdmin']),
    validateRequest(batalkanBimbinganSchema),
    bimbinganController.batalkanBimbingan
);

module.exports = router;
