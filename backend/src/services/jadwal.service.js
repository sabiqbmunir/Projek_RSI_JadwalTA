/**
 * jadwal.service.js - Generate Jadwal (Sempro, Sidang TA, dan SidangTA_Rekognisi sekaligus; Semhas tidak dijadwalkan).
 *
 * Alur (revisi):
 *   1. generate() = PREVIEW: menyusun jadwal semua jenis sidang dari tanggal mulai, tanpa menyimpan.
 *      Admin bisa Preview berkali-kali; setiap Preview menyusun ulang dari data terbaru.
 *   2. simpan()   = menyimpan PERSIS jadwal hasil Preview yang dikirim frontend. Setiap baris
 *      diperiksa ulang terhadap data terbaru (syarat mahasiswa, susunan dosen, halangan dosen,
 *      pemakaian ruangan, bentrok); baris yang tidak lolos dilewati beserta alasannya.
 */
const repo = require('../repositories/jadwal.repository');
const authRepository = require('../repositories/auth.repository');
const { generateJadwal, daftarHariKerja, MAKS_HARI_KERJA, JUMLAH_PEMBIMBING, JUMLAH_SESI, JUMLAH_PENGUJI } = require('../utils/scheduler');
const { terhalang } = require('../utils/halangan');
const { ruanganKosong } = require('../utils/pemakaianRuangan');

function galat(message, statusCode, errorCode) {
  return Object.assign(new Error(message), { statusCode, errorCode, isOperational: true });
}

const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const URUT_JENIS = ['Sempro', 'Sidang TA', 'SidangTA_Rekognisi'];

/** { Sempro: n, 'Sidang TA': n, SidangTA_Rekognisi: n } */
const hitungPerJenis = (rows) =>
  Object.fromEntries(URUT_JENIS.map((j) => [j, rows.filter((r) => r.jenis_sidang === j).length]));

async function pastikanTidakTerkunci() {
  if ((await repo.hitungJadwalBelumSelesai()) > 0) throw repo.galatGenerateTerkunci();
}

/** PREVIEW: menyusun jadwal semua jenis sidang, tidak menyimpan apa pun. */
async function generate({ tanggalMulai }) {
  await pastikanTidakTerkunci();

  const hari = daftarHariKerja(tanggalMulai, MAKS_HARI_KERJA);
  const data = await repo.ambilData({
    tanggalAwal: hari[0].tanggal,
    tanggalAkhir: hari[hari.length - 1].tanggal,
  });
  if (data.sesi.length === 0) {
    throw galat('Master sesi (dbo.Sesi) kosong. Jalankan migrasi 12_rapikan_penjadwalan.sql.', 500, 'ERR-SESI-KOSONG');
  }

  const hasil = generateJadwal({ ...data, tanggalMulai, jumlahHari: MAKS_HARI_KERJA });
  const tanggalTerakhir = hasil.jadwal.reduce((a, j) => (j.tanggal > a ? j.tanggal : a), '');

  return {
    dryRun: true,
    tanggal_mulai: tanggalMulai,
    tanggal_terakhir: tanggalTerakhir || null,
    maks_hari_kerja: MAKS_HARI_KERJA,
    sesi: data.sesi.map(({ id_sesi, nama_sesi, jam_mulai, jam_selesai }) => ({ id_sesi, nama_sesi, jam_mulai, jam_selesai })),
    total_dijadwalkan: hasil.jadwal.length,
    total_gagal: hasil.gagal.length,
    per_jenis: hitungPerJenis(hasil.jadwal),
    ...hasil,
  };
}

/**
 * Simpan jadwal hasil Preview. Data dari frontend tidak dipercaya begitu saja: setiap baris
 * dicocokkan ulang dengan data terbaru sebelum disimpan dalam satu transaksi.
 * @param {Array<{nim, jenis_sidang, tanggal, id_sesi, id_ruangan, dosen:string[]}>} kiriman
 */
async function simpan({ jadwal: kiriman, userEmail = 'system', ip = '127.0.0.1' }) {
  await pastikanTidakTerkunci();

  const tanggalList = kiriman.map((j) => j.tanggal).sort();
  const data = await repo.ambilData({ tanggalAwal: tanggalList[0], tanggalAkhir: tanggalList[tanggalList.length - 1] });
  const kandidat = new Map(data.mahasiswa.map((m) => [m.nim, m]));
  const dosenMap = new Map(data.dosen.map((d) => [d.nip, d]));
  const ruanganMap = new Map(data.ruangan.map((r) => [Number(r.id_ruangan), r]));
  const sesiMap = new Map(data.sesi.map((s) => [Number(s.id_sesi), s]));
  const sesiOrdered = [...data.sesi].sort((a, b) => a.mulai - b.mulai || a.id_sesi - b.id_sesi);
  const sesiIdxMap = new Map(sesiOrdered.map((s, idx) => [Number(s.id_sesi), idx]));
  const hariIni = hariIniWib();

  const valid = [];
  const ditolak = [];
  const pakaiRuang = new Set(data.ruanganTerpakai);
  const pakaiDosen = new Set(data.dosenTerpakai);
  const sudahDiproses = new Set();

  for (const k of kiriman) {
    const m = kandidat.get(k.nim);
    const tolak = (alasan) => ditolak.push({ nim: k.nim, nama: m?.nama || k.nim, jenis_sidang: k.jenis_sidang, alasan });
    const startIdx = sesiIdxMap.get(Number(k.id_sesi));
    const butuhSesi = JUMLAH_SESI[k.jenis_sidang] || 1;
    const slotSesi = startIdx !== undefined && startIdx + butuhSesi <= sesiOrdered.length
      ? sesiOrdered.slice(startIdx, startIdx + butuhSesi)
      : null;
    const slotUtuh = slotSesi && slotSesi.every((ss, idx) => idx === 0
      || (ss.mulai === slotSesi[idx - 1].selesai && ss.id_sesi === slotSesi[idx - 1].id_sesi + 1));
    const r = ruanganMap.get(Number(k.id_ruangan));
    const hari = new Date(`${k.tanggal}T00:00:00Z`).getUTCDay();

    if (sudahDiproses.has(k.nim)) { tolak('Mahasiswa muncul lebih dari sekali dalam kiriman'); continue; }
    sudahDiproses.add(k.nim);
    if (!m || m.jenis_sidang !== k.jenis_sidang) {
      tolak(`Tidak lagi memenuhi syarat ${k.jenis_sidang} atau sudah punya jadwal (data berubah sejak Preview)`);
      continue;
    }
    if (!m.kepakaran) { tolak('Topik/kepakaran skripsi tidak dikenali'); continue; }
    if (!slotUtuh || !r) {
      tolak(butuhSesi > 1 ? `Sesi (${butuhSesi} sesi berturut-turut) atau ruangan tidak ditemukan` : 'Sesi atau ruangan tidak ditemukan');
      continue;
    }
    const sesiAwal = slotSesi[0];
    const sesiAkhir = slotSesi[slotSesi.length - 1];
    if (k.id_sesi_selesai !== undefined && Number(k.id_sesi_selesai) !== sesiAkhir.id_sesi) {
      tolak(`Rentang sesi ${k.jenis_sidang} wajib ${butuhSesi} jam berturut-turut`);
      continue;
    }
    if (k.tanggal < hariIni || hari === 0 || hari === 6) { tolak('Tanggal sudah lewat atau bukan hari kerja'); continue; }

    const nPemb = JUMLAH_PEMBIMBING[k.jenis_sidang];
    const pembimbing = k.dosen.slice(0, nPemb);
    const penguji = k.dosen.slice(nPemb);
    const pembSeharusnya = m.pembimbing.slice(0, nPemb);
    if (k.dosen.length !== nPemb + JUMLAH_PENGUJI || pembimbing.join('|') !== pembSeharusnya.join('|')) {
      tolak(`Susunan dosen tidak sesuai (${k.jenis_sidang}: ${nPemb} pembimbing + ${JUMLAH_PENGUJI} penguji)`);
      continue;
    }
    if (new Set(k.dosen).size !== k.dosen.length || penguji.some((nip) => !dosenMap.has(nip) || m.pembimbing.includes(nip))) {
      tolak('Penguji tidak valid (dosen tidak dikenal, ganda, atau pembimbing mahasiswa ini)');
      continue;
    }
    const halangan = k.dosen.filter((nip) => slotSesi.some((ss) => terhalang(data.halanganDosen, nip, k.tanggal, ss.id_sesi)));
    if (halangan.length) { tolak(`Berhalangan pada slot ini: ${halangan.map((n) => dosenMap.get(n)?.nama || n).join(', ')}`); continue; }
    if (!slotSesi.every((ss) => ruanganKosong(data.pemakaianRuangan, r.id_ruangan, k.tanggal, ss))) {
      tolak(`Ruangan ${r.nama_ruangan} sedang dipakai pada slot ini`);
      continue;
    }
    if (slotSesi.some((ss) => pakaiRuang.has(`${r.id_ruangan}|${k.tanggal}|${ss.id_sesi}`))) {
      tolak(`Ruangan ${r.nama_ruangan} sudah terpakai pada slot ini`);
      continue;
    }
    const sibuk = k.dosen.filter((nip) => slotSesi.some((ss) => pakaiDosen.has(`${nip}|${k.tanggal}|${ss.id_sesi}`)));
    if (sibuk.length) { tolak(`Sudah menguji pada slot ini: ${sibuk.map((n) => dosenMap.get(n)?.nama || n).join(', ')}`); continue; }

    slotSesi.forEach((ss) => {
      pakaiRuang.add(`${r.id_ruangan}|${k.tanggal}|${ss.id_sesi}`);
      k.dosen.forEach((nip) => pakaiDosen.add(`${nip}|${k.tanggal}|${ss.id_sesi}`));
    });
    // Disusun ulang dari data server; nama/jam dari frontend tidak dipakai
    valid.push({
      nim: m.nim,
      nama: m.nama,
      jenis_sidang: m.jenis_sidang,
      tanggal: k.tanggal,
      id_sesi: sesiAwal.id_sesi,
      id_sesi_selesai: sesiAkhir.id_sesi,
      nama_sesi: sesiAwal.id_sesi === sesiAkhir.id_sesi ? sesiAwal.nama_sesi : `${sesiAwal.nama_sesi} - ${sesiAkhir.nama_sesi}`,
      jam_mulai: sesiAwal.jam_mulai,
      jam_selesai: sesiAkhir.jam_selesai,
      id_ruangan: r.id_ruangan,
      nama_ruangan: r.nama_ruangan,
      pembimbing,
      dosen: k.dosen,
    });
  }

  // Bentrok terakhir dicek ulang di dalam kunci transaksi (mis. dua admin menyimpan bersamaan)
  const { disimpan, dilewati } = valid.length ? await repo.simpanJadwal(valid) : { disimpan: [], dilewati: [] };
  const semuaDitolak = [...ditolak, ...dilewati];

  await authRepository.logAudit(userEmail, 'JADWAL_GENERATED', ip, {
    total_disimpan: disimpan.length,
    total_ditolak: semuaDitolak.length,
    per_jenis: hitungPerJenis(disimpan),
  });

  return {
    total_disimpan: disimpan.length,
    total_ditolak: semuaDitolak.length,
    per_jenis: hitungPerJenis(disimpan),
    disimpan: disimpan.map(({ nim, nama, jenis_sidang, tanggal, id_sesi, id_sesi_selesai, id_ruangan }) => ({
      nim, nama, jenis_sidang, tanggal, id_sesi, id_sesi_selesai, id_ruangan,
    })),
    ditolak: semuaDitolak,
  };
}

async function getJadwalList(filters = {}) {
  return await repo.getJadwalList(filters);
}

/** "Hapus hasil generate": semua jenis (atau satu jenis bila disebut); data tetap di database sebagai arsip. */
async function arsipkan({ jenisSidang = null, userEmail = 'system', ip = '127.0.0.1' }) {
  return repo.arsipkanJadwal({ jenisSidang, userEmail, ip });
}

module.exports = { generate, simpan, getJadwalList, arsipkan };
