/**
 * pemakaianRuangan.js - aturan ketersediaan ruangan (migrasi 22).
 *
 * Ruangan dianggap SELALU kosong, kecuali ada pemakaian yang beririsan dengan jam sesi:
 *   - mingguan : hari sama (Senin..Sabtu), dan tanggal di dalam tanggal_mulai..tanggal_akhir bila diisi
 *   - tanggal  : hari NULL, tanggal di dalam tanggal_mulai..tanggal_akhir
 * Jam beririsan bila pemakaian.mulai < sesi.selesai dan pemakaian.selesai > sesi.mulai.
 */
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const keMenit = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
const namaHari = (tanggal) => NAMA_HARI[new Date(`${tanggal}T00:00:00Z`).getUTCDay()];

/**
 * @param {Array<{id_ruangan, hari, tanggal_mulai, tanggal_akhir, jam_mulai, jam_selesai, keterangan}>} rows
 *        tanggal 'YYYY-MM-DD' atau null, jam 'HH:MM'
 * @returns {Map<number, Array>} id_ruangan -> daftar pemakaian (dengan menit)
 */
function petaPemakaian(rows) {
  const peta = new Map();
  for (const p of rows) {
    const id = Number(p.id_ruangan);
    if (!peta.has(id)) peta.set(id, []);
    peta.get(id).push({ ...p, mulai: keMenit(p.jam_mulai), selesai: keMenit(p.jam_selesai) });
  }
  return peta;
}

/**
 * Pemakaian pertama yang membuat ruangan tidak bisa dipakai pada tanggal & sesi tsb, atau null.
 * @param {{mulai:number, selesai:number}} sesi  menit sejak 00:00
 */
function pemakaianPada(peta, idRuangan, tanggal, { mulai, selesai }) {
  const hari = namaHari(tanggal);
  for (const p of peta.get(Number(idRuangan)) || []) {
    if (p.hari && p.hari !== hari) continue;
    if (p.tanggal_mulai && tanggal < p.tanggal_mulai) continue;
    if (p.tanggal_akhir && tanggal > p.tanggal_akhir) continue;
    if (p.mulai < selesai && p.selesai > mulai) return p;
  }
  return null;
}

const ruanganKosong = (peta, idRuangan, tanggal, sesi) => !pemakaianPada(peta, idRuangan, tanggal, sesi);

module.exports = { NAMA_HARI, keMenit, namaHari, petaPemakaian, pemakaianPada, ruanganKosong };
