/**
 * halangan.js - aturan halangan dosen (migrasi 21).
 *
 * Dosen dianggap SELALU tersedia, kecuali ada halangan yang menutup tanggal & sesi itu:
 *   seharian = true  -> semua sesi pada setiap tanggal di rentang terhalang
 *   seharian = false -> hanya sesi yang dicatat yang terhalang
 */

/**
 * Peta halangan untuk pencarian cepat.
 * @param {Array<{nip, tanggal_mulai, tanggal_akhir, seharian, sesi:number[], alasan}>} rows  (tanggal 'YYYY-MM-DD')
 * @param {string[]} tanggalList  tanggal yang ingin diperiksa
 * @returns {Map<string, {semua:boolean, sesi:Set<number>, alasan:string[]}>} kunci "nip|tanggal"
 */
function petaHalangan(rows, tanggalList) {
  const peta = new Map();
  for (const h of rows) {
    for (const tgl of tanggalList) {
      if (tgl < h.tanggal_mulai || tgl > h.tanggal_akhir) continue;
      const key = `${h.nip}|${tgl}`;
      if (!peta.has(key)) peta.set(key, { semua: false, sesi: new Set(), alasan: [] });
      const e = peta.get(key);
      if (h.seharian) e.semua = true;
      else h.sesi.forEach((s) => e.sesi.add(Number(s)));
      if (h.alasan) e.alasan.push(h.alasan);
    }
  }
  return peta;
}

/** Apakah dosen terhalang pada tanggal & sesi tsb. */
function terhalang(peta, nip, tanggal, idSesi) {
  const e = peta.get(`${nip}|${tanggal}`);
  return Boolean(e && (e.semua || e.sesi.has(Number(idSesi))));
}

/** Alasan halangan (untuk pesan), atau ''. */
function alasanHalangan(peta, nip, tanggal) {
  const e = peta.get(`${nip}|${tanggal}`);
  return e && e.alasan.length ? e.alasan.join('; ') : '';
}

module.exports = { petaHalangan, terhalang, alasanHalangan };
