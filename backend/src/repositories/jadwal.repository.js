/**
 * jadwal.repository.js - akses database untuk penjadwalan otomatis & tampilan jadwal.
 */
const { getPool, getSql } = require('../config/database');
const { normalisasiKepakaran } = require('../utils/kepakaran');

const normalisasiJenis = (v) => {
  const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
  if (s.includes('sempro')) return 'Sempro';
  if (s.includes('tugasakhir') || s.includes('sidangta') || s.includes('sidangakhir') || s === 'ta') return 'Sidang TA';
  return null;
};

const tglStr = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').slice(0, 10));

const timeToMinutes = (val) => {
  if (val instanceof Date) {
    return val.getUTCHours() * 60 + val.getUTCMinutes();
  }
  const parts = String(val || '00:00').split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
};

const formatTimeShort = (val) => {
  if (val instanceof Date) {
    return val.toISOString().slice(11, 16);
  }
  return String(val || '').slice(0, 5);
};

async function ambilData({
  tanggalAwal,
  tanggalAkhir,
  jamMulaiPertama = '08:00',
  durasiMenit = 60,
  jumlahSesi = 9,
}) {
  const sql = getSql();
  const pool = await getPool();
  const q = (text, params = {}) => {
    const r = pool.request();
    for (const [k, v] of Object.entries(params)) r.input(k, sql.VarChar, v);
    return r.query(text);
  };

  // Hanya mahasiswa dengan berkas pendaftaran berstatus 'approve' (Sempro / Sidang TA) yang boleh dijadwalkan
  const [mhs, jadwalAda, pemb, dsn, kpk, rng, kosong, kosongRuangan, terpakai] = await Promise.all([
    q(`SELECT m.nim, m.nama, bp.jenis_sidang, bp.[status] AS status_berkas, t.topik
       FROM dbo.Mahasiswa m
       INNER JOIN (
           SELECT id_berkas, nim, [status], CAST(N'Sempro' AS NVARCHAR(20)) AS jenis_sidang, 1 AS sort_order
           FROM dbo.Berkas_Pendaftaran_Sempro
           UNION ALL
           SELECT id_berkas, nim, [status], CAST(N'Sidang TA' AS NVARCHAR(20)) AS jenis_sidang, 2 AS sort_order
           FROM dbo.Berkas_Pendaftaran_SidangTA
       ) bp ON bp.nim = m.nim
       LEFT JOIN dbo.Topik_Skripsi t ON t.nim = m.nim
       WHERE LOWER(LTRIM(RTRIM(ISNULL(bp.[status], '')))) = 'approve'
       ORDER BY m.nim ASC, bp.sort_order ASC, bp.id_berkas ASC`),
    q(`SELECT nim, jenis_sidang FROM dbo.Jadwal`),
    q(`SELECT nim, nip FROM dbo.Pembimbing WHERE [status] = N'Disetujui' ORDER BY tanggal_pengajuan, nip`),
    q(`SELECT nip, nama FROM dbo.Dosen`),
    q(`SELECT nip, kepakaran FROM dbo.Dosen_Kepakaran`),
    q(`SELECT id_ruangan, nama_ruangan FROM dbo.Ruangan ORDER BY id_ruangan`),
    q(`SELECT d.nip, d.hari_tanggal, s.sesi_jam
       FROM dbo.Jadwal_Kosong_Dosen d
       JOIN dbo.Jadwal_Kosong_Sesi s ON s.id_jadwal_kosong = d.id_jadwal_kosong
       WHERE d.hari_tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
    q(`SELECT kr.id_ruangan, kr.hari_tanggal, s.sesi_jam
       FROM dbo.Jadwal_Kosong_Ruangan kr
       JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
       WHERE kr.hari_tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
    q(`SELECT j.id_ruangan, j.tanggal, j.jam_mulai, j.jam_selesai, mg.nip
       FROM dbo.Jadwal j
       LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
       WHERE j.tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
      { a: tanggalAwal, b: tanggalAkhir }),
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
      topik: m.topik, // Simpan topik asli untuk validasi
    }))
    .filter((m) => {
      if (!m.jenis_sidang) return false;
      
      // CONSTRAINT BARU: Mahasiswa harus memiliki topik kepakaran di tabel Topik_Skripsi
      // Jika topik kosong/null, mahasiswa tidak boleh masuk antrian penjadwalan
      if (!m.topik || m.topik.trim() === '') return false;
      
      const key = `${m.nim}|${m.jenis_sidang}`;
      if (sudah.has(key) || seenCandidates.has(key)) return false;
      seenCandidates.add(key);
      return true;
    });

  const kpkMap = new Map();
  kpk.recordset.forEach((r) => kpkMap.set(r.nip, [...(kpkMap.get(r.nip) || []), r.kepakaran]));
  const dosen = dsn.recordset.map((d) => ({
    nip: d.nip,
    nama: d.nama,
    kepakaran: kpkMap.get(d.nip) || [],
  }));

  // 'Sesi 3 (10:00-11:30)' -> 3
  const parseSesi = (t) => {
    const m = /sesi\s*(\d+)/i.exec(t) || /(\d+)/.exec(t);
    return m ? Number(m[1]) : null;
  };
  
  // Ketersediaan dosen
  const ketersediaan = new Map();
  kosong.recordset.forEach((r) => {
    const sesi = parseSesi(r.sesi_jam);
    if (!sesi) return;
    const key = `${r.nip}|${tglStr(r.hari_tanggal)}`;
    if (!ketersediaan.has(key)) ketersediaan.set(key, new Set());
    ketersediaan.get(key).add(sesi);
  });

  // Ketersediaan ruangan (dari Google Sheets sync)
  const ketersediaanRuangan = new Map();
  kosongRuangan.recordset.forEach((r) => {
    const sesi = parseSesi(r.sesi_jam);
    if (!sesi) return;
    const key = `${r.id_ruangan}|${tglStr(r.hari_tanggal)}`;
    if (!ketersediaanRuangan.has(key)) ketersediaanRuangan.set(key, new Set());
    ketersediaanRuangan.get(key).add(sesi);
  });

  // Jadwal lama -> tandai semua sesi 1..jumlahSesi yang beririsan dengan [jam_mulai, jam_selesai)
  const [h0, m0] = jamMulaiPertama.split(':').map(Number);
  const baseMin = h0 * 60 + m0;
  const ruanganTerpakai = new Set();
  const dosenTerpakai = new Set();

  terpakai.recordset.forEach((r) => {
    const startMin = timeToMinutes(r.jam_mulai);
    const endMin = timeToMinutes(r.jam_selesai);
    const tgl = tglStr(r.tanggal);
    for (let sesi = 1; sesi <= jumlahSesi; sesi++) {
      const sesiStart = baseMin + (sesi - 1) * durasiMenit;
      const sesiEnd = sesiStart + durasiMenit;
      if (sesiStart < endMin && sesiEnd > startMin) {
        ruanganTerpakai.add(`${r.id_ruangan}|${tgl}|${sesi}`);
        if (r.nip) dosenTerpakai.add(`${r.nip}|${tgl}|${sesi}`);
      }
    }
  });

  return { mahasiswa, dosen, ruangan: rng.recordset, ketersediaan, ketersediaanRuangan, ruanganTerpakai, dosenTerpakai };
}

/** Simpan hasil dalam satu transaksi: Jadwal + Menguji (4 dosen). */
async function simpanJadwal(daftarJadwal) {
  const sql = getSql();
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    for (const j of daftarJadwal) {
      const r = await new sql.Request(tx)
        .input('nim', sql.VarChar(15), j.nim)
        .input('ruang', sql.Int, j.id_ruangan)
        .input('jenis', sql.NVarChar(20), j.jenis_sidang)
        .input('tgl', sql.VarChar(10), j.tanggal)
        .input('mulai', sql.VarChar(8), j.jam_mulai)
        .input('selesai', sql.VarChar(8), j.jam_selesai)
        .query(`INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, jam_mulai, jam_selesai)
                OUTPUT inserted.id_jadwal
                VALUES (@nim, @ruang, @jenis, CAST(@tgl AS DATE), CAST(@mulai AS TIME(0)), CAST(@selesai AS TIME(0)))`);
      j.id_jadwal = r.recordset[0].id_jadwal;
      for (const nip of j.dosen) {
        await new sql.Request(tx)
          .input('id', sql.Int, j.id_jadwal)
          .input('nip', sql.VarChar(25), nip)
          .query(`INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@id, @nip)`);
      }
    }
    await tx.commit();
  } catch (e) {
    await tx.rollback();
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
      j.jam_mulai,
      j.jam_selesai,
      j.id_ruangan,
      r.nama_ruangan,
      mhs.nim,
      mhs.nama AS nama_mahasiswa,
      d.nip AS penguji_nip,
      d.nama AS penguji_nama,
      CASE WHEN pb.nip IS NOT NULL THEN 1 ELSE 0 END AS is_pembimbing
    FROM dbo.Jadwal j
    JOIN dbo.Mahasiswa mhs ON mhs.nim = j.nim
    JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
    LEFT JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
    LEFT JOIN dbo.Dosen d ON d.nip = mg.nip
    LEFT JOIN dbo.Pembimbing pb ON pb.nim = j.nim AND pb.nip = mg.nip AND pb.[status] = N'Disetujui'
    ${whereSql}
    ORDER BY j.tanggal ASC, j.jam_mulai ASC, j.id_jadwal ASC, is_pembimbing DESC, d.nama ASC
  `);

  const byId = new Map();
  for (const row of res.recordset) {
    if (!byId.has(row.id_jadwal)) {
      byId.set(row.id_jadwal, {
        id_jadwal: row.id_jadwal,
        jenis_sidang: row.jenis_sidang,
        tanggal: tglStr(row.tanggal),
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
        is_pembimbing: Boolean(row.is_pembimbing),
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
