/**
 * jadwal.repository.js - akses database untuk penjadwalan otomatis & tampilan jadwal.
 */
const { getPool, getSql } = require('../config/database');
const { normalisasiKepakaran } = require('../utils/kepakaran');
const sesiRepository = require('./sesi.repository');
const { STATUS_SIDANG, PROGRESS_STATUS_BY_JENIS, isFinalStatus } = require('../utils/statusSidang');

const normalisasiJenis = (v) => {
  const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('rekognisi')) return 'SidangTA_Rekognisi';
  if (s.includes('sempro')) return 'Sempro';
  if (s.includes('semhas') || s.includes('seminarhasil')) return 'Semhas';
  if (s.includes('tugasakhir') || s.includes('sidangta') || s.includes('sidangakhir') || s === 'ta') return 'Sidang TA';
  return null;
};

const { layakDijadwalkan, JENIS_SIDANG } = require('../utils/kelayakanSidang');
const { petaHalangan } = require('../utils/halangan');
const { petaPemakaian } = require('../utils/pemakaianRuangan');
const pemakaianRuanganRepository = require('./pemakaianRuangan.repository');
const constraintRepository = require('./constraint.repository');

/**
 * Jadwal aktif yang belum selesai: tahapnya belum diputuskan (Lulus / Tidak Lulus) dan belum ada nilai.
 * Jadwal seperti ini mengunci Generate untuk jenis sidangnya sampai admin menekan "Hapus Hasil Generate".
 * @param {string} j  alias tabel Jadwal   @param {string} ss alias tabel Status_Sidang
 */
const SYARAT_BELUM_SELESAI = (j, ss) => `
  ISNULL(${ss}.[status], N'') NOT LIKE N'Lulus %'
  AND ISNULL(${ss}.[status], N'') NOT LIKE N'Tidak Lulus %'
  AND NOT EXISTS (
    SELECT 1 FROM dbo.Nilai n JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
    WHERE n.nim = ${j}.nim
      AND dn.jenis_nilai = CASE ${j}.jenis_sidang WHEN N'Sidang TA' THEN N'Sidang Akhir' ELSE ${j}.jenis_sidang END)`;

function galatGenerateTerkunci() {
  const e = new Error('Jadwal hasil generate sebelumnya masih ada. Klik "Hapus Hasil Generate" dulu sebelum generate lagi.');
  e.statusCode = 409;
  e.errorCode = 'ERR-JADWAL-TERKUNCI';
  e.isOperational = true;
  return e;
}

/**
 * Jumlah jadwal aktif yang belum selesai (0 = Generate boleh dijalankan).
 * Tanpa jenisSidang: semua jenis yang dijadwalkan (Sempro, Sidang TA, dan SidangTA_Rekognisi).
 */
async function hitungJadwalBelumSelesai(jenisSidang = null, tx = null) {
  const sql = getSql();
  const req = tx ? new sql.Request(tx) : (await getPool()).request();
  const res = await req.input('jenis', sql.NVarChar(20), jenisSidang).query(`
    SELECT COUNT(*) AS n
    FROM dbo.Jadwal j
    LEFT JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
    WHERE (@jenis IS NULL OR j.jenis_sidang = @jenis) AND j.diarsipkan = 0 AND ${SYARAT_BELUM_SELESAI('j', 'ss')}`);
  return res.recordset[0].n;
}

const tglStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').slice(0, 10));

const formatTimeShort = (val) => {
  if (val instanceof Date) {
    return val.toISOString().slice(11, 16);
  }
  return String(val || '').slice(0, 5);
};

/**
 * Ambil semua data yang dibutuhkan scheduler untuk rentang tanggal tertentu.
 * Sesi diambil dari master dbo.Sesi sehingga jam sesi selalu sama untuk constraint dosen,
 * pengecekan ruangan, dan jadwal yang disimpan.
 */
async function ambilData({ tanggalAwal, tanggalAkhir, jenisSidang }) {
  const sql = getSql();
  const pool = await getPool();
  const q = (text, params = {}) => {
    const r = pool.request();
    for (const [k, v] of Object.entries(params)) r.input(k, sql.VarChar, v);
    return r.query(text);
  };

  // Hanya mahasiswa dengan berkas pendaftaran berstatus 'approve' yang boleh dijadwalkan
  const [mhs, jadwalAda, pemb, dsn, kpk, rng, halangan, pemakaian, terpakai, sesi] = await Promise.all([
    // Status berkas & Status_Sidang seluruh tahap; syaratnya dicek di utils/kelayakanSidang.js
    q(`SELECT m.nim, m.nama, tp.topik,
              s1.[status] AS st_sempro, s2.[status] AS st_semhas, s3.[status] AS st_ta, s4.[status] AS st_ta_rek,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro b WHERE b.nim = m.nim) THEN 1 ELSE 0 END AS ada_sempro,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Semhas b WHERE b.nim = m.nim) THEN 1 ELSE 0 END AS ada_semhas,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA b WHERE b.nim = m.nim) THEN 1 ELSE 0 END AS ada_ta,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA_Rekognisi b WHERE b.nim = m.nim) THEN 1 ELSE 0 END AS ada_ta_rek,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro b
                                WHERE b.nim = m.nim AND LOWER(LTRIM(RTRIM(ISNULL(b.[status], '')))) = 'approve') THEN 1 ELSE 0 END AS ok_sempro,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Semhas b
                                WHERE b.nim = m.nim AND LOWER(LTRIM(RTRIM(ISNULL(b.[status], '')))) = 'approve') THEN 1 ELSE 0 END AS ok_semhas,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA b
                                WHERE b.nim = m.nim AND LOWER(LTRIM(RTRIM(ISNULL(b.[status], '')))) = 'approve') THEN 1 ELSE 0 END AS ok_ta,
              CASE WHEN EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA_Rekognisi b
                                WHERE b.nim = m.nim AND LOWER(LTRIM(RTRIM(ISNULL(b.[status], '')))) = 'approve') THEN 1 ELSE 0 END AS ok_ta_rek
       FROM dbo.Mahasiswa m
       LEFT JOIN dbo.Status_Sidang s1 ON s1.nim = m.nim AND s1.jenis_sidang = N'Sempro'
       LEFT JOIN dbo.Status_Sidang s2 ON s2.nim = m.nim AND s2.jenis_sidang = N'Semhas'
       LEFT JOIN dbo.Status_Sidang s3 ON s3.nim = m.nim AND s3.jenis_sidang = N'Sidang TA'
       LEFT JOIN dbo.Status_Sidang s4 ON s4.nim = m.nim AND s4.jenis_sidang = N'SidangTA_Rekognisi'
       OUTER APPLY (SELECT TOP 1 t.topik FROM dbo.Topik_Skripsi t WHERE t.nim = m.nim) tp
       ORDER BY m.nim ASC`),
    q(`SELECT j.nim, j.jenis_sidang FROM dbo.Jadwal j
       LEFT JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
       WHERE j.diarsipkan = 0 AND ISNULL(ss.[status], N'') NOT LIKE N'Tidak Lulus %'`),
    q(`SELECT nim, nip FROM dbo.Pembimbing WHERE [status] = N'Disetujui' ORDER BY tanggal_pengajuan, nip`),
    q(`SELECT nip, nama FROM dbo.Dosen`),
    q(`SELECT nip, kepakaran FROM dbo.Dosen_Kepakaran`),
    q(`SELECT id_ruangan, nama_ruangan FROM dbo.Ruangan ORDER BY id_ruangan`),
    // Halangan dosen (migrasi 21): dosen dianggap tersedia kecuali berhalangan
    constraintRepository.listHalangan({ tanggalAwal, tanggalAkhir }),
    // Pemakaian ruangan (migrasi 22): ruangan kosong kecuali dipakai (impor Sheets / input admin)
    pemakaianRuanganRepository.list({ tanggalAwal, tanggalAkhir }),
    q(`SELECT j.id_ruangan, j.tanggal, j.id_sesi, ISNULL(j.id_sesi_selesai, j.id_sesi) AS id_sesi_selesai, mg.nip
       FROM dbo.Jadwal j
       LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
       WHERE j.diarsipkan = 0 AND j.tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
    sesiRepository.getSesiList(),
  ]);

  // Mahasiswa yang belum punya jadwal untuk jenis sidangnya
  const sudah = new Set(jadwalAda.recordset.map((j) => `${j.nim}|${normalisasiJenis(j.jenis_sidang)}`));
  const pembMap = new Map();
  pemb.recordset.forEach((r) => pembMap.set(r.nim, [...(pembMap.get(r.nim) || []), r.nip]));

  // Satu mahasiswa paling banyak layak untuk satu jenis (syaratnya saling eksklusif).
  // jenisSidang diisi = hanya jenis itu; kosong = semua jenis (Generate Jadwal).
  const daftarJenis = jenisSidang ? [jenisSidang] : JENIS_SIDANG;
  const mahasiswa = [];
  for (const m of mhs.recordset) {
    const kondisi = {
      status: {
        Sempro: m.st_sempro,
        Semhas: m.st_semhas,
        'Sidang TA': m.st_ta,
        SidangTA_Rekognisi: m.st_ta_rek,
      },
      berkas: {
        Sempro: { ada: Boolean(m.ada_sempro), approve: Boolean(m.ok_sempro) },
        Semhas: { ada: Boolean(m.ada_semhas), approve: Boolean(m.ok_semhas) },
        'Sidang TA': { ada: Boolean(m.ada_ta), approve: Boolean(m.ok_ta) },
        SidangTA_Rekognisi: { ada: Boolean(m.ada_ta_rek), approve: Boolean(m.ok_ta_rek) },
      },
    };
    const jenis = daftarJenis.find((j) => !sudah.has(`${m.nim}|${j}`) && layakDijadwalkan(j, kondisi));
    if (!jenis) continue;
    // Topik kosong/tidak dikenali tetap masuk, supaya muncul di daftar gagal beserta alasannya
    mahasiswa.push({
      nim: m.nim,
      nama: m.nama,
      jenis_sidang: jenis,
      kepakaran: normalisasiKepakaran(m.topik),
      pembimbing: pembMap.get(m.nim) || [],
      topik: m.topik,
    });
  }

  const kpkMap = new Map();
  kpk.recordset.forEach((r) => kpkMap.set(r.nip, [...(kpkMap.get(r.nip) || []), r.kepakaran]));
  const dosen = dsn.recordset.map((d) => ({
    nip: d.nip,
    nama: d.nama,
    kepakaran: kpkMap.get(d.nip) || [],
  }));

  // Halangan dosen per tanggal: "nip|tanggal" -> {semua, sesi}
  const tanggalList = [];
  for (let d = new Date(`${tanggalAwal}T00:00:00Z`); tglStr(d) <= tanggalAkhir; d.setUTCDate(d.getUTCDate() + 1)) {
    tanggalList.push(tglStr(d));
  }
  const halanganDosen = petaHalangan(halangan, tanggalList);

  // Pemakaian ruangan per id_ruangan (utils/pemakaianRuangan.js)
  const pemakaianRuangan = petaPemakaian(pemakaian);

  // Slot yang sudah terpakai jadwal tersimpan (mencakup seluruh sesi dari id_sesi..id_sesi_selesai)
  const ruanganTerpakai = new Set();
  const dosenTerpakai = new Set();
  terpakai.recordset.forEach((r) => {
    const tgl = tglStr(r.tanggal);
    const sesiAkhir = Number(r.id_sesi_selesai || r.id_sesi);
    for (let sid = Number(r.id_sesi); sid <= sesiAkhir; sid++) {
      ruanganTerpakai.add(`${r.id_ruangan}|${tgl}|${sid}`);
      if (r.nip) dosenTerpakai.add(`${r.nip}|${tgl}|${sid}`);
    }
  });

  return {
    mahasiswa,
    dosen,
    ruangan: rng.recordset,
    sesi,
    halanganDosen,
    pemakaianRuangan,
    ruanganTerpakai,
    dosenTerpakai,
  };
}

/**
 * Simpan hasil dalam satu transaksi: Jadwal (+ Status_Sidang bila belum ada) + Menguji (4 dosen beserta peran).
 *
 * Pencegahan jadwal ganda (mis. tombol Generate diklik dua kali / dua tab bersamaan):
 *  1. Seluruh penyimpanan diserialisasi dengan sp_getapplock 'jadwal_generate' (exclusive, per transaksi).
 *  2. Di dalam kunci, setiap baris dicek ulang terhadap data TERBARU di database:
 *     - mahasiswa sudah punya jadwal untuk jenis sidang tsb
 *     - ruangan sudah terpakai pada tanggal & sesi yang sama (juga dijaga UQ_Jadwal_ruangan_slot)
 *     - salah satu dosen sudah menguji pada tanggal & sesi yang sama
 *     Baris yang bentrok dilewati dan dikembalikan sebagai `dilewati` (tidak menggagalkan seluruh proses).
 *
 * @returns {Promise<{disimpan: Array, dilewati: Array<{nim, nama, alasan}>}>}
 */
async function simpanJadwal(daftarJadwal) {
  const sql = getSql();
  const transaksi = require('../utils/transaksi');
  const disimpan = [];
  const dilewati = [];
  // Satu transaksi: commit bila semua berhasil, rollback bila ada error
  return transaksi.jalankanTransaksi(async (tx) => {
    const lockRes = await new sql.Request(tx).query(`
      DECLARE @rc INT;
      EXEC @rc = sp_getapplock @Resource = 'jadwal_generate', @LockMode = 'Exclusive',
                               @LockOwner = 'Transaction', @LockTimeout = 15000;
      SELECT @rc AS rc;
    `);
    if (Number(lockRes.recordset[0]?.rc ?? -1) < 0) {
      const e = new Error('Proses generate jadwal lain sedang berjalan. Silakan coba lagi sebentar lagi.');
      e.statusCode = 409;
      e.errorCode = 'ERR-JADWAL-BUSY';
      e.isOperational = true;
      throw e;
    }

    // Generate per jenis terkunci selama hasil generate sebelumnya belum dihapus
    if ((await hitungJadwalBelumSelesai(null, tx)) > 0) throw galatGenerateTerkunci();

    for (const j of daftarJadwal) {
      const sesiAkhir = Number(j.id_sesi_selesai || j.id_sesi);
      const cekReq = new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('ruang', sql.Int, j.id_ruangan)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('tgl', sql.VarChar(10), j.tanggal)
        .input('sesi', sql.TinyInt, j.id_sesi)
        .input('sesi_akhir', sql.TinyInt, sesiAkhir);
      const nipParams = j.dosen.map((nip, idx) => {
        cekReq.input(`nip_${idx}`, sql.VarChar(25), nip);
        return `@nip_${idx}`;
      });
      const cek = await cekReq.query(`
        SELECT
          CASE WHEN EXISTS (SELECT 1 FROM dbo.Jadwal jx WITH (UPDLOCK, HOLDLOCK)
                            LEFT JOIN dbo.Status_Sidang sx ON sx.nim = jx.nim AND sx.jenis_sidang = jx.jenis_sidang
                            WHERE jx.nim = @nim AND jx.jenis_sidang = @jenis AND jx.diarsipkan = 0
                              AND ISNULL(sx.[status], N'') NOT LIKE N'Tidak Lulus %') THEN 1 ELSE 0 END AS mhs_ada,
          CASE WHEN EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
                            WHERE id_ruangan = @ruang AND tanggal = CAST(@tgl AS DATE) AND diarsipkan = 0
                              AND id_sesi <= @sesi_akhir AND ISNULL(id_sesi_selesai, id_sesi) >= @sesi)
               THEN 1 ELSE 0 END AS ruang_bentrok,
          (SELECT TOP 1 mg.nip FROM dbo.Jadwal jj
             JOIN dbo.Menguji mg ON mg.id_jadwal = jj.id_jadwal
            WHERE jj.tanggal = CAST(@tgl AS DATE) AND jj.diarsipkan = 0
              AND jj.id_sesi <= @sesi_akhir AND ISNULL(jj.id_sesi_selesai, jj.id_sesi) >= @sesi
              AND mg.nip IN (${nipParams.length > 0 ? nipParams.join(', ') : 'NULL'})) AS dosen_bentrok
      `);
      const c = cek.recordset[0];
      const slot = `${j.tanggal} ${j.nama_sesi || (sesiAkhir > j.id_sesi ? `Sesi ${j.id_sesi} - Sesi ${sesiAkhir}` : `Sesi ${j.id_sesi}`)}`;
      if (c.mhs_ada) {
        dilewati.push({ nim: j.nim, nama: j.nama, alasan: `Sudah memiliki jadwal ${j.jenis_sidang} (kemungkinan dibuat proses generate lain)` });
        continue;
      }
      if (c.ruang_bentrok) {
        dilewati.push({ nim: j.nim, nama: j.nama, alasan: `Ruangan ${j.nama_ruangan || j.id_ruangan} sudah terpakai pada ${slot}` });
        continue;
      }
      if (c.dosen_bentrok) {
        dilewati.push({ nim: j.nim, nama: j.nama, alasan: `Dosen ${c.dosen_bentrok} sudah menguji pada ${slot}` });
        continue;
      }

      // Jadwal wajib menempel ke tahap sidang mahasiswa (FK_Jadwal_StatusSidang)
      await new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('status', sql.NVarChar(50), PROGRESS_STATUS_BY_JENIS[j.jenis_sidang] || STATUS_SIDANG.BELUM)
        .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = @jenis)
                  INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status]) VALUES (@nim, @jenis, @status);

                -- Sidang ulang: jadwal lama yang Tidak Lulus diarsipkan, tahapnya kembali "Sedang Mengikuti"
                IF EXISTS (SELECT 1 FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = @jenis
                             AND [status] LIKE N'Tidak Lulus %')
                BEGIN
                  UPDATE dbo.Jadwal SET diarsipkan = 1, tanggal_arsip = DATEADD(HOUR, 7, SYSUTCDATETIME())
                  WHERE nim = @nim AND jenis_sidang = @jenis AND diarsipkan = 0;
                  UPDATE dbo.Status_Sidang SET [status] = @status, tanggal_diperbarui = SYSDATETIME()
                  WHERE nim = @nim AND jenis_sidang = @jenis;
                END`);

      const r = await new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('ruang', sql.Int, j.id_ruangan)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('tgl', sql.VarChar(10), j.tanggal)
        .input('sesi', sql.TinyInt, j.id_sesi)
        .input('sesi_akhir', sql.TinyInt, sesiAkhir)
        .query(`DECLARE @inserted TABLE (id_jadwal INT);
                INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi, id_sesi_selesai)
                OUTPUT inserted.id_jadwal INTO @inserted
                VALUES (@nim, @ruang, @jenis, CAST(@tgl AS DATE), @sesi, @sesi_akhir);
                SELECT id_jadwal FROM @inserted;`);
      j.id_jadwal = r.recordset[0].id_jadwal;
      const jumlahPembimbing = (j.pembimbing || []).length;
      for (const [idx, nip] of j.dosen.entries()) {
        await new sql.Request(tx)
          .input('id', sql.Int, j.id_jadwal)
          .input('nip', sql.VarChar(25), nip)
          .input('peran', sql.NVarChar(20), idx < jumlahPembimbing ? 'Pembimbing' : 'Penguji')
          // Pembimbing urutan 1..n; penguji diisi dari urutan 4 ke bawah (Sempro/Semhas: 1, 3, 4; Sidang TA: 1-4)
          .input('urutan', sql.TinyInt, idx < jumlahPembimbing ? idx + 1 : 4 - (j.dosen.length - 1 - idx))
          .query(`INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id, @nip, @peran, @urutan)`);
      }
      disimpan.push(j);
    }
    return { disimpan, dilewati };
  });
}

/** Ambil daftar jadwal tersimpan beserta penguji dari database. */
async function getJadwalList({ jenisSidang = null, nip = null, nim = null } = {}) {
  const sql = getSql();
  const pool = await getPool();
  const req = pool.request();

  // Jadwal yang diarsipkan ("hapus hasil generate") tidak ditampilkan untuk peran apa pun
  const where = ['j.diarsipkan = 0'];
  if (jenisSidang) {
    req.input('jenis', sql.NVarChar(20), jenisSidang);
    where.push('j.jenis_sidang = @jenis');
  }
  if (nim) {
    req.input('nim', sql.VarChar(15), nim);
    where.push('j.nim = @nim');
  }
  if (nip) {
    req.input('nip', sql.VarChar(25), nip);
    where.push('EXISTS (SELECT 1 FROM dbo.Menguji m2 WHERE m2.id_jadwal = j.id_jadwal AND m2.nip = @nip)');
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const res = await req.query(`
    SELECT
      j.id_jadwal,
      j.jenis_sidang,
      j.tanggal,
      j.id_sesi,
      ISNULL(j.id_sesi_selesai, j.id_sesi) AS id_sesi_selesai,
      s.nama_sesi,
      s2.nama_sesi AS nama_sesi_akhir,
      s.jam_mulai,
      s2.jam_selesai,
      j.id_ruangan,
      r.nama_ruangan,
      mhs.nim,
      mhs.nama AS nama_mahasiswa,
      d.nip AS penguji_nip,
      d.nama AS penguji_nama,
      mg.peran,
      mg.urutan,
      ss.[status] AS status_tahap,
      CASE WHEN EXISTS (
        SELECT 1 FROM dbo.Nilai n JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
        WHERE n.nim = j.nim
          AND dn.jenis_nilai = CASE j.jenis_sidang WHEN N'Sidang TA' THEN N'Sidang Akhir' ELSE j.jenis_sidang END
      ) THEN 1 ELSE 0 END AS ada_nilai
    FROM dbo.Jadwal j
    JOIN dbo.Mahasiswa mhs ON mhs.nim = j.nim
    LEFT JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
    JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
    JOIN dbo.Sesi s ON s.id_sesi = j.id_sesi
    JOIN dbo.Sesi s2 ON s2.id_sesi = ISNULL(j.id_sesi_selesai, j.id_sesi)
    LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
    LEFT JOIN dbo.Dosen d ON d.nip = mg.nip
    ${whereSql}
    ORDER BY j.tanggal ASC, s.jam_mulai ASC, j.id_jadwal ASC, mg.urutan ASC
  `);

  const byId = new Map();
  for (const row of res.recordset) {
    if (!byId.has(row.id_jadwal)) {
      const sesiAkhir = row.id_sesi_selesai || row.id_sesi;
      byId.set(row.id_jadwal, {
        id_jadwal: row.id_jadwal,
        jenis_sidang: row.jenis_sidang,
        tanggal: tglStr(row.tanggal),
        id_sesi: row.id_sesi,
        id_sesi_selesai: sesiAkhir,
        nama_sesi: sesiAkhir !== row.id_sesi ? `${row.nama_sesi} - ${row.nama_sesi_akhir}` : row.nama_sesi,
        jam_mulai: formatTimeShort(row.jam_mulai),
        jam_selesai: formatTimeShort(row.jam_selesai),
        id_ruangan: row.id_ruangan,
        nama_ruangan: row.nama_ruangan,
        nim: row.nim,
        nama_mahasiswa: row.nama_mahasiswa,
        status_tahap: row.status_tahap,
        // Sudah dinilai atau sudah diputuskan kelulusannya: jadwal tidak bisa diubah lagi
        terkunci: isFinalStatus(row.status_tahap) || Boolean(row.ada_nilai),
        penguji_list: [],
      });
    }
    if (row.penguji_nip) {
      byId.get(row.id_jadwal).penguji_list.push({
        nip: row.penguji_nip,
        nama: row.penguji_nama,
        peran: row.peran,
        urutan: row.urutan,
        is_pembimbing: row.peran === 'Pembimbing',
      });
    }
  }

  return Array.from(byId.values()).map((item) => ({
    ...item,
    dosen_penguji: item.penguji_list
      .map((p) => (p.is_pembimbing ? `${p.nama} (Pembimbing)` : p.nama))
      .join('; '),
  }));
}

/**
 * "Hapus hasil generate" tanpa menghapus data (semua jenis, atau satu jenis bila disebut).
 * SEMUA jadwal aktif diberi tanda arsip dalam SATU transaksi, termasuk yang sudah dinilai atau
 * sudah diputuskan kelulusannya: tidak tampil lagi untuk peran apa pun dan tidak dihitung bentrok.
 * Nilai (Detail_Nilai) dan Status_Sidang tidak diubah.
 * @returns {Promise<{diarsipkan:number, tersisa:number}>}
 */
async function arsipkanJadwal({ jenisSidang = null, userEmail = 'system', ip = '127.0.0.1' }) {
  // dimuat di sini agar tidak saling require saat modul dimuat
  const transaksi = require('../utils/transaksi');
  const { kunciPenjadwalan } = require('./perubahanJadwal.repository');
  const sql = getSql();

  return transaksi.jalankanTransaksi(async (tx) => {
    await kunciPenjadwalan(tx);
    const res = await new sql.Request(tx)
      .input('jenis', sql.NVarChar(20), jenisSidang)
      .input('email', sql.NVarChar(150), userEmail)
      .input('ip', sql.NVarChar(45), ip || '127.0.0.1')
      .query(`
        CREATE TABLE #arsip (id_jadwal INT PRIMARY KEY);

        UPDATE j
        SET diarsipkan = 1, tanggal_arsip = DATEADD(HOUR, 7, SYSUTCDATETIME())
        OUTPUT inserted.id_jadwal INTO #arsip (id_jadwal)
        FROM dbo.Jadwal j WITH (UPDLOCK, HOLDLOCK)
        LEFT JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
        WHERE (@jenis IS NULL OR j.jenis_sidang = @jenis) AND j.diarsipkan = 0;

        -- Pengajuan perubahan yang masih menunggu ikut ditutup (bila migrasi 15 sudah dipasang)
        IF COL_LENGTH('dbo.Reschedule', 'status') IS NOT NULL
          EXEC(N'UPDATE r SET [status] = N''Ditolak'',
                     catatan_admin = N''Jadwal dihapus dari tampilan (hasil generate dihapus admin).'',
                     tanggal_keputusan = DATEADD(HOUR, 7, SYSUTCDATETIME())
                 FROM dbo.Reschedule r JOIN #arsip a ON a.id_jadwal = r.id_jadwal
                 WHERE r.[status] = N''Menunggu''');

        DECLARE @jumlah INT = (SELECT COUNT(*) FROM #arsip);
        IF @jumlah > 0
          INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
          VALUES (@email, 'JADWAL_DIARSIPKAN', N'Jadwal', ISNULL(@jenis, N'Semua jenis'), NULL,
                  (SELECT ISNULL(@jenis, N'Semua jenis') AS jenis_sidang, @jumlah AS jumlah,
                          JSON_QUERY(N'[' + (SELECT STRING_AGG(CAST(id_jadwal AS NVARCHAR(MAX)), N',') FROM #arsip) + N']') AS id_jadwal
                   FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
                  @ip);

        SELECT @jumlah AS diarsipkan,
               (SELECT COUNT(*) FROM dbo.Jadwal WHERE (@jenis IS NULL OR jenis_sidang = @jenis) AND diarsipkan = 0) AS tersisa;
        DROP TABLE #arsip;
      `);
    return res.recordset[0];
  });
}

module.exports = { ambilData, simpanJadwal, getJadwalList, arsipkanJadwal, hitungJadwalBelumSelesai, galatGenerateTerkunci };
