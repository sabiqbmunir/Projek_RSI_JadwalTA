/**
 * scheduler.js  (algoritma murni, tanpa akses database)
 *
 * Urutan: per HARI kerja -> per RUANGAN (urut id_ruangan) -> per SESI (master dbo.Sesi, urut jam).
 * Tiap slot (tanggal, ruangan, sesi) diisi paling banyak SATU mahasiswa.
 *
 * Constraint:
 *  - satu mahasiswa hanya satu kali dijadwalkan per proses
 *  - Sempro = 1 sesi (1 jam), Sidang TA & SidangTA_Rekognisi = 2 sesi berurutan (2 jam); Semhas tidak dijadwalkan
 *  - satu ruangan tidak bentrok (tanggal + rentang sesi)
 *  - satu dosen tidak menguji dua kali pada tanggal + sesi yang sama
 *  - Sempro: 1 pembimbing + 2 penguji = 3 dosen; Sidang TA / SidangTA_Rekognisi: 2 pembimbing + 2 penguji = 4 dosen
 *  - dosen dianggap selalu tersedia, kecuali berhalangan pada tanggal & sesi itu (Halangan_Dosen)
 *  - ruangan dianggap kosong, kecuali ada pemakaian yang beririsan dengan jam sesi (Pemakaian_Ruangan)
 */
const { bobotDosen } = require('./kepakaran');

/** Batas pencarian slot: dari tanggal mulai, paling jauh sekian hari kerja (Sabtu-Minggu tidak dijadwalkan). */
const MAKS_HARI_KERJA = 20;

/**
 * Susunan dosen & durasi per jenis sidang:
 *   Sempro                      : 1 sesi (1 jam), 1 pembimbing + 2 penguji = 3 dosen
 *   Sidang TA & SidangTA_Rekognisi: 2 sesi berurutan (2 jam), 2 pembimbing + 2 penguji = 4 dosen
 */
const JUMLAH_PEMBIMBING = Object.freeze({ Sempro: 1, Semhas: 1, 'Sidang TA': 2, SidangTA_Rekognisi: 2 });
const JUMLAH_SESI = Object.freeze({ Sempro: 1, Semhas: 1, 'Sidang TA': 2, SidangTA_Rekognisi: 2 });
const JUMLAH_PENGUJI = 2;
/** Prioritas slot: tahap paling akhir didahulukan. */
const PRIORITAS_JENIS = Object.freeze({ 'Sidang TA': 0, SidangTA_Rekognisi: 1, Semhas: 2, Sempro: 3 });
const { terhalang } = require('./halangan');
const { ruanganKosong } = require('./pemakaianRuangan');

const fmtTanggal = (d) => d.toISOString().slice(0, 10);
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function daftarHariKerja(tanggalMulai, jumlahHari) {
  const hasil = [];
  const d = new Date(`${tanggalMulai}T00:00:00Z`);
  while (hasil.length < jumlahHari) {
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) hasil.push({ tanggal: fmtTanggal(d), hari: NAMA_HARI[w] });
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return hasil;
}

/**
 * @param {object} p
 * @param {string} p.tanggalMulai            'YYYY-MM-DD'
 * @param {number} p.jumlahHari              jumlah hari kerja
 * @param {Array}  p.sesi                    master Sesi [{id_sesi, nama_sesi, jam_mulai, jam_selesai, mulai, selesai}]
 * @param {Array}  p.mahasiswa               [{nim,nama,jenis_sidang,kepakaran|null,pembimbing:[nip..]}]
 * @param {Array}  p.ruangan                 [{id_ruangan,nama_ruangan}]
 * @param {Array}  p.dosen                   [{nip,nama,kepakaran:[..]}]
 * @param {Map}    p.halanganDosen           Map("nip|tanggal" -> {semua, sesi:Set}) dari utils/halangan.js
 * @param {Map}    p.pemakaianRuangan        Map(id_ruangan -> pemakaian) dari utils/pemakaianRuangan.js
 * @param {Set}    p.ruanganTerpakai         Set("id_ruangan|tanggal|id_sesi")  (jadwal tersimpan)
 * @param {Set}    p.dosenTerpakai           Set("nip|tanggal|id_sesi")          (jadwal tersimpan)
 */
function generateJadwal(p) {
  const {
    tanggalMulai,
    jumlahHari = MAKS_HARI_KERJA,
    sesi = [],
    mahasiswa,
    ruangan,
    dosen,
    halanganDosen = new Map(),
    pemakaianRuangan = new Map(),
    ruanganTerpakai = new Set(),
    dosenTerpakai = new Set(),
  } = p;

  const jadwal = [];
  const gagal = [];
  const bebanUji = new Map(dosen.map((d) => [d.nip, 0]));
  const roomBusy = new Set(ruanganTerpakai);
  const dosenBusy = new Set(dosenTerpakai);

  // Validasi awal -> antrian FIFO
  const antrian = [];
  for (const m of mahasiswa) {
    if (!m.kepakaran) {
      gagal.push({
        nim: m.nim,
        nama: m.nama,
        alasan: m.topik
          ? `Topik "${m.topik}" bukan salah satu dari 5 kepakaran: pembimbing perlu memilih ulang di menu Kepakaran Skripsi`
          : 'Topik/kepakaran skripsi belum diisi pembimbing (menu Kepakaran Skripsi)',
      });
    } else if ((m.pembimbing || []).length < (JUMLAH_PEMBIMBING[m.jenis_sidang] || 2)) {
      gagal.push({ nim: m.nim, nama: m.nama, alasan: `Pembimbing disetujui kurang dari ${JUMLAH_PEMBIMBING[m.jenis_sidang] || 2}` });
    } else {
      antrian.push(m);
    }
  }
  // Sidang TA dulu, lalu SidangTA_Rekognisi, lalu Sempro; dalam satu jenis urutan semula (NIM)
  antrian.sort((a, b) => (PRIORITAS_JENIS[a.jenis_sidang] ?? 9) - (PRIORITAS_JENIS[b.jenis_sidang] ?? 9));

  const dosenBebas = (nip, tgl, idSesi) => {
    if (dosenBusy.has(`${nip}|${tgl}|${idSesi}`)) return false;
    return !terhalang(halanganDosen, nip, tgl, idSesi);
  };

  const cobaSlot = (m, tgl, slotSesi) => {
    const pemb = m.pembimbing.slice(0, JUMLAH_PEMBIMBING[m.jenis_sidang] || 2);
    if (!slotSesi.every((ss) => pemb.every((nip) => dosenBebas(nip, tgl, ss.id_sesi)))) return null;

    // Penguji: kepakaran sama (bobot 5) didahulukan, lalu bobot tertinggi berikutnya.
    // Pembimbing lain yang tidak ikut menguji (mis. Pembimbing 2 pada Sempro) tidak dijadikan penguji.
    const semuaPembimbing = m.pembimbing || [];
    const kandidat = dosen
      .filter((d) => !semuaPembimbing.includes(d.nip) && slotSesi.every((ss) => dosenBebas(d.nip, tgl, ss.id_sesi)))
      .map((d) => ({ nip: d.nip, nama: d.nama, bobot: bobotDosen(m.kepakaran, d.kepakaran) }))
      .filter((d) => d.bobot > 0)
      .sort((a, b) => b.bobot - a.bobot || bebanUji.get(a.nip) - bebanUji.get(b.nip) || a.nip.localeCompare(b.nip));

    if (kandidat.length < JUMLAH_PENGUJI) return null;
    return { pembimbing: pemb, penguji: kandidat.slice(0, JUMLAH_PENGUJI) };
  };

  const daftarSesi = [...sesi].sort((a, b) => a.mulai - b.mulai || a.id_sesi - b.id_sesi);
  const ambilSlotSesi = (si, butuhSesi) => {
    if (si + butuhSesi > daftarSesi.length) return null;
    const slice = daftarSesi.slice(si, si + butuhSesi);
    for (let k = 1; k < slice.length; k++) {
      if (slice[k].mulai !== slice[k - 1].selesai || slice[k].id_sesi !== slice[k - 1].id_sesi + 1) {
        return null;
      }
    }
    return slice;
  };

  outer:
  for (const { tanggal, hari } of daftarHariKerja(tanggalMulai, jumlahHari)) {
    for (const r of [...ruangan].sort((a, b) => a.id_ruangan - b.id_ruangan)) {
      for (let si = 0; si < daftarSesi.length; si++) {
        if (antrian.length === 0) break outer;
        const s = daftarSesi[si];

        if (roomBusy.has(`${r.id_ruangan}|${tanggal}|${s.id_sesi}`)) continue;
        if (!ruanganKosong(pemakaianRuangan, r.id_ruangan, tanggal, s)) continue;

        for (let i = 0; i < antrian.length; i++) {
          const m = antrian[i];
          const butuhSesi = JUMLAH_SESI[m.jenis_sidang] || 1;
          const slotSesi = ambilSlotSesi(si, butuhSesi);
          if (!slotSesi) continue;
          if (!slotSesi.every((ss) => !roomBusy.has(`${r.id_ruangan}|${tanggal}|${ss.id_sesi}`)
            && ruanganKosong(pemakaianRuangan, r.id_ruangan, tanggal, ss))) continue;

          const hasil = cobaSlot(m, tanggal, slotSesi);
          if (!hasil) continue;

          const semuaNip = [...hasil.pembimbing, ...hasil.penguji.map((x) => x.nip)];
          slotSesi.forEach((ss) => {
            semuaNip.forEach((nip) => {
              dosenBusy.add(`${nip}|${tanggal}|${ss.id_sesi}`);
            });
            roomBusy.add(`${r.id_ruangan}|${tanggal}|${ss.id_sesi}`);
          });
          semuaNip.forEach((nip) => {
            bebanUji.set(nip, (bebanUji.get(nip) || 0) + slotSesi.length);
          });

          const sesiAwal = slotSesi[0];
          const sesiAkhir = slotSesi[slotSesi.length - 1];
          jadwal.push({
            nim: m.nim,
            nama: m.nama,
            jenis_sidang: m.jenis_sidang,
            kepakaran: m.kepakaran,
            hari,
            tanggal,
            id_sesi: sesiAwal.id_sesi,
            id_sesi_selesai: sesiAkhir.id_sesi,
            nama_sesi: sesiAwal.id_sesi === sesiAkhir.id_sesi
              ? sesiAwal.nama_sesi
              : `${sesiAwal.nama_sesi} - ${sesiAkhir.nama_sesi}`,
            jam_mulai: sesiAwal.jam_mulai,
            jam_selesai: sesiAkhir.jam_selesai,
            id_ruangan: r.id_ruangan,
            nama_ruangan: r.nama_ruangan,
            pembimbing: hasil.pembimbing,
            pembimbing_detail: hasil.pembimbing.map((nip) => ({ nip, nama: dosen.find((d) => d.nip === nip)?.nama || nip })),
            penguji_kepakaran: hasil.penguji,
            // Urutan = Menguji.urutan: Pembimbing 1, Pembimbing 2, Penguji 1, Penguji 2
            dosen: semuaNip,
          });
          antrian.splice(i, 1);
          break;
        }
      }
    }
  }

  // Alasan gagal yang spesifik, supaya admin tahu data apa yang harus dilengkapi
  const hariList = daftarHariKerja(tanggalMulai, jumlahHari);
  const namaDosen = new Map(dosen.map((d) => [d.nip, d.nama]));
  const ruangKosong = (h, slotSesi) => ruangan.some((r) =>
    slotSesi.every((s) => !roomBusy.has(`${r.id_ruangan}|${h.tanggal}|${s.id_sesi}`)
      && ruanganKosong(pemakaianRuangan, r.id_ruangan, h.tanggal, s)));
  // Dosen tanpa satu pun sesi bebas (berhalangan atau sudah menguji) di seluruh rentang
  const tanpaSesiBebas = (nip) => !hariList.some((h) => daftarSesi.some((s) => dosenBebas(nip, h.tanggal, s.id_sesi)));

  for (const m of antrian) {
    const pemb = m.pembimbing.slice(0, JUMLAH_PEMBIMBING[m.jenis_sidang] || 2);
    const butuhSesi = JUMLAH_SESI[m.jenis_sidang] || 1;
    let pembBebas = 0;
    let denganRuang = 0;
    for (const h of hariList) {
      for (let si = 0; si < daftarSesi.length; si++) {
        const slotSesi = ambilSlotSesi(si, butuhSesi);
        if (!slotSesi) continue;
        if (!slotSesi.every((s) => pemb.every((nip) => dosenBebas(nip, h.tanggal, s.id_sesi)))) continue;
        pembBebas++;
        if (ruangKosong(h, slotSesi)) denganRuang++;
      }
    }
    const labelDurasi = butuhSesi > 1 ? ` (${butuhSesi} sesi berturut-turut / ${butuhSesi} jam)` : '';
    let alasan;
    if (pembBebas === 0) {
      const penuh = pemb.filter((nip) => tanpaSesiBebas(nip)).map((nip) => namaDosen.get(nip) || nip);
      alasan = penuh.length
        ? `Pembimbing berhalangan atau sudah penuh menguji pada seluruh rentang tanggal ini: ${penuh.join(', ')}`
        : `Pembimbing tidak punya sesi bebas yang sama${labelDurasi} pada rentang tanggal ini (cek halangan dosen)`;
    } else if (denganRuang === 0) {
      alasan = `Tidak ada ruangan kosong pada sesi${labelDurasi} saat pembimbing tersedia (cek menu Jadwal Ruangan)`;
    } else {
      alasan = `Kurang dari 2 dosen penguji (kepakaran terdekat dengan ${m.kepakaran}) yang kosong pada sesi${labelDurasi} yang sama dengan pembimbing`;
    }
    gagal.push({ nim: m.nim, nama: m.nama, alasan });
  }

  // Ringkasan per tanggal: hari tanpa ruangan kosong atau tanpa dosen yang mengisi jadwal kosong
  const catatan = [];
  const tanpaRuang = hariList.filter((h) => !daftarSesi.some((s) => ruangan.some((r) => ruanganKosong(pemakaianRuangan, r.id_ruangan, h.tanggal, s))));
  const fmt = (list) => list.map((h) => `${h.hari} ${h.tanggal}`).join(', ');
  if (tanpaRuang.length) catatan.push(`Tidak ada ruangan kosong pada: ${fmt(tanpaRuang)} (semua ruangan dipakai; cek menu Jadwal Ruangan).`);

  return { jadwal, gagal, catatan };
}

module.exports = { generateJadwal, daftarHariKerja, NAMA_HARI, MAKS_HARI_KERJA, JUMLAH_PEMBIMBING, JUMLAH_SESI, JUMLAH_PENGUJI };
