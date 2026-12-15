const repo = require('../repositories/jadwal.repository');
const authRepository = require('../repositories/auth.repository');
const { generateJadwal, daftarHariKerja } = require('../utils/scheduler');

async function generate({
  tanggalMulai,
  jumlahHari = 5,
  dryRun = false,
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
  });

  if (data.sesi.length === 0) {
    const e = new Error('Master sesi (dbo.Sesi) kosong. Jalankan migrasi 12_rapikan_penjadwalan.sql.');
    e.statusCode = 500;
    e.errorCode = 'ERR-SESI-KOSONG';
    e.isOperational = true;
    throw e;
  }

  const hasil = generateJadwal({
    ...data,
    tanggalMulai,
    jumlahHari,
    requireKetersediaan,
  });

  if (!dryRun && hasil.jadwal.length > 0) {
    // Penyimpanan mengecek ulang bentrok di dalam kunci transaksi; baris yang bentrok dilewati
    const { disimpan, dilewati } = await repo.simpanJadwal(hasil.jadwal);
    hasil.jadwal = disimpan;
    hasil.gagal = [...hasil.gagal, ...dilewati];
    await authRepository.logAudit(userEmail, 'JADWAL_GENERATED', ip, {
      tanggalMulai,
      total_dijadwalkan: hasil.jadwal.length,
      total_gagal: hasil.gagal.length,
      total_dilewati_bentrok: dilewati.length,
    });
  }

  return {
    dryRun,
    sesi: data.sesi.map(({ id_sesi, nama_sesi, jam_mulai, jam_selesai }) => ({ id_sesi, nama_sesi, jam_mulai, jam_selesai })),
    total_dijadwalkan: hasil.jadwal.length,
    total_gagal: hasil.gagal.length,
    ...hasil,
  };
}

async function getJadwalList(filters = {}) {
  return await repo.getJadwalList(filters);
}

module.exports = { generate, getJadwalList };
