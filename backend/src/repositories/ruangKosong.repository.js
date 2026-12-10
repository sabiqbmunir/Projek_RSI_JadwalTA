/**
 * ruangKosong.repository.js - Repository untuk sync jadwal kosong ruangan dari Google Sheets
 */
const { getPool, getSql } = require('../config/database');

/**
 * Ambil id_ruangan berdasarkan nama_ruangan
 * @param {string} namaRuangan 
 * @returns {Promise<number|null>}
 */
async function getIdRuanganByNama(namaRuangan) {
  const pool = await getPool();
  const sql = getSql();

  const result = await pool.request()
    .input('nama', sql.NVarChar(100), namaRuangan)
    .query(`
      SELECT TOP 1 id_ruangan
      FROM dbo.Ruangan
      WHERE nama_ruangan = @nama
      ORDER BY id_ruangan ASC
    `);

  return result.recordset.length > 0 ? result.recordset[0].id_ruangan : null;
}

/**
 * Buat ruangan baru jika belum ada
 * @param {string} namaRuangan 
 * @returns {Promise<number>} id_ruangan yang baru dibuat
 */
async function buatRuanganBaru(namaRuangan) {
  const pool = await getPool();
  const sql = getSql();

  const result = await pool.request()
    .input('nama', sql.NVarChar(100), namaRuangan)
    .query(`
      INSERT INTO dbo.Ruangan (nama_ruangan)
      OUTPUT inserted.id_ruangan
      VALUES (@nama)
    `);

  return result.recordset[0].id_ruangan;
}

/**
 * Dapatkan semua ruangan yang belum ada di database
 * @param {Array<string>} namaRuanganList 
 * @returns {Promise<Array<string>>}
 */
async function getRuanganBelumAda(namaRuanganList) {
  if (namaRuanganList.length === 0) return [];

  const pool = await getPool();
  const sql = getSql();

  // Build IN clause safely
  const placeholders = namaRuanganList.map((_, idx) => `@nama${idx}`).join(',');
  const request = pool.request();
  
  namaRuanganList.forEach((nama, idx) => {
    request.input(`nama${idx}`, sql.NVarChar(100), nama);
  });

  const result = await request.query(`
    WITH NamaList AS (
      ${namaRuanganList.map((_, idx) => `SELECT @nama${idx} AS nama`).join(' UNION ALL ')}
    )
    SELECT nl.nama
    FROM NamaList nl
    WHERE NOT EXISTS (
      SELECT 1 FROM dbo.Ruangan r WHERE r.nama_ruangan = nl.nama
    )
  `);

  return result.recordset.map(r => r.nama);
}

/**
 * Hapus semua data jadwal kosong ruangan (untuk re-sync)
 * @returns {Promise<number>} jumlah row yang dihapus
 */
async function hapusSemuaJadwalKosongRuangan() {
  const pool = await getPool();

  const result = await pool.request().query(`
    DELETE FROM dbo.Jadwal_Kosong_Ruangan
  `);

  return result.rowsAffected[0] || 0;
}

/**
 * Simpan jadwal kosong ruangan dari Google Sheets ke database
 * Menggunakan transaksi untuk data consistency
 * 
 * @param {Array} data - Array of {ruang, hari, sesi, jam_mulai, jam_akhir}
 * @param {Object} options
 * @param {boolean} options.buatRuangBaru - Auto-create ruangan jika belum ada
 * @returns {Promise<Object>} {dimasukkan, ruangTidakCocok, ruangBaru}
 */
async function simpanJadwalKosongRuangan(data, { buatRuangBaru = false } = {}) {
  const pool = await getPool();
  const sql = getSql();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin();

    // Dapatkan nama-nama ruangan unik dari data
    const namaRuanganUnik = [...new Set(data.map(d => d.ruang))];

    // Cek ruangan yang belum ada
    const ruangBelumAda = await getRuanganBelumAda(namaRuanganUnik);

    // Buat ruangan baru jika opsi aktif
    const ruangBaru = [];
    if (buatRuangBaru && ruangBelumAda.length > 0) {
      for (const namaRuangan of ruangBelumAda) {
        const idBaru = await new sql.Request(tx)
          .input('nama', sql.NVarChar(100), namaRuangan)
          .query(`
            INSERT INTO dbo.Ruangan (nama_ruangan)
            OUTPUT inserted.id_ruangan
            VALUES (@nama)
          `);
        
        ruangBaru.push({
          nama: namaRuangan,
          id_ruangan: idBaru.recordset[0].id_ruangan,
        });
      }
    }

    // Hapus semua jadwal kosong lama
    await new sql.Request(tx).query(`
      DELETE FROM dbo.Jadwal_Kosong_Ruangan
    `);

    // Mapping nama ruangan ke id_ruangan
    const ruanganMap = new Map();
    for (const namaRuangan of namaRuanganUnik) {
      const result = await new sql.Request(tx)
        .input('nama', sql.NVarChar(100), namaRuangan)
        .query(`
          SELECT TOP 1 id_ruangan
          FROM dbo.Ruangan
          WHERE nama_ruangan = @nama
          ORDER BY id_ruangan ASC
        `);
      
      if (result.recordset.length > 0) {
        ruanganMap.set(namaRuangan, result.recordset[0].id_ruangan);
      }
    }

    // Insert jadwal kosong baru
    let dimasukkan = 0;
    const ruangTidakCocok = [];

    for (const item of data) {
      const idRuangan = ruanganMap.get(item.ruang);

      if (!idRuangan) {
        // Ruangan tidak ditemukan
        if (!ruangTidakCocok.includes(item.ruang)) {
          ruangTidakCocok.push(item.ruang);
        }
        continue;
      }

      // Konversi hari ke format tanggal
      // Untuk sementara kita gunakan tanggal relatif dari minggu ini
      const tanggal = getNextDateForDay(item.hari);

      // Insert ke Jadwal_Kosong_Ruangan
      const resJKR = await new sql.Request(tx)
        .input('id_ruangan', sql.Int, idRuangan)
        .input('hari_tanggal', sql.Date, tanggal)
        .input('keterangan', sql.NVarChar(200), `Sync dari Google Sheets - ${item.hari} Sesi ${item.sesi}`)
        .query(`
          -- Cek apakah sudah ada entry untuk ruangan dan tanggal ini
          IF NOT EXISTS (
            SELECT 1 FROM dbo.Jadwal_Kosong_Ruangan
            WHERE id_ruangan = @id_ruangan AND hari_tanggal = @hari_tanggal
          )
          BEGIN
            INSERT INTO dbo.Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
            OUTPUT inserted.id_jadwal_kosong_ruangan
            VALUES (@id_ruangan, @hari_tanggal, @keterangan)
          END
          ELSE
          BEGIN
            SELECT id_jadwal_kosong_ruangan
            FROM dbo.Jadwal_Kosong_Ruangan
            WHERE id_ruangan = @id_ruangan AND hari_tanggal = @hari_tanggal
          END
        `);

      if (resJKR.recordset.length === 0) continue;

      const idJadwalKosongRuangan = resJKR.recordset[0].id_jadwal_kosong_ruangan;

      // Insert sesi
      await new sql.Request(tx)
        .input('id_jkr', sql.Int, idJadwalKosongRuangan)
        .input('sesi_jam', sql.NVarChar(30), `Sesi ${item.sesi} (${item.jam_mulai}-${item.jam_akhir})`)
        .query(`
          IF NOT EXISTS (
            SELECT 1 FROM dbo.Jadwal_Kosong_Ruangan_Sesi
            WHERE id_jadwal_kosong_ruangan = @id_jkr AND sesi_jam = @sesi_jam
          )
          BEGIN
            INSERT INTO dbo.Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
            VALUES (@id_jkr, @sesi_jam)
          END
        `);

      dimasukkan++;
    }

    await tx.commit();

    return {
      dimasukkan,
      ruangTidakCocok: buatRuangBaru ? [] : ruangTidakCocok,
      ruangBaru,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

/**
 * Helper: Dapatkan tanggal untuk hari tertentu di minggu ini atau minggu depan
 * @param {string} namaHari - "Senin", "Selasa", etc.
 * @returns {Date}
 */
function getNextDateForDay(namaHari) {
  const hariMap = {
    'senin': 1,
    'selasa': 2,
    'rabu': 3,
    'kamis': 4,
    'jumat': 5,
    'sabtu': 6,
    'minggu': 0,
  };

  const targetDay = hariMap[namaHari.toLowerCase()];
  if (targetDay === undefined) {
    throw new Error(`Nama hari tidak valid: ${namaHari}`);
  }

  const today = new Date();
  const currentDay = today.getDay();
  
  // Hitung selisih hari
  let daysToAdd = targetDay - currentDay;
  if (daysToAdd <= 0) {
    daysToAdd += 7; // Minggu depan
  }

  const result = new Date(today);
  result.setDate(today.getDate() + daysToAdd);
  return result;
}

module.exports = {
  getIdRuanganByNama,
  buatRuanganBaru,
  getRuanganBelumAda,
  hapusSemuaJadwalKosongRuangan,
  simpanJadwalKosongRuangan,
};
