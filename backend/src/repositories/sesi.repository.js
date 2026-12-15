/**
 * sesi.repository.js - master Sesi (dbo.Sesi).
 *
 * Satu-satunya sumber jam sesi sidang. Dipakai oleh constraint dosen (Jadwal_Kosong_Sesi.id_sesi),
 * generate jadwal (Jadwal.id_sesi) dan pengecekan ketersediaan ruangan.
 */
const { getPool } = require('../config/database');

const fmtJam = (val) => {
  if (val instanceof Date) return val.toISOString().slice(11, 16);
  return String(val || '').slice(0, 5);
};

const keMenit = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** @returns {Promise<Array<{id_sesi:number, nama_sesi:string, jam_mulai:string, jam_selesai:string, mulai:number, selesai:number}>>} */
async function getSesiList() {
  const pool = await getPool();
  const res = await pool.request().query(`
    SELECT id_sesi, nama_sesi, jam_mulai, jam_selesai
    FROM dbo.Sesi
    ORDER BY jam_mulai ASC
  `);
  return res.recordset.map((r) => {
    const jamMulai = fmtJam(r.jam_mulai);
    const jamSelesai = fmtJam(r.jam_selesai);
    return {
      id_sesi: Number(r.id_sesi),
      nama_sesi: r.nama_sesi,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      mulai: keMenit(jamMulai),
      selesai: keMenit(jamSelesai),
    };
  });
}

module.exports = { getSesiList, fmtJam, keMenit };
