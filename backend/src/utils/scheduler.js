/**
 * scheduler.js  (algoritma murni, tanpa akses database)
 *
 * Urutan: per HARI -> per RUANGAN (FIFO, urut id_ruangan) -> per SESI 1..N.
 * Tiap slot (hari, ruangan, sesi) diisi paling banyak SATU mahasiswa.
 *
 * Constraint:
 *  - satu mahasiswa hanya satu kali dijadwalkan
 *  - satu ruangan tidak bentrok (hari+sesi)
 *  - satu dosen tidak menguji dua kali pada hari+sesi yang sama
 *  - 4 dosen: 2 pembimbing + 2 dosen kepakaran (bobot tertinggi yang tersedia)
 *  - dosen hanya boleh dipakai jika ada di jadwal kosongnya (bila requireKetersediaan)
 */
const { bobotDosen } = require('./kepakaran');

const pad = (n) => String(n).padStart(2, '0');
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

function waktuSesi(sesi, jamMulaiPertama, durasiMenit) {
  const [h, m] = jamMulaiPertama.split(':').map(Number);
  const mulai = h * 60 + m + (sesi - 1) * durasiMenit;
  const selesai = mulai + durasiMenit;
  const f = (x) => `${pad(Math.floor(x / 60))}:${pad(x % 60)}:00`;
  return { jam_mulai: f(mulai), jam_selesai: f(selesai) };
}

/**
 * @param {object} p
 * @param {string} p.tanggalMulai            'YYYY-MM-DD'
 * @param {Array}  p.mahasiswa               [{nim,nama,jenis_sidang,kepakaran|null,pembimbing:[nip..]}]
 * @param {Array}  p.ruangan                 [{id_ruangan,nama_ruangan}]
 * @param {Array}  p.dosen                   [{nip,nama,kepakaran:[..]}]
 * @param {Map}    p.ketersediaan            Map("nip|tanggal" -> Set<sesi>)
 * @param {Map}    p.ketersediaanRuangan     Map("id_ruangan|tanggal" -> Set<sesi>) (dari Google Sheets)
 * @param {Set}    p.ruanganTerpakai         Set("id_ruangan|tanggal|sesi")  (jadwal lama)
 * @param {Set}    p.dosenTerpakai           Set("nip|tanggal|sesi")          (jadwal lama)
 */
function generateJadwal(p) {
  const {
    tanggalMulai,
    mahasiswa,
    ruangan,
    dosen,
    ketersediaan = new Map(),
    ketersediaanRuangan = new Map(),
    ruanganTerpakai = new Set(),
    dosenTerpakai = new Set(),
    jumlahHari = 5,
    jumlahSesi = 9,
    jamMulaiPertama = '08:00',
    durasiMenit = 60,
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

  const dosenBebas = (nip, tgl, sesi) => {
    if (dosenBusy.has(`${nip}|${tgl}|${sesi}`)) return false;
    if (!requireKetersediaan) return true;
    const s = ketersediaan.get(`${nip}|${tgl}`);
    return !!s && s.has(sesi);
  };

  const ruanganBebas = (idRuangan, tgl, sesi) => {
    if (roomBusy.has(`${idRuangan}|${tgl}|${sesi}`)) return false;
    
    // Jika ada data jadwal kosong ruangan dari Google Sheets, gunakan itu
    if (ketersediaanRuangan.size > 0) {
      const s = ketersediaanRuangan.get(`${idRuangan}|${tgl}`);
      return !!s && s.has(sesi);
    }
    
    // Jika tidak ada data Google Sheets, ruangan dianggap selalu tersedia (backward compatible)
    return true;
  };

  const cobaSlot = (m, tgl, sesi) => {
    const pemb = m.pembimbing.slice(0, 2);
    if (!pemb.every((nip) => dosenBebas(nip, tgl, sesi))) return null;

    const kandidat = dosen
      .filter((d) => !pemb.includes(d.nip) && dosenBebas(d.nip, tgl, sesi))
      .map((d) => ({ nip: d.nip, nama: d.nama, bobot: bobotDosen(m.kepakaran, d.kepakaran) }))
      .filter((d) => d.bobot > 0)
      .sort((a, b) => b.bobot - a.bobot || bebanUji.get(a.nip) - bebanUji.get(b.nip) || a.nip.localeCompare(b.nip));

    if (kandidat.length < 2) return null;
    return { pembimbing: pemb, penguji: kandidat.slice(0, 2) };
  };

  outer:
  for (const { tanggal, hari } of daftarHariKerja(tanggalMulai, jumlahHari)) {
    for (const r of [...ruangan].sort((a, b) => a.id_ruangan - b.id_ruangan)) {
      for (let sesi = 1; sesi <= jumlahSesi; sesi++) {
        if (antrian.length === 0) break outer;
        
        // Cek apakah ruangan bebas untuk slot ini
        if (!ruanganBebas(r.id_ruangan, tanggal, sesi)) continue;

        for (let i = 0; i < antrian.length; i++) {
          const m = antrian[i];
          const hasil = cobaSlot(m, tanggal, sesi);
          if (!hasil) continue;

          const semuaNip = [...hasil.pembimbing, ...hasil.penguji.map((x) => x.nip)];
          semuaNip.forEach((nip) => {
            dosenBusy.add(`${nip}|${tanggal}|${sesi}`);
            bebanUji.set(nip, (bebanUji.get(nip) || 0) + 1);
          });
          roomBusy.add(`${r.id_ruangan}|${tanggal}|${sesi}`);

          jadwal.push({
            nim: m.nim,
            nama: m.nama,
            jenis_sidang: m.jenis_sidang,
            kepakaran: m.kepakaran,
            hari,
            tanggal,
            sesi,
            ...waktuSesi(sesi, jamMulaiPertama, durasiMenit),
            id_ruangan: r.id_ruangan,
            nama_ruangan: r.nama_ruangan,
            pembimbing: hasil.pembimbing,
            penguji_kepakaran: hasil.penguji,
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

module.exports = { generateJadwal, daftarHariKerja, waktuSesi };
