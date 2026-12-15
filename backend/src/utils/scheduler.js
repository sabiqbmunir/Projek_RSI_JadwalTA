/**
 * scheduler.js  (algoritma murni, tanpa akses database)
 *
 * Urutan: per HARI kerja -> per RUANGAN (urut id_ruangan) -> per SESI (master dbo.Sesi, urut jam).
 * Tiap slot (tanggal, ruangan, sesi) diisi paling banyak SATU mahasiswa.
 *
 * Constraint:
 *  - satu mahasiswa hanya satu kali dijadwalkan per proses
 *  - satu ruangan tidak bentrok (tanggal + id_sesi)
 *  - satu dosen tidak menguji dua kali pada tanggal + id_sesi yang sama
 *  - 4 dosen: 2 pembimbing + 2 penguji kepakaran (bobot tertinggi yang tersedia)
 *  - dosen hanya dipakai bila sesi itu ada di jadwal kosongnya (bila requireKetersediaan)
 *  - ruangan hanya dipakai bila jam sesi tercakup pola kosong mingguannya (Google Sheets)
 */
const { bobotDosen } = require('./kepakaran');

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

/** Jeda maksimum (menit) antar blok kosong ruangan yang masih dianggap bersambung (mis. jeda 10 menit antar kuliah). */
const TOLERANSI_JEDA_MENIT = 10;

/**
 * Apakah sesi [mulai, selesai) tercakup pola kosong mingguan ruangan pada hari tsb.
 *
 * - Tidak ada data ruangan sama sekali -> semua ruangan dianggap tersedia (belum pernah sync).
 * - Ruangan yang tidak tercantum pada hari tsb dianggap tidak tersedia.
 *
 * @param {{adaData:boolean, perHari:Map<string, Array<[number, number]>>}} info  kunci "id_ruangan|NamaHari"
 */
function ruanganTersedia(info, idRuangan, namaHari, { mulai, selesai }) {
  if (!info || !info.adaData) return true;

  const intervals = info.perHari.get(`${idRuangan}|${namaHari}`);
  if (!intervals || intervals.length === 0) return false;

  // Awal sesi harus di dalam blok kosong, lalu blok berikutnya harus menyambung sampai akhir sesi.
  let cursor = mulai;
  let started = false;
  for (const [a, b] of [...intervals].sort((x, y) => x[0] - y[0])) {
    if (b <= cursor) continue;
    const toleransi = started ? TOLERANSI_JEDA_MENIT : 0;
    if (a > cursor + toleransi) return false;
    cursor = b;
    started = true;
    if (cursor >= selesai) return true;
  }
  return false;
}

/**
 * @param {object} p
 * @param {string} p.tanggalMulai            'YYYY-MM-DD'
 * @param {number} p.jumlahHari              jumlah hari kerja
 * @param {Array}  p.sesi                    master Sesi [{id_sesi, nama_sesi, jam_mulai, jam_selesai, mulai, selesai}]
 * @param {Array}  p.mahasiswa               [{nim,nama,jenis_sidang,kepakaran|null,pembimbing:[nip..]}]
 * @param {Array}  p.ruangan                 [{id_ruangan,nama_ruangan}]
 * @param {Array}  p.dosen                   [{nip,nama,kepakaran:[..]}]
 * @param {Map}    p.ketersediaan            Map("nip|tanggal" -> Set<id_sesi>)
 * @param {object} p.ketersediaanRuangan     {adaData, perHari}
 * @param {Set}    p.ruanganTerpakai         Set("id_ruangan|tanggal|id_sesi")  (jadwal tersimpan)
 * @param {Set}    p.dosenTerpakai           Set("nip|tanggal|id_sesi")          (jadwal tersimpan)
 */
function generateJadwal(p) {
  const {
    tanggalMulai,
    jumlahHari = 5,
    sesi = [],
    mahasiswa,
    ruangan,
    dosen,
    ketersediaan = new Map(),
    ketersediaanRuangan = null,
    ruanganTerpakai = new Set(),
    dosenTerpakai = new Set(),
    requireKetersediaan = true,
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
      gagal.push({ nim: m.nim, nama: m.nama, alasan: 'Topik/kepakaran tidak dikenali' });
    } else if ((m.pembimbing || []).length < 2) {
      gagal.push({ nim: m.nim, nama: m.nama, alasan: 'Pembimbing disetujui kurang dari 2' });
    } else {
      antrian.push(m);
    }
  }

  const dosenBebas = (nip, tgl, idSesi) => {
    if (dosenBusy.has(`${nip}|${tgl}|${idSesi}`)) return false;
    if (!requireKetersediaan) return true;
    const s = ketersediaan.get(`${nip}|${tgl}`);
    return !!s && s.has(idSesi);
  };

  const cobaSlot = (m, tgl, idSesi) => {
    const pemb = m.pembimbing.slice(0, 2);
    if (!pemb.every((nip) => dosenBebas(nip, tgl, idSesi))) return null;

    const kandidat = dosen
      .filter((d) => !pemb.includes(d.nip) && dosenBebas(d.nip, tgl, idSesi))
      .map((d) => ({ nip: d.nip, nama: d.nama, bobot: bobotDosen(m.kepakaran, d.kepakaran) }))
      .filter((d) => d.bobot > 0)
      .sort((a, b) => b.bobot - a.bobot || bebanUji.get(a.nip) - bebanUji.get(b.nip) || a.nip.localeCompare(b.nip));

    if (kandidat.length < 2) return null;
    return { pembimbing: pemb, penguji: kandidat.slice(0, 2) };
  };

  const daftarSesi = [...sesi].sort((a, b) => a.mulai - b.mulai);

  outer:
  for (const { tanggal, hari } of daftarHariKerja(tanggalMulai, jumlahHari)) {
    for (const r of [...ruangan].sort((a, b) => a.id_ruangan - b.id_ruangan)) {
      for (const s of daftarSesi) {
        if (antrian.length === 0) break outer;

        if (roomBusy.has(`${r.id_ruangan}|${tanggal}|${s.id_sesi}`)) continue;
        if (!ruanganTersedia(ketersediaanRuangan, r.id_ruangan, hari, s)) continue;

        for (let i = 0; i < antrian.length; i++) {
          const m = antrian[i];
          const hasil = cobaSlot(m, tanggal, s.id_sesi);
          if (!hasil) continue;

          const semuaNip = [...hasil.pembimbing, ...hasil.penguji.map((x) => x.nip)];
          semuaNip.forEach((nip) => {
            dosenBusy.add(`${nip}|${tanggal}|${s.id_sesi}`);
            bebanUji.set(nip, (bebanUji.get(nip) || 0) + 1);
          });
          roomBusy.add(`${r.id_ruangan}|${tanggal}|${s.id_sesi}`);

          jadwal.push({
            nim: m.nim,
            nama: m.nama,
            jenis_sidang: m.jenis_sidang,
            kepakaran: m.kepakaran,
            hari,
            tanggal,
            id_sesi: s.id_sesi,
            nama_sesi: s.nama_sesi,
            jam_mulai: s.jam_mulai,
            jam_selesai: s.jam_selesai,
            id_ruangan: r.id_ruangan,
            nama_ruangan: r.nama_ruangan,
            pembimbing: hasil.pembimbing,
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

  for (const m of antrian) {
    gagal.push({
      nim: m.nim,
      nama: m.nama,
      alasan: 'Tidak ada slot (ruangan/sesi/dosen tersedia) pada rentang tanggal yang dipilih',
    });
  }
  return { jadwal, gagal };
}

module.exports = { generateJadwal, daftarHariKerja, ruanganTersedia, NAMA_HARI };
