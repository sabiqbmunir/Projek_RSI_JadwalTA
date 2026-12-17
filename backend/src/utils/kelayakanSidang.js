/**
 * kelayakanSidang.js - syarat mahasiswa ikut Generate Jadwal per jenis sidang (revisi dosen).
 *
 * Upload berkas pendaftaran tidak lagi dibatasi, jadi kelayakan dicek di sini dari
 * status berkas (Berkas_Pendaftaran_*) dan Status_Sidang:
 *
 *   Jenis      Berkas Sempro  Berkas Semhas  Berkas Sidang TA  Sempro  Semhas  Sidang TA
 *   Sempro     approve        belum ada      belum ada         belum   belum   belum
 *   Semhas     approve        approve        belum ada         sudah   belum   belum
 *   Sidang TA  approve        approve        approve           sudah   sudah   belum
 *
 *   "sudah mengikuti" = status 'Lulus ...' tahap itu
 *   "belum mengikuti" = selain itu: Belum Mengikuti Sidang, Sedang Mengikuti ..., dan
 *                       Tidak Lulus ... (mahasiswa yang tidak lulus boleh sidang ulang)
 *   "belum ada"       = belum mengunggah berkas tahap itu sama sekali
 */
const JENIS_SIDANG = Object.freeze(['Sempro', 'Semhas', 'Sidang TA']);

const sudahLulus = (status) => String(status || '').trim().startsWith('Lulus ');

/**
 * @param {'Sempro'|'Semhas'|'Sidang TA'} jenis
 * @param {{status: Object<string,string>, berkas: Object<string,{ada:boolean, approve:boolean}>}} m
 */
function layakDijadwalkan(jenis, { status, berkas }) {
  const s = (j) => sudahLulus(status[j]);
  const approve = (j) => Boolean(berkas[j]?.approve);
  const ada = (j) => Boolean(berkas[j]?.ada);

  if (jenis === 'Sempro') {
    return approve('Sempro') && !ada('Semhas') && !ada('Sidang TA')
      && !s('Sempro') && !s('Semhas') && !s('Sidang TA');
  }
  if (jenis === 'Semhas') {
    return approve('Sempro') && approve('Semhas') && !ada('Sidang TA')
      && s('Sempro') && !s('Semhas') && !s('Sidang TA');
  }
  if (jenis === 'Sidang TA') {
    return approve('Sempro') && approve('Semhas') && approve('Sidang TA')
      && s('Sempro') && s('Semhas') && !s('Sidang TA');
  }
  return false;
}

module.exports = { JENIS_SIDANG, sudahLulus, layakDijadwalkan };
