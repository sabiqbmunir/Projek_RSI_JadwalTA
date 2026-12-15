/**
 * jadwal.repository.js - akses database untuk penjadwalan otomatis & tampilan jadwal.
 */
const { getPool, getSql } = require('../config/database');
const { normalisasiKepakaran } = require('../utils/kepakaran');
const sesiRepository = require('./sesi.repository');
const { keMenit } = sesiRepository;
const { STATUS_SIDANG, PROGRESS_STATUS_BY_JENIS } = require('../utils/statusSidang');

const normalisasiJenis = (v) => {
  const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('sempro')) return 'Sempro';
  if (s.includes('semhas') || s.includes('seminarhasil')) return 'Semhas';
  if (s.includes('tugasakhir') || s.includes('sidangta') || s.includes('sidangakhir') || s === 'ta') return 'Sidang TA';
  return null;
};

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
async function ambilData({ tanggalAwal, tanggalAkhir }) {
  const sql = getSql();
  const pool = await getPool();
  const q = (text, params = {}) => {
    const r = pool.request();
    for (const [k, v] of Object.entries(params)) r.input(k, sql.VarChar, v);
    return r.query(text);
  };

  // Hanya mahasiswa dengan berkas pendaftaran berstatus 'approve' yang boleh dijadwalkan
  const [mhs, jadwalAda, pemb, dsn, kpk, rng, kosong, kosongRuangan, terpakai, sesi] = await Promise.all([
    q(`SELECT m.nim, m.nama, bp.jenis_sidang, bp.[status] AS status_berkas, t.topik
       FROM dbo.Mahasiswa m
       INNER JOIN (
           SELECT id_berkas, nim, [status], CAST(N'Sempro' AS NVARCHAR(20)) AS jenis_sidang, 1 AS sort_order
           FROM dbo.Berkas_Pendaftaran_Sempro
           UNION ALL
           SELECT id_berkas, nim, [status], CAST(N'Semhas' AS NVARCHAR(20)) AS jenis_sidang, 2 AS sort_order
           FROM dbo.Berkas_Pendaftaran_Semhas
           UNION ALL
           SELECT id_berkas, nim, [status], CAST(N'Sidang TA' AS NVARCHAR(20)) AS jenis_sidang, 3 AS sort_order
           FROM dbo.Berkas_Pendaftaran_SidangTA
       ) bp ON bp.nim = m.nim
       LEFT JOIN dbo.Topik_Skripsi t ON t.nim = m.nim
       WHERE LOWER(LTRIM(RTRIM(ISNULL(bp.[status], '')))) = 'approve'
         -- Semhas & Sidang TA hanya boleh dijadwalkan jika mahasiswa sudah Lulus Sidang Sempro
         AND (
           bp.jenis_sidang = N'Sempro'
           OR EXISTS (
             SELECT 1 FROM dbo.Status_Sidang ss
             WHERE ss.nim = m.nim AND ss.jenis_sidang = N'Sempro' AND ss.[status] = N'Lulus Sidang Sempro'
           )
         )
       ORDER BY m.nim ASC, bp.sort_order ASC, bp.id_berkas ASC`),
    q(`SELECT nim, jenis_sidang FROM dbo.Jadwal`),
    q(`SELECT nim, nip FROM dbo.Pembimbing WHERE [status] = N'Disetujui' ORDER BY tanggal_pengajuan, nip`),
    q(`SELECT nip, nama FROM dbo.Dosen`),
    q(`SELECT nip, kepakaran FROM dbo.Dosen_Kepakaran`),
    q(`SELECT id_ruangan, nama_ruangan FROM dbo.Ruangan ORDER BY id_ruangan`),
    q(`SELECT d.nip, d.hari_tanggal, s.id_sesi
       FROM dbo.Jadwal_Kosong_Dosen d
       JOIN dbo.Jadwal_Kosong_Sesi s ON s.id_jadwal_kosong = d.id_jadwal_kosong
       WHERE d.hari_tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
    // Pola kosong MINGGUAN ruangan (hasil sync Google Sheets): berlaku untuk rentang tanggal mana pun
    q(`SELECT id_ruangan, hari,
              CONVERT(VARCHAR(5), jam_mulai, 108) AS jam_mulai,
              CONVERT(VARCHAR(5), jam_selesai, 108) AS jam_selesai
       FROM dbo.Jadwal_Kosong_Ruangan`),
    q(`SELECT j.id_ruangan, j.tanggal, j.id_sesi, mg.nip
       FROM dbo.Jadwal j
       LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
       WHERE j.tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
    sesiRepository.getSesiList(),
  ]);

  // Mahasiswa yang belum punya jadwal untuk jenis sidangnya
  const sudah = new Set(jadwalAda.recordset.map((j) => `${j.nim}|${normalisasiJenis(j.jenis_sidang)}`));
  const pembMap = new Map();
  pemb.recordset.forEach((r) => pembMap.set(r.nim, [...(pembMap.get(r.nim) || []), r.nip]));

  const seenCandidates = new Set();
  const mahasiswa = mhs.recordset
    .map((m) => ({
      nim: m.nim,
      nama: m.nama,
      jenis_sidang: normalisasiJenis(m.jenis_sidang),
      kepakaran: normalisasiKepakaran(m.topik),
      pembimbing: pembMap.get(m.nim) || [],
      topik: m.topik,
    }))
    .filter((m) => {
      if (!m.jenis_sidang) return false;
      // Mahasiswa wajib punya topik kepakaran di Topik_Skripsi
      if (!m.topik || m.topik.trim() === '') return false;
      const key = `${m.nim}|${m.jenis_sidang}`;
      // Satu mahasiswa hanya dijadwalkan sekali per proses generate (tahap paling awal didahulukan)
      if (sudah.has(key) || seenCandidates.has(m.nim)) return false;
      seenCandidates.add(m.nim);
      return true;
    });

  const kpkMap = new Map();
  kpk.recordset.forEach((r) => kpkMap.set(r.nip, [...(kpkMap.get(r.nip) || []), r.kepakaran]));
  const dosen = dsn.recordset.map((d) => ({
    nip: d.nip,
    nama: d.nama,
    kepakaran: kpkMap.get(d.nip) || [],
  }));

  // Ketersediaan dosen: "nip|tanggal" -> Set<id_sesi>
  const ketersediaan = new Map();
  kosong.recordset.forEach((r) => {
    const key = `${r.nip}|${tglStr(r.hari_tanggal)}`;
    if (!ketersediaan.has(key)) ketersediaan.set(key, new Set());
    ketersediaan.get(key).add(Number(r.id_sesi));
  });

  // Ketersediaan ruangan: "id_ruangan|NamaHari" -> [[mulai, selesai], ...] (menit)
  const perHari = new Map();
  kosongRuangan.recordset.forEach((r) => {
    const mulai = keMenit(r.jam_mulai);
    const selesai = keMenit(r.jam_selesai);
    if (selesai <= mulai) return;
    const key = `${r.id_ruangan}|${r.hari}`;
    if (!perHari.has(key)) perHari.set(key, []);
    perHari.get(key).push([mulai, selesai]);
  });
  const ketersediaanRuangan = { adaData: kosongRuangan.recordset.length > 0, perHari };

  // Slot yang sudah terpakai jadwal tersimpan
  const ruanganTerpakai = new Set();
  const dosenTerpakai = new Set();
  terpakai.recordset.forEach((r) => {
    const tgl = tglStr(r.tanggal);
    ruanganTerpakai.add(`${r.id_ruangan}|${tgl}|${r.id_sesi}`);
    if (r.nip) dosenTerpakai.add(`${r.nip}|${tgl}|${r.id_sesi}`);
  });

  return {
    mahasiswa,
    dosen,
    ruangan: rng.recordset,
    sesi,
    ketersediaan,
    ketersediaanRuangan,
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
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  const disimpan = [];
  const dilewati = [];
  await tx.begin();
  try {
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

    for (const j of daftarJadwal) {
      const cekReq = new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('ruang', sql.Int, j.id_ruangan)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('tgl', sql.VarChar(10), j.tanggal)
        .input('sesi', sql.TinyInt, j.id_sesi);
      const nipParams = j.dosen.map((nip, idx) => {
        cekReq.input(`nip_${idx}`, sql.VarChar(25), nip);
        return `@nip_${idx}`;
      });
      const cek = await cekReq.query(`
        SELECT
          CASE WHEN EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
                            WHERE nim = @nim AND jenis_sidang = @jenis) THEN 1 ELSE 0 END AS mhs_ada,
          CASE WHEN EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
                            WHERE id_ruangan = @ruang AND tanggal = CAST(@tgl AS DATE) AND id_sesi = @sesi)
               THEN 1 ELSE 0 END AS ruang_bentrok,
          (SELECT TOP 1 mg.nip FROM dbo.Jadwal jj
             JOIN dbo.Menguji mg ON mg.id_jadwal = jj.id_jadwal
            WHERE jj.tanggal = CAST(@tgl AS DATE) AND jj.id_sesi = @sesi
              AND mg.nip IN (${nipParams.length > 0 ? nipParams.join(', ') : 'NULL'})) AS dosen_bentrok
      `);
      const c = cek.recordset[0];
      const slot = `${j.tanggal} ${j.nama_sesi || `Sesi ${j.id_sesi}`}`;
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
                  INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status]) VALUES (@nim, @jenis, @status)`);

      const r = await new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('ruang', sql.Int, j.id_ruangan)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('tgl', sql.VarChar(10), j.tanggal)
        .input('sesi', sql.TinyInt, j.id_sesi)
        .query(`INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi)
                OUTPUT inserted.id_jadwal
                VALUES (@nim, @ruang, @jenis, CAST(@tgl AS DATE), @sesi)`);
      j.id_jadwal = r.recordset[0].id_jadwal;
      const jumlahPembimbing = (j.pembimbing || []).length;
      for (const [idx, nip] of j.dosen.entries()) {
        await new sql.Request(tx)
          .input('id', sql.Int, j.id_jadwal)
          .input('nip', sql.VarChar(25), nip)
          .input('peran', sql.NVarChar(20), idx < jumlahPembimbing ? 'Pembimbing' : 'Penguji')
          .input('urutan', sql.TinyInt, idx + 1)
          .query(`INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id, @nip, @peran, @urutan)`);
      }
      disimpan.push(j);
    }
    await tx.commit();
    return { disimpan, dilewati };
  } catch (e) {
    await tx.rollback().catch(() => {}); // jangan sampai menutupi error asli
    throw e;
  }
}

/** Ambil daftar jadwal tersimpan beserta penguji dari database. */
async function getJadwalList({ jenisSidang = null, nip = null, nim = null } = {}) {
  const sql = getSql();
  const pool = await getPool();
  const req = pool.request();

  const where = [];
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
      s.nama_sesi,
      s.jam_mulai,
      s.jam_selesai,
      j.id_ruangan,
      r.nama_ruangan,
      mhs.nim,
      mhs.nama AS nama_mahasiswa,
      d.nip AS penguji_nip,
      d.nama AS penguji_nama,
      mg.peran,
      mg.urutan
    FROM dbo.Jadwal j
    JOIN dbo.Mahasiswa mhs ON mhs.nim = j.nim
    JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
    JOIN dbo.Sesi s ON s.id_sesi = j.id_sesi
    LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
    LEFT JOIN dbo.Dosen d ON d.nip = mg.nip
    ${whereSql}
    ORDER BY j.tanggal ASC, s.jam_mulai ASC, j.id_jadwal ASC, mg.urutan ASC
  `);

  const byId = new Map();
  for (const row of res.recordset) {
    if (!byId.has(row.id_jadwal)) {
      byId.set(row.id_jadwal, {
        id_jadwal: row.id_jadwal,
        jenis_sidang: row.jenis_sidang,
        tanggal: tglStr(row.tanggal),
        id_sesi: row.id_sesi,
        nama_sesi: row.nama_sesi,
        jam_mulai: formatTimeShort(row.jam_mulai),
        jam_selesai: formatTimeShort(row.jam_selesai),
        id_ruangan: row.id_ruangan,
        nama_ruangan: row.nama_ruangan,
        nim: row.nim,
        nama_mahasiswa: row.nama_mahasiswa,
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

module.exports = { ambilData, simpanJadwal, getJadwalList };
