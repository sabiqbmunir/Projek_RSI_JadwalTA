/**
 * Pemakaian ruangan (menu Jadwal Ruangan). Ruangan dianggap selalu kosong kecuali ada pemakaian:
 * hasil impor Google Sheets (sumber 'Sheets') atau input admin (sumber 'Manual').
 */
const express = require('express');
const service = require('../services/pemakaianRuangan.service');
const { successResponse } = require('../utils/response');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { createSchema, idParamSchema } = require('../validators/pemakaianRuangan.validator');

const router = express.Router();
router.use(authenticateJWT, requireRole('SuperAdmin'));

const ipOf = (req) => req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
const tangani = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/pemakaian-ruangan?id_ruangan=
router.get('/', tangani(async (req, res) => {
  const data = await service.list({ idRuangan: req.query.id_ruangan ? Number(req.query.id_ruangan) : null });
  successResponse(res, data, 'Daftar pemakaian ruangan berhasil diambil');
}));

// POST /api/v1/pemakaian-ruangan
router.post('/', validateRequest(createSchema), tangani(async (req, res) => {
  const data = await service.create(req.body, req.user?.email || 'system', ipOf(req));
  successResponse(res, data, `Pemakaian ${data.nama_ruangan} berhasil disimpan`, 201);
}));

// DELETE /api/v1/pemakaian-ruangan/:id
router.delete('/:id', validateRequest(idParamSchema, 'params'), tangani(async (req, res) => {
  const data = await service.remove(req.params.id, req.user?.email || 'system', ipOf(req));
  const catatan = data.sumber === 'Sheets' ? ' Pemakaian dari Google Sheets akan muncul lagi saat diperbarui dari Sheets.' : '';
  successResponse(res, null, `Pemakaian ruangan berhasil dihapus.${catatan}`);
}));

module.exports = router;
