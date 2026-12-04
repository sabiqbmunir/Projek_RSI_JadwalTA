const repo = require('../repositories/jadwal.repository');
const authRepository = require('../repositories/auth.repository');
const { generateJadwal, daftarHariKerja } = require('../utils/scheduler');

async function generate({
  tanggalMulai,
  jumlahHari = 5,
  dryRun = false,
  jamMulaiPertama = '08:00',
  durasiMenit = 60,
  jumlahSesi = 9,
  requireKetersediaan = true,
  userEmail = 'system',
  ip = '127.0.0.1',
}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulai || '')) {
    const e = new Error('tanggalMulai wajib berformat YYYY-MM-DD');
    e.statusCode = 400;
    e.errorCode = 'ERR-VAL-01';
    e.isOperational = true;
    throw e;
  }

  const hari = daftarHariKerja(tanggalMulai, jumlahHari);
  const data = await repo.ambilData({
    tanggalAwal: hari[0].tanggal,
    tanggalAkhir: hari[hari.length - 1].tanggal,
    jamMulaiPertama,
    durasiMenit,
    jumlahSesi,
  });

  const hasil = generateJadwal({
    ...data,
    tanggalMulai,
    jumlahHari,
    jamMulaiPertama,
    durasiMenit,
    jumlahSesi,
    requireKetersediaan,
  });

  if (!dryRun && hasil.jadwal.length > 0) {
    await repo.simpanJadwal(hasil.jadwal);
    await authRepository.logAudit(userEmail, 'JADWAL_GENERATED', ip, {
      tanggalMulai,
      total_dijadwalkan: hasil.jadwal.length,
      total_gagal: hasil.gagal.length,
    });
  }

  return {
    dryRun,
    total_dijadwalkan: hasil.jadwal.length,
    total_gagal: hasil.gagal.length,
    ...hasil,
  };
}

async function getJadwalList(filters = {}) {
  return await repo.getJadwalList(filters);
}

module.exports = { generate, getJadwalList };
