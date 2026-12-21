/**
 * perubahanJadwal.service.js
 * Perubahan jadwal sidang setelah jadwal dibuat (revisi dosen).
 *
 * Alur:
 *   1. Dosen mengajukan    'Pindah Jadwal' (ada jadwal mendadak) atau
 *                          'Ganti Penguji' (dosen tidak bisa menguji).
 *      Jadwal lama tetap berlaku sampai admin memutuskan.
 *   2. Admin menyetujui atau menolak. Admin juga bisa mengubah atau membatalkan jadwal langsung.
 *
 * Setiap perubahan berjalan dalam SATU transaksi (utils/transaksi.js):
 *   kunci penjadwalan -> kunci jadwal -> cek ulang bentrok -> ubah Jadwal/Menguji
 *   -> tandai pengajuan -> catat Log_audit -> kirim Pesan -> COMMIT.
 *   Bila satu langkah gagal: ROLLBACK, jadwal lama tetap utuh.
 */
const repo = require('../repositories/perubahanJadwal.repository');
const sesiRepository = require('../repositories/sesi.repository');
const authRepository = require('../repositories/auth.repository');
const transaksi = require('../utils/transaksi');
const { NAMA_HARI, JUMLAH_SESI } = require('../utils/scheduler');
const { isFinalStatus } = require('../utils/statusSidang');
const { normalizeRole } = require('../middlewares/rbac.middleware');

const JENIS = Object.freeze({ PINDAH: 'Pindah Jadwal', GANTI: 'Ganti Penguji' });

function galat(message, statusCode, errorCode) {
  const e = new Error(message);
  e.statusCode = statusCode;
  e.errorCode = errorCode;
  e.isOperational = true;
  return e;
}

/** Tanggal hari ini (WIB) berformat YYYY-MM-DD. */
const hariIniWib = (now = new Date()) => new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
const namaHari = (tanggal) => NAMA_HARI[new Date(`${tanggal}T00:00:00Z`).getUTCDay()];

/** "2026-12-21" -> "Sen, 21 Des 2026" */
function formatTanggal(tanggal) {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

/** "1302" -> "Ruang 1302"; "Ruang Sidang A" tetap. */
const namaRuang = (nama) => (/^ruang\b/i.test(nama || '') ? nama : `Ruang ${nama}`);

const labelSlot = ({ tanggal, nama_sesi, jam_mulai, jam_selesai, nama_ruangan }) =>
  `${formatTanggal(tanggal)}, ${nama_sesi} (${jam_mulai}-${jam_selesai} WIB)${nama_ruangan ? `, ${namaRuang(nama_ruangan)}` : ''}`;

const BERUBAH = () => galat('Jadwal baru saja berubah. Segarkan halaman lalu coba lagi.', 409, 'ERR-JDW-03');

const idAdminDari = (actor) => (actor?.user_type === 'admin' && Number.isInteger(Number(actor.user_id)) ? Number(actor.user_id) : null);
const emailDari = (actor) => actor?.email || actor?.nip || 'system';

/** Jadwal yang sudah dinilai atau sudah diputuskan kelulusannya tidak boleh diubah. */
function pastikanBisaDiubah(jadwal) {
  if (!jadwal) throw galat('Jadwal sidang tidak ditemukan', 404, 'ERR-DAT-01');
  if (isFinalStatus(jadwal.status_tahap)) {
    throw galat(`Jadwal tidak bisa diubah: kelulusan ${jadwal.jenis_sidang} mahasiswa ini sudah diputuskan`, 409, 'ERR-JDW-01');
  }
  if (jadwal.ada_nilai) {
    throw galat(`Jadwal tidak bisa diubah: nilai ${jadwal.jenis_sidang} mahasiswa ini sudah diinput`, 409, 'ERR-JDW-01');
  }
}

function cekTanggalBaru(tanggal) {
  if (tanggal < hariIniWib()) throw galat('Tanggal baru tidak boleh tanggal yang sudah lewat', 422, 'ERR-VAL-02');
  const hari = new Date(`${tanggal}T00:00:00Z`).getUTCDay();
  if (hari === 0 || hari === 6) throw galat('Sidang hanya bisa dijadwalkan pada hari kerja (Senin-Jumat)', 422, 'ERR-VAL-02');
}

async function resolveRentangSesi(jadwal, idSesiAwal, idSesiSelesaiTetap = null) {
  const awal = Number(idSesiAwal);
  if (idSesiSelesaiTetap) {
    return { idSesi: awal, idSesiSelesai: Number(idSesiSelesaiTetap) };
  }
  const butuhSesi = JUMLAH_SESI[jadwal.jenis_sidang] || 1;
  if (butuhSesi <= 1) return { idSesi: awal, idSesiSelesai: awal };

  const sesiList = await sesiRepository.getSesiList();
  const idx = sesiList.findIndex((s) => Number(s.id_sesi) === awal);
  if (idx < 0) throw galat('Sesi tidak ditemukan', 404, 'ERR-DAT-01');
  if (idx + butuhSesi > sesiList.length) {
    throw galat(`${jadwal.jenis_sidang} berdurasi ${butuhSesi} jam (${butuhSesi} sesi berturut-turut) dan tidak dapat dimulai pada sesi terakhir`, 422, 'ERR-VAL-02');
  }
  const slot = sesiList.slice(idx, idx + butuhSesi);
  for (let k = 1; k < slot.length; k++) {
    if (slot[k].mulai !== slot[k - 1].selesai || Number(slot[k].id_sesi) !== Number(slot[k - 1].id_sesi) + 1) {
      throw galat(`${jadwal.jenis_sidang} memerlukan ${butuhSesi} sesi berturut-turut tanpa jeda`, 422, 'ERR-VAL-02');
    }
  }
  return { idSesi: awal, idSesiSelesai: Number(slot[slot.length - 1].id_sesi) };
}

/**
 * Memeriksa slot baru untuk sebuah jadwal.
 * bentrok    -> perubahan ditolak
 * peringatan -> perubahan boleh, admin diberi tahu
 */
async function periksaSlot(tx, jadwal, { tanggal, idSesi, idSesiSelesai = null, idRuangan, dosen }) {
  const hari = namaHari(tanggal);
  const rentang = await resolveRentangSesi(jadwal, idSesi, idSesiSelesai);
  const s = await repo.dataSlot(tx, {
    idJadwal: jadwal.id_jadwal,
    nim: jadwal.nim,
    tanggal,
    idSesi: rentang.idSesi,
    idSesiSelesai: rentang.idSesiSelesai,
    idRuangan,
    hari,
    nip: dosen.map((d) => d.nip),
  });
  if (!s.nama_sesi) throw galat('Sesi tidak ditemukan', 404, 'ERR-DAT-01');
  if (!s.nama_ruangan) throw galat('Ruangan tidak ditemukan', 404, 'ERR-DAT-01');

  const slot = labelSlot({ tanggal, nama_sesi: s.nama_sesi, jam_mulai: s.jam_mulai, jam_selesai: s.jam_selesai });
  const bentrok = [];
  if (s.ruangan_dipakai) bentrok.push(`${namaRuang(s.nama_ruangan)} sudah dipakai sidang ${s.ruangan_dipakai} pada ${slot}`);
  if (s.mahasiswa_bentrok) bentrok.push(`${jadwal.nama_mahasiswa} sudah punya jadwal ${s.mahasiswa_bentrok} pada ${slot}`);
  // Pesan per dosen (dipakai juga untuk memeriksa dosen pengganti)
  const pesanDosen = new Map();
  for (const d of s.dosen_bentrok) pesanDosen.set(d.nip, `${d.nama} sudah menguji sidang lain pada ${slot}`);

  const p = s.pemakaian_ruangan;
  if (p) {
    bentrok.push(`${namaRuang(s.nama_ruangan)} dipakai pukul ${p.jam_mulai}-${p.jam_selesai}${p.keterangan ? ` (${p.keterangan})` : ''} pada ${slot}`);
  }

  // Dosen berhalangan (menu Constraint Jadwal Dosen) tidak bisa dijadwalkan pada slot ini
  for (const d of dosen) {
    if (!s.dosen_halangan.has(d.nip) || pesanDosen.has(d.nip)) continue;
    const alasan = s.dosen_halangan.get(d.nip).split('; ').filter(Boolean).join('; ');
    pesanDosen.set(d.nip, `${d.nama} berhalangan pada ${slot}${alasan ? ` (${alasan})` : ''}`);
  }
  bentrok.push(...pesanDosen.values());
  const peringatan = [];

  return {
    bentrok,
    peringatan,
    pesanDosen,
    slot: {
      tanggal,
      id_sesi: rentang.idSesi,
      id_sesi_selesai: rentang.idSesiSelesai,
      id_ruangan: idRuangan,
      nama_sesi: s.nama_sesi,
      jam_mulai: s.jam_mulai,
      jam_selesai: s.jam_selesai,
      nama_ruangan: s.nama_ruangan,
    },
  };
}

/** Pemeriksaan dosen pengganti: belum ada di jadwal dan tidak menguji di tempat lain pada slot yang sama. */
async function periksaPengganti(tx, jadwal, { nipLama, nipBaru }) {
  const lama = jadwal.dosen.find((d) => d.nip === nipLama);
  if (!lama) throw galat('Dosen yang diganti sudah tidak tercatat di jadwal ini', 409, 'ERR-JDW-03');
  if (lama.peran !== 'Penguji') {
    throw galat(`${lama.nama} adalah pembimbing mahasiswa ini, jadi tidak bisa digantikan. Pindahkan jadwalnya.`, 422, 'ERR-VAL-02');
  }
  if (jadwal.dosen.some((d) => d.nip === nipBaru)) {
    throw galat('Dosen pengganti sudah bertugas di jadwal ini', 422, 'ERR-VAL-02');
  }
  const baru = await repo.ambilDosen(tx, nipBaru);
  if (!baru) throw galat('Dosen pengganti tidak ditemukan', 404, 'ERR-DAT-01');

  const cek = await periksaSlot(tx, jadwal, {
    tanggal: jadwal.tanggal,
    idSesi: jadwal.id_sesi,
    idSesiSelesai: jadwal.id_sesi_selesai || jadwal.id_sesi,
    idRuangan: jadwal.id_ruangan,
    dosen: [baru],
  });
  // Slot tidak berubah: hanya bentrok milik dosen pengganti yang relevan
  return {
    lama,
    baru,
    bentrok: cek.pesanDosen.has(baru.nip) ? [cek.pesanDosen.get(baru.nip)] : [],
    peringatan: cek.peringatan,
  };
}

/**
 * Inti perubahan, dipanggil di dalam transaksi setelah jadwal dikunci.
 * @returns {{sebelum, sesudah, peringatan, ringkasan, penerima}}
 */
async function terapkan(tx, jadwal, perubahan) {
  const penerima = [{ role: 'mahasiswa', id: jadwal.nim }, ...jadwal.dosen.map((d) => ({ role: 'dosen', id: d.nip }))];
  const sebelum = {
    tanggal: jadwal.tanggal,
    id_sesi: jadwal.id_sesi,
    id_sesi_selesai: jadwal.id_sesi_selesai || jadwal.id_sesi,
    id_ruangan: jadwal.id_ruangan,
    dosen: jadwal.dosen.map(({ nip, peran, urutan }) => ({ nip, peran, urutan })),
  };

  if (perubahan.jenis === JENIS.PINDAH) {
    const idRuangan = perubahan.id_ruangan || jadwal.id_ruangan;
    cekTanggalBaru(perubahan.tanggal);
    if (perubahan.tanggal === jadwal.tanggal && perubahan.id_sesi === jadwal.id_sesi && idRuangan === jadwal.id_ruangan) {
      throw galat('Tanggal, sesi, dan ruangan baru sama dengan jadwal sekarang', 422, 'ERR-VAL-02');
    }
    const cek = await periksaSlot(tx, jadwal, {
      tanggal: perubahan.tanggal, idSesi: perubahan.id_sesi, idRuangan, dosen: jadwal.dosen,
    });
    if (cek.bentrok.length) throw galat(`Jadwal tidak bisa dipindah. ${cek.bentrok.join('. ')}.`, 409, 'ERR-JDW-02');

    try {
      if (!(await repo.pindahkanJadwal(tx, {
        idJadwal: jadwal.id_jadwal,
        tanggal: perubahan.tanggal,
        idSesi: cek.slot.id_sesi,
        idSesiSelesai: cek.slot.id_sesi_selesai,
        idRuangan,
      }))) {
        throw BERUBAH();
      }
    } catch (err) {
      // Jaring terakhir: UQ_Jadwal_ruangan_slot / trg_Jadwal_CekBentrokSlot di database
      if (err.number === 2627 || err.number === 2601 || err.number === 50003) {
        throw galat('Ruangan sudah dipakai sidang lain pada tanggal dan sesi tersebut', 409, 'ERR-JDW-02');
      }
      throw err;
    }
    return {
      sebelum,
      sesudah: {
        tanggal: perubahan.tanggal,
        id_sesi: cek.slot.id_sesi,
        id_sesi_selesai: cek.slot.id_sesi_selesai,
        id_ruangan: idRuangan,
      },
      peringatan: cek.peringatan,
      ringkasan: `dipindahkan dari ${labelSlot(jadwal)} ke ${labelSlot(cek.slot)}`,
      penerima,
    };
  }

  const { lama, baru, bentrok, peringatan } = await periksaPengganti(tx, jadwal, {
    nipLama: perubahan.nip_lama, nipBaru: perubahan.nip_pengganti,
  });
  if (bentrok.length) throw galat(`Dosen pengganti tidak bisa dipakai. ${bentrok.join('. ')}.`, 409, 'ERR-JDW-02');
  if (!(await repo.gantiPenguji(tx, { idJadwal: jadwal.id_jadwal, nipLama: lama.nip, nipBaru: baru.nip }))) throw BERUBAH();

  return {
    sebelum,
    sesudah: { nip_lama: lama.nip, nip_pengganti: baru.nip, peran: lama.peran, urutan: lama.urutan },
    peringatan,
    ringkasan: `penguji ${lama.nama} digantikan oleh ${baru.nama} (${labelSlot(jadwal)})`,
    penerima: [...penerima, { role: 'dosen', id: baru.nip }],
  };
}

const AKSI_AUDIT = { [JENIS.PINDAH]: 'JADWAL_DIPINDAH', [JENIS.GANTI]: 'PENGUJI_DIGANTI' };
const JUDUL_PESAN = { [JENIS.PINDAH]: 'Perubahan Jadwal', [JENIS.GANTI]: 'Perubahan Penguji' };

/** Catat dan beri tahu, masih di dalam transaksi yang sama dengan perubahannya. */
async function catatDanBeriTahu(tx, { actor, ip, jadwal, jenis, hasil, alasan, idPengajuan = null }) {
  await repo.catatAudit(tx, {
    email: emailDari(actor),
    aksi: AKSI_AUDIT[jenis],
    ip,
    idJadwal: jadwal.id_jadwal,
    lama: hasil.sebelum,
    baru: { ...hasil.sesudah, alasan, id_reschedule: idPengajuan },
  });
  await repo.kirimPesan(tx, {
    idAdmin: idAdminDari(actor),
    penerima: hasil.penerima,
    header: `${JUDUL_PESAN[jenis]} ${jadwal.jenis_sidang} - ${jadwal.nama_mahasiswa}`,
    isi: `${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${jadwal.nim}) ${hasil.ringkasan}. Alasan: ${alasan}`,
  });
}

/* ------------------------------------------------------------------
   Pengajuan dosen
   ------------------------------------------------------------------ */

async function daftarPengajuan(actor) {
  const role = normalizeRole(actor?.role);
  if (role === 'SuperAdmin') return repo.listPengajuan();
  return repo.listPengajuan({ nip: actor?.nip || '' });
}

async function ajukan(actor, data, ip) {
  const jadwal = await repo.ambilJadwal(null, data.id_jadwal);
  const saya = jadwal?.dosen.find((d) => d.nip === actor?.nip);
  // Jadwal milik dosen lain dijawab sama dengan jadwal yang tidak ada
  if (!saya) throw galat('Jadwal tidak ditemukan atau Anda tidak bertugas di jadwal ini', 404, 'ERR-DAT-01');
  pastikanBisaDiubah(jadwal);

  if (data.jenis === JENIS.GANTI && saya.peran !== 'Penguji') {
    throw galat('Anda pembimbing mahasiswa ini, jadi tidak bisa digantikan. Ajukan Pindah Jadwal.', 422, 'ERR-VAL-02');
  }
  if (data.jenis === JENIS.PINDAH) {
    cekTanggalBaru(data.tanggal);
    await resolveRentangSesi(jadwal, data.id_sesi);
    if (data.tanggal === jadwal.tanggal && data.id_sesi === jadwal.id_sesi) {
      throw galat('Tanggal dan sesi usulan sama dengan jadwal sekarang', 422, 'ERR-VAL-02');
    }
  }

  let id;
  try {
    id = await repo.insertPengajuan({
      idJadwal: jadwal.id_jadwal,
      nip: saya.nip,
      jenis: data.jenis,
      tanggal: data.jenis === JENIS.PINDAH ? data.tanggal : null,
      idSesi: data.jenis === JENIS.PINDAH ? data.id_sesi : null,
      alasan: data.alasan,
    });
  } catch (err) {
    if (err.number === 2601 || err.number === 2627) {
      throw galat('Anda masih punya pengajuan yang menunggu keputusan untuk jadwal ini. Tarik dulu bila ingin menggantinya.', 409, 'ERR-JDW-04');
    }
    if (err.number === 547) throw galat('Sesi usulan tidak ditemukan', 422, 'ERR-VAL-02');
    throw err;
  }

  await authRepository.logAudit(emailDari(actor), 'PERUBAHAN_JADWAL_DIAJUKAN', ip, {
    id_reschedule: id, id_jadwal: jadwal.id_jadwal, nim: jadwal.nim, jenis: data.jenis,
    tanggal: data.tanggal || null, id_sesi: data.id_sesi || null,
  });
  return (await repo.listPengajuan({ id }))[0];
}

async function tarik(actor, id, ip) {
  if (!(await repo.tarikPengajuan({ id, nip: actor?.nip || '' }))) {
    const row = (await repo.listPengajuan({ id }))[0];
    if (!row || row.nip !== actor?.nip) throw galat('Pengajuan tidak ditemukan', 404, 'ERR-DAT-01');
    throw galat(`Pengajuan ini sudah ${row.status.toLowerCase()}`, 409, 'ERR-JDW-03');
  }
  await authRepository.logAudit(emailDari(actor), 'PERUBAHAN_JADWAL_DITARIK', ip, { id_reschedule: id });
  return (await repo.listPengajuan({ id }))[0];
}

/** Pengajuan yang dikunci dan masih menunggu, beserta jadwalnya yang juga dikunci. */
async function ambilUntukKeputusan(tx, id) {
  await repo.kunciPenjadwalan(tx);
  const p = await repo.ambilPengajuanTerkunci(tx, id);
  if (!p) throw galat('Pengajuan tidak ditemukan', 404, 'ERR-DAT-01');
  if (p.status !== 'Menunggu') throw galat(`Pengajuan ini sudah ${p.status.toLowerCase()}`, 409, 'ERR-JDW-03');
  const jadwal = await repo.ambilJadwal(tx, p.id_jadwal, { kunci: true });
  return { p, jadwal };
}

async function setujui(actor, id, data, ip) {
  const hasil = await transaksi.jalankanTransaksi(async (tx) => {
    const { p, jadwal } = await ambilUntukKeputusan(tx, id);
    pastikanBisaDiubah(jadwal);

    let perubahan;
    if (p.jenis === JENIS.PINDAH) {
      perubahan = {
        jenis: p.jenis,
        tanggal: data.tanggal || p.tanggal,
        id_sesi: data.id_sesi || p.id_sesi,
        id_ruangan: data.id_ruangan || p.id_ruangan || jadwal.id_ruangan,
      };
    } else {
      if (!data.nip_pengganti) throw galat('Pilih dosen pengganti', 422, 'ERR-VAL-02');
      perubahan = { jenis: p.jenis, nip_lama: p.nip, nip_pengganti: data.nip_pengganti };
    }

    const h = await terapkan(tx, jadwal, perubahan);
    const ok = await repo.putuskanPengajuan(tx, {
      id,
      status: 'Disetujui',
      idAdmin: idAdminDari(actor),
      catatan: data.catatan,
      tanggal: h.sesudah.tanggal,
      idSesi: h.sesudah.id_sesi,
      idRuangan: h.sesudah.id_ruangan,
      nipPengganti: h.sesudah.nip_pengganti,
    });
    if (!ok) throw BERUBAH();

    const alasan = data.catatan ? `${p.alasan} (catatan admin: ${data.catatan})` : p.alasan;
    // Dosen pengaju selalu diberi tahu, juga bila ia yang digantikan
    h.penerima.push({ role: 'dosen', id: p.nip });
    await catatDanBeriTahu(tx, { actor, ip, jadwal, jenis: p.jenis, hasil: h, alasan, idPengajuan: id });
    return { ...h, ringkasan: `${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} ${h.ringkasan}` };
  });
  return { pengajuan: (await repo.listPengajuan({ id }))[0], ringkasan: hasil.ringkasan, peringatan: hasil.peringatan };
}

async function tolak(actor, id, { catatan }, ip) {
  await transaksi.jalankanTransaksi(async (tx) => {
    const { p, jadwal } = await ambilUntukKeputusan(tx, id);
    if (!(await repo.putuskanPengajuan(tx, { id, status: 'Ditolak', idAdmin: idAdminDari(actor), catatan }))) throw BERUBAH();
    await repo.catatAudit(tx, {
      email: emailDari(actor), aksi: 'PERUBAHAN_JADWAL_DITOLAK', ip, idJadwal: p.id_jadwal,
      baru: { id_reschedule: id, jenis: p.jenis, catatan },
    });
    await repo.kirimPesan(tx, {
      idAdmin: idAdminDari(actor),
      penerima: [{ role: 'dosen', id: p.nip }],
      header: `Pengajuan ${p.jenis} Ditolak - ${jadwal.nama_mahasiswa}`,
      isi: `Pengajuan ${p.jenis.toLowerCase()} untuk ${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${labelSlot(jadwal)}) ditolak. `
        + `Jadwal tetap seperti semula. Catatan admin: ${catatan}`,
    });
  });
  return (await repo.listPengajuan({ id }))[0];
}

/* ------------------------------------------------------------------
   Perubahan langsung oleh admin (tanpa pengajuan dosen)
   ------------------------------------------------------------------ */

async function ubahJadwal(actor, idJadwal, data, ip) {
  return transaksi.jalankanTransaksi(async (tx) => {
    await repo.kunciPenjadwalan(tx);
    const jadwal = await repo.ambilJadwal(tx, idJadwal, { kunci: true });
    pastikanBisaDiubah(jadwal);
    const h = await terapkan(tx, jadwal, data);
    await catatDanBeriTahu(tx, { actor, ip, jadwal, jenis: data.jenis, hasil: h, alasan: data.alasan });
    return { ringkasan: `${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} ${h.ringkasan}`, peringatan: h.peringatan };
  });
}

/**
 * Pembatalan jadwal: baris Jadwal dihapus agar mahasiswa bisa dijadwalkan ulang lewat Generate.
 * Menguji dan Reschedule ikut terhapus (CASCADE); salinan lengkapnya disimpan di Log_audit.
 */
async function batalkanJadwal(actor, idJadwal, { alasan }, ip) {
  return transaksi.jalankanTransaksi(async (tx) => {
    await repo.kunciPenjadwalan(tx);
    const jadwal = await repo.ambilJadwal(tx, idJadwal, { kunci: true });
    pastikanBisaDiubah(jadwal);
    const riwayat = (await repo.listPengajuan({}, tx)).filter((r) => r.id_jadwal === jadwal.id_jadwal);

    if (!(await repo.hapusJadwal(tx, jadwal.id_jadwal))) throw BERUBAH();
    await repo.catatAudit(tx, {
      email: emailDari(actor), aksi: 'JADWAL_DIBATALKAN', ip, idJadwal: jadwal.id_jadwal,
      lama: {
        nim: jadwal.nim, jenis_sidang: jadwal.jenis_sidang, tanggal: jadwal.tanggal, id_sesi: jadwal.id_sesi,
        id_sesi_selesai: jadwal.id_sesi_selesai || jadwal.id_sesi,
        id_ruangan: jadwal.id_ruangan, dosen: jadwal.dosen.map(({ nip, peran, urutan }) => ({ nip, peran, urutan })),
        pengajuan: riwayat.map(({ id_reschedule, nip, jenis, status, alasan, tanggal_usulan, id_sesi_usulan }) =>
          ({ id_reschedule, nip, jenis, status, alasan, tanggal_usulan, id_sesi_usulan })),
      },
      baru: { alasan },
    });
    await repo.kirimPesan(tx, {
      idAdmin: idAdminDari(actor),
      penerima: [{ role: 'mahasiswa', id: jadwal.nim }, ...jadwal.dosen.map((d) => ({ role: 'dosen', id: d.nip }))],
      header: `Pembatalan Jadwal ${jadwal.jenis_sidang} - ${jadwal.nama_mahasiswa}`,
      isi: `${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${jadwal.nim}) pada ${labelSlot(jadwal)} dibatalkan. `
        + `Alasan: ${alasan}. Jadwal pengganti akan dibuat oleh Admin TA.`,
    });
    return { ringkasan: `${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} pada ${labelSlot(jadwal)} dibatalkan` };
  });
}

/** Pratinjau tanpa mengubah apa pun: dipakai tombol "Cek bentrok" di form admin. */
async function cekPerubahan(idJadwal, data) {
  const jadwal = await repo.ambilJadwal(null, idJadwal);
  pastikanBisaDiubah(jadwal);
  if (data.jenis === JENIS.PINDAH) {
    cekTanggalBaru(data.tanggal);
    const cek = await periksaSlot(null, jadwal, {
      tanggal: data.tanggal, idSesi: data.id_sesi, idRuangan: data.id_ruangan || jadwal.id_ruangan, dosen: jadwal.dosen,
    });
    return { bentrok: cek.bentrok, peringatan: cek.peringatan };
  }
  const cek = await periksaPengganti(null, jadwal, { nipLama: data.nip_lama, nipBaru: data.nip_pengganti });
  return { bentrok: cek.bentrok, peringatan: cek.peringatan };
}

module.exports = {
  JENIS,
  daftarPengajuan,
  ajukan,
  tarik,
  setujui,
  tolak,
  ubahJadwal,
  batalkanJadwal,
  cekPerubahan,
  daftarRuangan: () => repo.listRuangan(),
  hariIniWib,
};
