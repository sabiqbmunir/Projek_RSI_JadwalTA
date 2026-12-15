/**
 * constraint.service.js - Service layer untuk constraint jadwal dosen
 */
const constraintRepo = require('../repositories/constraint.repository');
const authRepository = require('../repositories/auth.repository');
const sesiRepository = require('../repositories/sesi.repository');

/** Saring sesiIds agar hanya berisi id yang ada di master dbo.Sesi. */
async function saringSesiValid(sesiIds) {
  if (!Array.isArray(sesiIds) || sesiIds.length === 0) return [];
  const valid = new Set((await sesiRepository.getSesiList()).map((s) => s.id_sesi));
  return [...new Set(sesiIds.map(Number))].filter((id) => valid.has(id));
}

/** Pelanggaran UQ_JKD_nip_tanggal (SQL Server 2627/2601) -> 409 yang mudah dibaca. */
function petakanErrorDuplikat(err) {
  if (err && (err.number === 2627 || err.number === 2601)) {
    const e = new Error('Dosen ini sudah memiliki constraint pada tanggal tersebut. Ubah baris yang sudah ada.');
    e.statusCode = 409;
    e.errorCode = 'ERR-CONSTRAINT-DUPLIKAT';
    e.isOperational = true;
    return e;
  }
  return err;
}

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

  // Hanya sesi yang terdaftar di master dbo.Sesi
  data.sesiIds = await saringSesiValid(data.sesiIds);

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

  data.sesiIds = await saringSesiValid(data.sesiIds);

  // Update di database
  const result = await constraintRepo
    .updateConstraint(Number(idJadwalKosong), {
      tanggal: data.tanggal,
      sesiIds: data.sesiIds,
    })
    .catch((err) => {
      throw petakanErrorDuplikat(err);
    });

  if (result === null) {
    const err = new Error('Constraint jadwal dosen tidak ditemukan');
    err.statusCode = 404;
    err.errorCode = 'ERR-DAT-01';
    err.isOperational = true;
    throw err;
  }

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
