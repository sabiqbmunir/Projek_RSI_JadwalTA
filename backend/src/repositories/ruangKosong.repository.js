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

      const hari = normalisasiHari(item.hari);
      const jamMulai = normalisasiJam(item.jam_mulai);
      const jamSelesai = normalisasiJam(item.jam_akhir);
      if (!hari || !jamMulai || !jamSelesai || jamSelesai <= jamMulai) continue;

      // Pola kosong MINGGUAN: satu baris per ruangan + hari + jam mulai
      await new sql.Request(tx)
        .input('id_ruangan', sql.Int, idRuangan)
        .input('hari', sql.NVarChar(10), hari)
        .input('jam_mulai', sql.VarChar(5), jamMulai)
        .input('jam_selesai', sql.VarChar(5), jamSelesai)
        .input('keterangan', sql.NVarChar(200), `Sync Google Sheets - ${hari} Sesi ${item.sesi}`)
        .query(`
          IF NOT EXISTS (
            SELECT 1 FROM dbo.Jadwal_Kosong_Ruangan
            WHERE id_ruangan = @id_ruangan AND hari = @hari AND jam_mulai = CAST(@jam_mulai AS TIME(0))
          )
            INSERT INTO dbo.Jadwal_Kosong_Ruangan (id_ruangan, hari, jam_mulai, jam_selesai, keterangan)
            VALUES (@id_ruangan, @hari, CAST(@jam_mulai AS TIME(0)), CAST(@jam_selesai AS TIME(0)), @keterangan)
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
    await tx.rollback().catch(() => {}); // jangan sampai menutupi error asli
    throw err;
  }
}

const NAMA_HARI = {
  senin: 'Senin', selasa: 'Selasa', rabu: 'Rabu', kamis: 'Kamis',
  jumat: 'Jumat', sabtu: 'Sabtu', minggu: 'Minggu',
};

/** "Jum'at" / " kamis " -> "Jumat" / "Kamis"; null bila tidak dikenali. */
function normalisasiHari(namaHari) {
  return NAMA_HARI[String(namaHari || '').toLowerCase().replace(/[^a-z]/g, '')] || null;
}

/** "7.30" / "07:30" -> "07:30"; null bila tidak valid. */
function normalisasiJam(jam) {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(jam || '').trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

module.exports = {
  getIdRuanganByNama,
  buatRuanganBaru,
  getRuanganBelumAda,
  hapusSemuaJadwalKosongRuangan,
  simpanJadwalKosongRuangan,
  normalisasiHari,
  normalisasiJam,
};
