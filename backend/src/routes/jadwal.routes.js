const express = require('express');
const controller = require('../controllers/jadwal.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { generateJadwalSchema, simpanJadwalSchema, arsipJadwalSchema } = require('../validators/jadwal.validator');
const perubahan = require('../controllers/perubahanJadwal.controller');
const { idParamSchema, ubahSchema, cekSchema, batalSchema } = require('../validators/perubahanJadwal.validator');

const router = express.Router();

// GET /api/v1/jadwal - Daftar jadwal sidang tersimpan di database
router.get('/', authenticateJWT, controller.getJadwal);

// POST /api/v1/jadwal/generate - PREVIEW jadwal Sempro, Semhas, dan Sidang TA sekaligus (SuperAdmin, tidak disimpan)
router.post(
  '/generate',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(generateJadwalSchema),
  controller.generate
);

// POST /api/v1/jadwal/simpan - simpan jadwal hasil Preview (SuperAdmin)
router.post(
  '/simpan',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(simpanJadwalSchema),
  controller.simpan
);

// POST /api/v1/jadwal/arsip - "Hapus hasil generate" satu jenis sidang (SuperAdmin).
// Jadwal hanya diarsipkan: hilang dari tampilan semua peran, data tetap di database.
router.post(
  '/arsip',
  authenticateJWT,
  requireRole('SuperAdmin'),
  validateRequest(arsipJadwalSchema),
  controller.arsipkan
);

// Perubahan langsung oleh Admin TA. Pengajuan dari dosen: /api/v1/perubahan-jadwal
const superAdmin = [authenticateJWT, requireRole('SuperAdmin')];
const idParam = validateRequest(idParamSchema, 'params');
router.get('/ruangan', ...superAdmin, perubahan.ruangan);
router.post('/:id/cek-perubahan', ...superAdmin, idParam, validateRequest(cekSchema), perubahan.cek);
router.patch('/:id', ...superAdmin, idParam, validateRequest(ubahSchema), perubahan.ubah);
router.post('/:id/batal', ...superAdmin, idParam, validateRequest(batalSchema), perubahan.batal);

module.exports = router;
