/**
 * constraint.controller.js - halangan dosen (dosen dianggap selalu tersedia kecuali berhalangan).
 */
const service = require('../services/constraint.service');
const { successResponse } = require('../utils/response');

const ipOf = (req) => req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';

async function getConstraintList(req, res, next) {
  try {
    const list = await service.getConstraintList({
      nip: req.query.nip || null,
      tanggalMulai: req.query.tanggal_mulai || null,
      tanggalAkhir: req.query.tanggal_akhir || null,
    });
    return successResponse(res, list, 'Daftar halangan dosen berhasil diambil');
  } catch (err) {
    next(err);
  }
}

async function createConstraint(req, res, next) {
  try {
    const data = await service.simpanConstraint(req.body, req.user?.email || 'system', ipOf(req));
    return successResponse(res, data, `Halangan ${data.nama_dosen} berhasil disimpan`, 201);
  } catch (err) {
    next(err);
  }
}

async function deleteConstraint(req, res, next) {
  try {
    await service.hapusConstraint(req.params.id, req.user?.email || 'system', ipOf(req));
    return successResponse(res, null, 'Halangan dosen berhasil dihapus');
  } catch (err) {
    next(err);
  }
}

module.exports = { getConstraintList, createConstraint, deleteConstraint };
