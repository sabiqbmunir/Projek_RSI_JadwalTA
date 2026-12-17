/**
 * pemakaianRuangan.service.js - pemakaian ruangan (ruangan dianggap selalu kosong kecuali dipakai).
 * Admin bisa menambah pemakaian manual di samping hasil impor Google Sheets.
 */
const repo = require('../repositories/pemakaianRuangan.repository');
const authRepository = require('../repositories/auth.repository');

function galat(message, statusCode, errorCode) {
  return Object.assign(new Error(message), { statusCode, errorCode, isOperational: true });
}

const list = (filters = {}) => repo.list(filters);

async function create(data, userEmail = 'system', ip = '127.0.0.1') {
  if (!(await repo.ruanganAda(data.id_ruangan))) throw galat('Ruangan tidak ditemukan', 404, 'ERR-DAT-01');
  const mingguan = data.jenis === 'mingguan';
  const id = await repo.create({
    idRuangan: data.id_ruangan,
    hari: mingguan ? data.hari : null,
    tanggalMulai: data.tanggal_mulai || null,
    tanggalAkhir: data.tanggal_akhir || null,
    jamMulai: data.jam_mulai,
    jamSelesai: data.jam_selesai,
    keterangan: data.keterangan || null,
    sumber: 'Manual',
  });
  const row = await repo.findById(id);
  await authRepository.logAudit(userEmail, 'PEMAKAIAN_RUANGAN_DIBUAT', ip, row);
  return row;
}

async function remove(id, userEmail = 'system', ip = '127.0.0.1') {
  const lama = await repo.findById(id);
  if (!lama || !(await repo.remove(id))) throw galat('Pemakaian ruangan tidak ditemukan', 404, 'ERR-DAT-01');
  await authRepository.logAudit(userEmail, 'PEMAKAIAN_RUANGAN_DIHAPUS', ip, lama);
  return lama;
}

module.exports = { list, create, remove };
