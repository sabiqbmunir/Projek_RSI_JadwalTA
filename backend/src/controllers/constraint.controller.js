/**
 * constraint.controller.js - Controller untuk constraint jadwal dosen
 */
const service = require('../services/constraint.service');
const { successResponse } = require('../utils/response');

/**
 * GET /api/v1/constraint - Ambil daftar constraint jadwal kosong dosen
 */
async function getConstraintList(req, res, next) {
  try {
    const filters = {
      nip: req.query.nip || null,
      tanggalMulai: req.query.tanggal_mulai || null,
      tanggalAkhir: req.query.tanggal_akhir || null,
    };

    const list = await service.getConstraintList(filters);
    return successResponse(res, list, 'Daftar constraint jadwal dosen berhasil diambil');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/constraint - Simpan constraint baru
 */
async function createConstraint(req, res, next) {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userEmail = req.user?.email || 'system';

    const data = {
      nip: req.body.nip,
      tanggal: req.body.tanggal,
      sesiIds: req.body.sesiIds || [],
      statusKetersediaan: req.body.statusKetersediaan || 'tersedia',
      blokirSeharian: Boolean(req.body.blokirSeharian),
    };

    const result = await service.simpanConstraint(data, userEmail, clientIp);
    return successResponse(res, result, 'Constraint jadwal dosen berhasil disimpan', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/v1/constraint/:id - Update constraint
 */
async function updateConstraint(req, res, next) {
  try {
    const idJadwalKosong = req.params.id;
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userEmail = req.user?.email || 'system';

    const data = {
      tanggal: req.body.tanggal,
      sesiIds: req.body.sesiIds || [],
    };

    const result = await service.updateConstraint(idJadwalKosong, data, userEmail, clientIp);
    return successResponse(res, result, 'Constraint jadwal dosen berhasil diperbarui');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/constraint/:id - Hapus constraint
 */
async function deleteConstraint(req, res, next) {
  try {
    const idJadwalKosong = req.params.id;
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userEmail = req.user?.email || 'system';

    await service.hapusConstraint(idJadwalKosong, userEmail, clientIp);
    return successResponse(res, null, 'Constraint jadwal dosen berhasil dihapus');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/v1/constraint/range - Hapus constraint berdasarkan rentang tanggal
 */
async function deleteConstraintByRange(req, res, next) {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userEmail = req.user?.email || 'system';

    const { tanggal_mulai, tanggal_akhir } = req.body;
    const result = await service.hapusConstraintByRange(tanggal_mulai, tanggal_akhir, userEmail, clientIp);
    
    return successResponse(
      res,
      result,
      `${result.deleted} constraint jadwal dosen berhasil dihapus`
    );
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getConstraintList,
  createConstraint,
  updateConstraint,
  deleteConstraint,
  deleteConstraintByRange,
};
