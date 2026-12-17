/**
 * constraint.service.js - halangan dosen.
 *
 * Aturan (revisi): dosen dianggap selalu tersedia untuk menguji. Admin hanya mencatat
 * kapan dosen berhalangan: seharian (semua sesi) atau sesi tertentu, untuk satu tanggal
 * atau rentang tanggal. Generate Jadwal dan Perubahan Jadwal melewati dosen pada jam itu.
 */
const constraintRepo = require('../repositories/constraint.repository');
const authRepository = require('../repositories/auth.repository');
const sesiRepository = require('../repositories/sesi.repository');

function galat(message, statusCode, errorCode) {
  const e = new Error(message);
  e.statusCode = statusCode;
  e.errorCode = errorCode;
  e.isOperational = true;
  return e;
}

async function getConstraintList(filters = {}) {
  return constraintRepo.listHalangan({
    nip: filters.nip || null,
    tanggalAwal: filters.tanggalMulai || null,
    tanggalAkhir: filters.tanggalAkhir || null,
  });
}

async function simpanConstraint(data, userEmail = 'system', ip = '127.0.0.1') {
  const dosen = await constraintRepo.dosenAda(data.nip);
  if (!dosen) throw galat('Dosen tidak ditemukan', 404, 'ERR-DAT-01');

  let sesiIds = [];
  if (!data.seharian) {
    const valid = new Set((await sesiRepository.getSesiList()).map((s) => s.id_sesi));
    sesiIds = [...new Set(data.sesiIds.map(Number))].filter((id) => valid.has(id));
    if (sesiIds.length === 0) throw galat('Pilih minimal satu sesi yang terhalang, atau pilih seharian', 422, 'ERR-VAL-02');
  }

  const id = await constraintRepo.createHalangan({
    nip: data.nip,
    tanggalMulai: data.tanggal_mulai,
    tanggalAkhir: data.tanggal_akhir,
    seharian: data.seharian,
    sesiIds,
    alasan: data.alasan,
  });

  await authRepository.logAudit(userEmail, 'HALANGAN_DOSEN_DIBUAT', ip, {
    id_halangan: id, nip: data.nip, tanggal_mulai: data.tanggal_mulai, tanggal_akhir: data.tanggal_akhir,
    seharian: data.seharian, sesi: sesiIds, alasan: data.alasan || null,
  });
  return constraintRepo.findById(id);
}

async function hapusConstraint(id, userEmail = 'system', ip = '127.0.0.1') {
  const lama = await constraintRepo.findById(id);
  if (!lama || !(await constraintRepo.deleteHalangan(id))) throw galat('Halangan dosen tidak ditemukan', 404, 'ERR-DAT-01');
  await authRepository.logAudit(userEmail, 'HALANGAN_DOSEN_DIHAPUS', ip, {
    id_halangan: id, nip: lama.nip, tanggal_mulai: lama.tanggal_mulai, tanggal_akhir: lama.tanggal_akhir,
  });
  return { deleted: true };
}

module.exports = { getConstraintList, simpanConstraint, hapusConstraint };
