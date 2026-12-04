/**
 * kepakaran.js
 * Aturan pembobotan tetap kepakaran dosen.
 * Bobot 5 = kepakaran sama persis; 4..1 = kepakaran terdekat (aturan tetap).
 * Nama kepakaran HARUS sama dengan nilai di tabel Dosen_Kepakaran.
 */
const ISHC = 'ISHC';
const CSE = 'CSE';
const DIKE = 'DIKE';
const CYBER = 'Cyber Security';
const EA = 'Enterprise Architecture';

const DAFTAR_KEPAKARAN = [ISHC, CSE, DIKE, CYBER, EA];
const BOBOT_SAMA = 5;

// ---- 5 fungsi, satu per kepakaran topik -------------------------------
const bobotISHC = () => ({ [ISHC]: BOBOT_SAMA, [CSE]: 4, [DIKE]: 3, [CYBER]: 2, [EA]: 1 });
const bobotCSE = () => ({ [CSE]: BOBOT_SAMA, [ISHC]: 4, [DIKE]: 3, [CYBER]: 2, [EA]: 1 });
const bobotDIKE = () => ({ [DIKE]: BOBOT_SAMA, [ISHC]: 4, [CSE]: 3, [CYBER]: 2, [EA]: 1 });
const bobotCyberSecurity = () => ({ [CYBER]: BOBOT_SAMA, [EA]: 4, [CSE]: 3, [ISHC]: 2, [DIKE]: 1 });
const bobotEnterpriseArchitecture = () => ({ [EA]: BOBOT_SAMA, [CYBER]: 4, [DIKE]: 3, [CSE]: 2, [ISHC]: 1 });

const FUNGSI_BOBOT = {
  [ISHC]: bobotISHC,
  [CSE]: bobotCSE,
  [DIKE]: bobotDIKE,
  [CYBER]: bobotCyberSecurity,
  [EA]: bobotEnterpriseArchitecture,
};

/** Ubah teks topik (toleran typo: syber, siber, enterprice, arcitecture, dst.) jadi nama baku, atau null. */
function normalisasiKepakaran(teks) {
  if (!teks) return null;
  const s = String(teks).toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('ishc')) return ISHC;
  if (s.includes('cse')) return CSE;
  if (s.includes('dike')) return DIKE;
  if (/(cyber|syber|siber|security|sekuriti)/.test(s)) return CYBER;
  if (/(enterprise|enterprice|architecture|arcitecture|srchitecture|^ea$)/.test(s)) return EA;
  return null;
}

/** Bobot satu kepakaran dosen terhadap kepakaran topik. 0 jika tidak dikenal. */
function bobot(kepakaranTopik, kepakaranDosen) {
  const f = FUNGSI_BOBOT[kepakaranTopik];
  return f ? f()[kepakaranDosen] || 0 : 0;
}

/** Dosen bisa punya banyak kepakaran -> ambil bobot terbesar. */
function bobotDosen(kepakaranTopik, daftarKepakaranDosen) {
  let terbaik = 0;
  for (const k of daftarKepakaranDosen || []) terbaik = Math.max(terbaik, bobot(kepakaranTopik, k));
  return terbaik;
}

module.exports = {
  DAFTAR_KEPAKARAN,
  BOBOT_SAMA,
  bobotISHC,
  bobotCSE,
  bobotDIKE,
  bobotCyberSecurity,
  bobotEnterpriseArchitecture,
  normalisasiKepakaran,
  bobot,
  bobotDosen,
};
