/**
 * constraint.service.js - Service layer untuk constraint jadwal dosen
 */
const constraintRepo = require('../repositories/constraint.repository');
const authRepository = require('../repositories/auth.repository');

/**
 * Simpan constraint jadwal kosong dosen
 */
async function simpanConstraint(data, userEmail = 'system', ip = '127.0.0.1') {
  // Validasi data
  if (!data.nip || typeof data.nip !== 'string') {
    const err = new Error('NIP dosen wajib diisi');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-01';
    err.isOperational = true;
    throw err;
  }

  if (!data.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal)) {
    const err = new Error('Tanggal wajib berformat YYYY-MM-DD');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-02';
    err.isOperational = true;
    throw err;
  }

  // Validasi sesiIds
  if (!Array.isArray(data.sesiIds)) {
    data.sesiIds = [];
  }

  // Filter sesiIds yang valid (1-9)
  data.sesiIds = data.sesiIds.filter(id => Number.isInteger(id) && id >= 1 && id <= 9);

  // Jika status diblokir dan blokirSeharian, kosongkan sesiIds
  if (data.statusKetersediaan === 'diblokir' && data.blokirSeharian) {
    data.sesiIds = [];
  }

  // Simpan ke database
  const result = await constraintRepo.simpanConstraint({
    nip: data.nip,
    tanggal: data.tanggal,
    sesiIds: data.sesiIds,
  });

  // Log audit
  await authRepository.logAudit(
    userEmail,
    'CONSTRAINT_CREATED',
    ip,
    {
      nip: data.nip,
      tanggal: data.tanggal,
      jumlah_sesi: data.sesiIds.length,
    }
  );

  return result;
}

/**
 * Ambil daftar constraint dengan filter
 */
async function getConstraintList(filters = {}) {
  const list = await constraintRepo.getConstraintList(filters);

  // Enrich dengan kepakaran dosen
  const enriched = await Promise.all(
    list.map(async (item) => {
      const kepakaran = await constraintRepo.getDosenKepakaran(item.nip);
      return {
        ...item,
        kepakaran: kepakaran.join(', ') || '-',
        sesiIds: item.sesiList.map(s => s.sesi_id).filter(id => id !== null),
      };
    })
  );

  return enriched;
}

/**
 * Hapus constraint berdasarkan ID
 */
async function hapusConstraint(idJadwalKosong, userEmail = 'system', ip = '127.0.0.1') {
  if (!idJadwalKosong || !Number.isInteger(Number(idJadwalKosong))) {
    const err = new Error('ID constraint tidak valid');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-03';
    err.isOperational = true;
    throw err;
  }

  const deleted = await constraintRepo.hapusConstraint(Number(idJadwalKosong));

  if (!deleted) {
    const err = new Error('Constraint tidak ditemukan');
    err.statusCode = 404;
    err.errorCode = 'ERR-NOT-FOUND';
    err.isOperational = true;
    throw err;
  }

  // Log audit
  await authRepository.logAudit(
    userEmail,
    'CONSTRAINT_DELETED',
    ip,
    { id_jadwal_kosong: idJadwalKosong }
  );

  return { deleted: true };
}

/**
 * Update constraint
 */
async function updateConstraint(idJadwalKosong, data, userEmail = 'system', ip = '127.0.0.1') {
  if (!idJadwalKosong || !Number.isInteger(Number(idJadwalKosong))) {
    const err = new Error('ID constraint tidak valid');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-03';
    err.isOperational = true;
    throw err;
  }

  if (!data.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal)) {
    const err = new Error('Tanggal wajib berformat YYYY-MM-DD');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-02';
    err.isOperational = true;
    throw err;
  }

  // Validasi sesiIds
  if (!Array.isArray(data.sesiIds)) {
    data.sesiIds = [];
  }

  data.sesiIds = data.sesiIds.filter(id => Number.isInteger(id) && id >= 1 && id <= 9);

  // Update di database
  const result = await constraintRepo.updateConstraint(Number(idJadwalKosong), {
    tanggal: data.tanggal,
    sesiIds: data.sesiIds,
  });

  // Log audit
  await authRepository.logAudit(
    userEmail,
    'CONSTRAINT_UPDATED',
    ip,
    {
      id_jadwal_kosong: idJadwalKosong,
      tanggal: data.tanggal,
      jumlah_sesi: data.sesiIds.length,
    }
  );

  return result;
}

/**
 * Hapus semua constraint dalam rentang tanggal (untuk regenerate jadwal)
 */
async function hapusConstraintByRange(tanggalMulai, tanggalAkhir, userEmail = 'system', ip = '127.0.0.1') {
  if (!tanggalMulai || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulai)) {
    const err = new Error('Tanggal mulai wajib berformat YYYY-MM-DD');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-02';
    err.isOperational = true;
    throw err;
  }

  if (!tanggalAkhir || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalAkhir)) {
    const err = new Error('Tanggal akhir wajib berformat YYYY-MM-DD');
    err.statusCode = 400;
    err.errorCode = 'ERR-VAL-02';
    err.isOperational = true;
    throw err;
  }

  const jumlahDihapus = await constraintRepo.hapusConstraintByTanggalRange(tanggalMulai, tanggalAkhir);

  // Log audit
  await authRepository.logAudit(
    userEmail,
    'CONSTRAINT_BULK_DELETE',
    ip,
    {
      tanggalMulai,
      tanggalAkhir,
      jumlah_dihapus: jumlahDihapus,
    }
  );

  return { deleted: jumlahDihapus };
}

module.exports = {
  simpanConstraint,
  getConstraintList,
  hapusConstraint,
  updateConstraint,
  hapusConstraintByRange,
};
