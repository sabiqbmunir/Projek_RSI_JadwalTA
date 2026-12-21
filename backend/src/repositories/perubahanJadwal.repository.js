/**
 * perubahanJadwal.repository.js
 * Perubahan jadwal sidang: pengajuan dosen (tabel Reschedule) serta perubahan Jadwal dan Menguji.
 *
 * Fungsi yang menerima `tx` dijalankan di dalam transaksi milik service (utils/transaksi.js).
 * Tanpa `tx`, query memakai pool biasa.
 */
const { getPool, getSql } = require('../config/database');

// Waktu WIB, supaya "hari ini" tidak bergantung pada zona waktu server database.
const SEKARANG_WIB = 'DATEADD(HOUR, 7, SYSUTCDATETIME())';

async function permintaan(tx) {
  const sql = getSql();
  return tx ? new sql.Request(tx) : (await getPool()).request();
}

const galatOperasional = (message, statusCode, errorCode) =>
  Object.assign(new Error(message), { statusCode, errorCode, isOperational: true });

/** Kunci yang sama dengan generate jadwal: perubahan dan generate tidak pernah berjalan bersamaan. */
async function kunciPenjadwalan(tx) {
  const res = await (await permintaan(tx)).query(`
    DECLARE @rc INT;
    EXEC @rc = sp_getapplock @Resource = 'jadwal_generate', @LockMode = 'Exclusive',
                             @LockOwner = 'Transaction', @LockTimeout = 15000;
    SELECT @rc AS rc;
  `);
  if (Number(res.recordset[0]?.rc ?? -1) < 0) {
    throw galatOperasional('Jadwal sedang diubah atau di-generate oleh admin lain. Coba lagi sebentar lagi.', 409, 'ERR-JDW-05');
  }
}

/** Satu jadwal beserta dosennya. `kunci` menahan baris Jadwal sampai transaksi selesai. */
async function ambilJadwal(tx, idJadwal, { kunci = false } = {}) {
  const sql = getSql();
  const res = await (await permintaan(tx)).input('id', sql.Int, idJadwal).query(`
    SELECT j.id_jadwal, j.nim, m.nama AS nama_mahasiswa, j.jenis_sidang,
           CONVERT(CHAR(10), j.tanggal, 23) AS tanggal, j.id_sesi,
           ISNULL(j.id_sesi_selesai, j.id_sesi) AS id_sesi_selesai,
           CASE WHEN ISNULL(j.id_sesi_selesai, j.id_sesi) = j.id_sesi THEN s.nama_sesi
                ELSE CONCAT(s.nama_sesi, N' - ', s2.nama_sesi) END AS nama_sesi,
           CONVERT(CHAR(5), s.jam_mulai, 108) AS jam_mulai, CONVERT(CHAR(5), s2.jam_selesai, 108) AS jam_selesai,
           j.id_ruangan, r.nama_ruangan, ss.[status] AS status_tahap,
           CASE WHEN EXISTS (
               SELECT 1 FROM dbo.Nilai n JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
               WHERE n.nim = j.nim
                 AND dn.jenis_nilai = CASE j.jenis_sidang WHEN N'Sidang TA' THEN N'Sidang Akhir' ELSE j.jenis_sidang END
           ) THEN 1 ELSE 0 END AS ada_nilai
    FROM dbo.Jadwal j ${kunci ? 'WITH (UPDLOCK, HOLDLOCK)' : ''}
    JOIN dbo.Mahasiswa m ON m.nim = j.nim
    JOIN dbo.Sesi s ON s.id_sesi = j.id_sesi
    JOIN dbo.Sesi s2 ON s2.id_sesi = ISNULL(j.id_sesi_selesai, j.id_sesi)
    JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
    LEFT JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
    WHERE j.id_jadwal = @id AND j.diarsipkan = 0;

    SELECT mg.nip, d.nama, mg.peran, mg.urutan
    FROM dbo.Menguji mg ${kunci ? 'WITH (UPDLOCK, HOLDLOCK)' : ''}
    JOIN dbo.Dosen d ON d.nip = mg.nip
    WHERE mg.id_jadwal = @id
    ORDER BY mg.urutan;
  `);
  const jadwal = res.recordsets[0][0];
  if (!jadwal) return null;
  return { ...jadwal, ada_nilai: Boolean(jadwal.ada_nilai), dosen: res.recordsets[1] };
}

/**
 * Data untuk memeriksa slot (tanggal, sesi, ruangan) bagi sebuah jadwal.
 * Jadwal itu sendiri dikecualikan, sehingga slot lamanya tidak dihitung bentrok.
 */
async function dataSlot(tx, { idJadwal, nim, tanggal, idSesi, idSesiSelesai = null, idRuangan, hari, nip = [] }) {
  const sql = getSql();
  const sesiAkhir = idSesiSelesai || idSesi;
  const req = (await permintaan(tx))
    .input('id', sql.Int, idJadwal)
    .input('nim', sql.VarChar(15), nim)
    .input('tgl', sql.VarChar(10), tanggal)
    .input('sesi', sql.TinyInt, idSesi)
    .input('sesi_akhir', sql.TinyInt, sesiAkhir)
    .input('ruang', sql.Int, idRuangan)
    .input('hari', sql.NVarChar(10), hari);
  const daftarNip = nip.map((n, i) => {
    req.input(`nip_${i}`, sql.VarChar(25), n);
    return `@nip_${i}`;
  });
  const inNip = daftarNip.length ? daftarNip.join(', ') : 'NULL';

  const res = await req.query(`
    SELECT
      (SELECT nama_ruangan FROM dbo.Ruangan WHERE id_ruangan = @ruang) AS nama_ruangan,
      CASE WHEN @sesi_akhir = @sesi
           THEN (SELECT nama_sesi FROM dbo.Sesi WHERE id_sesi = @sesi)
           ELSE CONCAT((SELECT nama_sesi FROM dbo.Sesi WHERE id_sesi = @sesi), N' - ',
                       (SELECT nama_sesi FROM dbo.Sesi WHERE id_sesi = @sesi_akhir))
      END AS nama_sesi,
      (SELECT CONVERT(CHAR(5), jam_mulai, 108) FROM dbo.Sesi WHERE id_sesi = @sesi) AS jam_mulai,
      (SELECT CONVERT(CHAR(5), jam_selesai, 108) FROM dbo.Sesi WHERE id_sesi = @sesi_akhir) AS jam_selesai,
      (SELECT TOP 1 CONCAT(m.nama, N' (', j.jenis_sidang, N')')
         FROM dbo.Jadwal j WITH (UPDLOCK, HOLDLOCK)
         JOIN dbo.Mahasiswa m ON m.nim = j.nim
        WHERE j.id_ruangan = @ruang AND j.tanggal = CAST(@tgl AS DATE)
          AND j.id_sesi <= @sesi_akhir AND ISNULL(j.id_sesi_selesai, j.id_sesi) >= @sesi
          AND j.id_jadwal <> @id AND j.diarsipkan = 0) AS ruangan_dipakai,
      (SELECT TOP 1 j.jenis_sidang FROM dbo.Jadwal j
        WHERE j.nim = @nim AND j.tanggal = CAST(@tgl AS DATE)
          AND j.id_sesi <= @sesi_akhir AND ISNULL(j.id_sesi_selesai, j.id_sesi) >= @sesi
          AND j.id_jadwal <> @id AND j.diarsipkan = 0) AS mahasiswa_bentrok;

    SELECT DISTINCT mg.nip, d.nama
    FROM dbo.Jadwal j
    JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
    JOIN dbo.Dosen d ON d.nip = mg.nip
    WHERE j.tanggal = CAST(@tgl AS DATE)
      AND j.id_sesi <= @sesi_akhir AND ISNULL(j.id_sesi_selesai, j.id_sesi) >= @sesi
      AND j.id_jadwal <> @id AND j.diarsipkan = 0
      AND mg.nip IN (${inNip});

    -- Dosen yang berhalangan pada tanggal & rentang sesi ini (Halangan_Dosen, migrasi 21)
    SELECT h.nip, STRING_AGG(ISNULL(h.alasan, N''), N'; ') AS alasan
    FROM dbo.Halangan_Dosen h
    WHERE CAST(@tgl AS DATE) BETWEEN h.tanggal_mulai AND h.tanggal_akhir
      AND (h.seharian = 1 OR EXISTS (SELECT 1 FROM dbo.Halangan_Dosen_Sesi hs
                                     WHERE hs.id_halangan = h.id_halangan AND hs.id_sesi BETWEEN @sesi AND @sesi_akhir))
      AND h.nip IN (${inNip})
    GROUP BY h.nip;

    -- Pemakaian ruangan yang beririsan dengan rentang jam sesi pada tanggal ini (Pemakaian_Ruangan, migrasi 22)
    SELECT TOP 1 ISNULL(p.keterangan, N'') AS keterangan,
           CONVERT(VARCHAR(5), p.jam_mulai, 108) AS jam_mulai, CONVERT(VARCHAR(5), p.jam_selesai, 108) AS jam_selesai
    FROM dbo.Pemakaian_Ruangan p
    JOIN dbo.Sesi s ON s.id_sesi = @sesi
    JOIN dbo.Sesi s2 ON s2.id_sesi = @sesi_akhir
    WHERE p.id_ruangan = @ruang
      AND (p.hari IS NULL OR p.hari = @hari)
      AND (p.tanggal_mulai IS NULL OR p.tanggal_mulai <= CAST(@tgl AS DATE))
      AND (p.tanggal_akhir IS NULL OR p.tanggal_akhir >= CAST(@tgl AS DATE))
      AND p.jam_mulai < s2.jam_selesai AND p.jam_selesai > s.jam_mulai
    ORDER BY p.jam_mulai;
  `);
  const info = res.recordsets[0][0];
  return {
    ...info,
    dosen_bentrok: res.recordsets[1],
    dosen_halangan: new Map(res.recordsets[2].map((r) => [r.nip, r.alasan || ''])),
    pemakaian_ruangan: res.recordsets[3][0] || null,
  };
}

async function ambilDosen(tx, nip) {
  const sql = getSql();
  const res = await (await permintaan(tx))
    .input('nip', sql.VarChar(25), nip)
    .query('SELECT nip, nama FROM dbo.Dosen WHERE nip = @nip');
  return res.recordset[0] || null;
}

async function listRuangan() {
  const res = await (await permintaan()).query('SELECT id_ruangan, nama_ruangan FROM dbo.Ruangan ORDER BY nama_ruangan');
  return res.recordset;
}

/* ------------------------------------------------------------------
   Perubahan Jadwal / Menguji (selalu di dalam transaksi)
   ------------------------------------------------------------------ */

async function pindahkanJadwal(tx, { idJadwal, tanggal, idSesi, idSesiSelesai = null, idRuangan }) {
  const sql = getSql();
  const res = await new sql.Request(tx)
    .input('id', sql.Int, idJadwal)
    .input('tgl', sql.VarChar(10), tanggal)
    .input('sesi', sql.TinyInt, idSesi)
    .input('sesi_akhir', sql.TinyInt, idSesiSelesai || idSesi)
    .input('ruang', sql.Int, idRuangan)
    .query(`UPDATE dbo.Jadwal SET tanggal = CAST(@tgl AS DATE), id_sesi = @sesi, id_sesi_selesai = @sesi_akhir, id_ruangan = @ruang
            WHERE id_jadwal = @id AND diarsipkan = 0`);
  return res.rowsAffected[0] > 0;
}

/** Peran dan urutan tetap; hanya dosennya yang berganti. Pembimbing tidak bisa diganti. */
async function gantiPenguji(tx, { idJadwal, nipLama, nipBaru }) {
  const sql = getSql();
  const res = await new sql.Request(tx)
    .input('id', sql.Int, idJadwal)
    .input('lama', sql.VarChar(25), nipLama)
    .input('baru', sql.VarChar(25), nipBaru)
    .query(`UPDATE dbo.Menguji SET nip = @baru
            WHERE id_jadwal = @id AND nip = @lama AND peran = N'Penguji'`);
  return res.rowsAffected[0] > 0;
}

/** Menguji dan Reschedule jadwal ini ikut terhapus (ON DELETE CASCADE). */
async function hapusJadwal(tx, idJadwal) {
  const sql = getSql();
  const res = await new sql.Request(tx)
    .input('id', sql.Int, idJadwal)
    .query('DELETE FROM dbo.Jadwal WHERE id_jadwal = @id');
  return res.rowsAffected[0] > 0;
}

/** Log audit ditulis di dalam transaksi yang sama: perubahan tanpa catatan tidak mungkin tersimpan. */
async function catatAudit(tx, { email, aksi, ip, idJadwal, lama = null, baru = null }) {
  const sql = getSql();
  await new sql.Request(tx)
    .input('email', sql.NVarChar(150), email)
    .input('aksi', sql.NVarChar(50), aksi)
    .input('id', sql.NVarChar(50), String(idJadwal))
    .input('lama', sql.NVarChar(sql.MAX), lama ? JSON.stringify(lama) : null)
    .input('baru', sql.NVarChar(sql.MAX), baru ? JSON.stringify(baru) : null)
    .input('ip', sql.NVarChar(45), ip || '127.0.0.1')
    .query(`INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
            VALUES (@email, @aksi, N'Jadwal', @id, @lama, @baru, @ip)`);
}

/**
 * Pemberitahuan dari admin lewat tabel Pesan.
 * @param {Array<{role:'mahasiswa'|'dosen', id:string}>} penerima
 */
async function kirimPesan(tx, { idAdmin, penerima, header, isi }) {
  const sql = getSql();
  const unik = new Map(penerima.map((p) => [`${p.role}|${p.id}`, p]));
  for (const p of unik.values()) {
    await new sql.Request(tx)
      .input('admin', sql.Int, idAdmin)
      .input('pengirim', sql.VarChar(30), idAdmin === null ? 'system' : String(idAdmin))
      .input('nim', sql.VarChar(15), p.role === 'mahasiswa' ? p.id : null)
      .input('nip', sql.VarChar(25), p.role === 'dosen' ? p.id : null)
      .input('role', sql.VarChar(20), p.role)
      .input('penerima', sql.VarChar(30), p.id)
      .input('header', sql.NVarChar(150), header.slice(0, 150))
      .input('isi', sql.NVarChar(sql.MAX), isi)
      .query(`INSERT INTO dbo.Pesan (id_admin, nim, nip, pengirim_role, pengirim_id, penerima_role, penerima_id,
                                     header, isi_pesan, status_dibaca, tanggal_kirim)
              VALUES (@admin, @nim, @nip, 'admin', @pengirim, @role, @penerima, @header, @isi, 0, SYSDATETIME())`);
  }
}

/* ------------------------------------------------------------------
   Pengajuan dosen (tabel Reschedule)
   ------------------------------------------------------------------ */

const SELECT_PENGAJUAN = `
  SELECT r.id_reschedule, r.id_jadwal, r.jenis, r.[status], r.alasan,
         r.nip, dp.nama AS nama_pengaju,
         CONVERT(CHAR(10), r.tanggal, 23) AS tanggal_usulan, r.id_sesi AS id_sesi_usulan,
         CASE WHEN j.jenis_sidang IN (N'Sidang TA', N'SidangTA_Rekognisi')
                   AND su2.id_sesi IS NOT NULL AND su2.jam_mulai = su.jam_selesai
              THEN CONCAT(su.nama_sesi, N' - ', su2.nama_sesi)
              ELSE su.nama_sesi END AS sesi_usulan,
         CONVERT(CHAR(5), su.jam_mulai, 108) AS jam_mulai_usulan,
         CONVERT(CHAR(5), CASE WHEN j.jenis_sidang IN (N'Sidang TA', N'SidangTA_Rekognisi')
                                    AND su2.id_sesi IS NOT NULL AND su2.jam_mulai = su.jam_selesai
                               THEN su2.jam_selesai ELSE su.jam_selesai END, 108) AS jam_selesai_usulan,
         r.id_ruangan AS id_ruangan_usulan, ru.nama_ruangan AS ruangan_usulan,
         r.nip_pengganti, dg.nama AS nama_pengganti,
         CONVERT(CHAR(16), r.tanggal_pengajuan, 120) AS tanggal_pengajuan,
         r.catatan_admin, CONVERT(CHAR(16), r.tanggal_keputusan, 120) AS tanggal_keputusan,
         a.nama AS nama_admin,
         j.nim, m.nama AS nama_mahasiswa, j.jenis_sidang,
         CONVERT(CHAR(10), j.tanggal, 23) AS tanggal_jadwal, j.id_sesi AS id_sesi_jadwal,
         ISNULL(j.id_sesi_selesai, j.id_sesi) AS id_sesi_selesai_jadwal,
         CASE WHEN ISNULL(j.id_sesi_selesai, j.id_sesi) = j.id_sesi THEN sj.nama_sesi
              ELSE CONCAT(sj.nama_sesi, N' - ', sj2.nama_sesi) END AS sesi_jadwal,
         CONVERT(CHAR(5), sj.jam_mulai, 108) AS jam_mulai_jadwal, CONVERT(CHAR(5), sj2.jam_selesai, 108) AS jam_selesai_jadwal,
         j.id_ruangan AS id_ruangan_jadwal, rj.nama_ruangan AS ruangan_jadwal
  FROM dbo.Reschedule r
  JOIN dbo.Jadwal j ON j.id_jadwal = r.id_jadwal
  JOIN dbo.Mahasiswa m ON m.nim = j.nim
  JOIN dbo.Sesi sj ON sj.id_sesi = j.id_sesi
  JOIN dbo.Sesi sj2 ON sj2.id_sesi = ISNULL(j.id_sesi_selesai, j.id_sesi)
  JOIN dbo.Ruangan rj ON rj.id_ruangan = j.id_ruangan
  JOIN dbo.Dosen dp ON dp.nip = r.nip
  LEFT JOIN dbo.Sesi su ON su.id_sesi = r.id_sesi
  LEFT JOIN dbo.Sesi su2 ON su2.id_sesi = CASE WHEN j.jenis_sidang IN (N'Sidang TA', N'SidangTA_Rekognisi') THEN r.id_sesi + 1 ELSE NULL END
  LEFT JOIN dbo.Ruangan ru ON ru.id_ruangan = r.id_ruangan
  LEFT JOIN dbo.Dosen dg ON dg.nip = r.nip_pengganti
  LEFT JOIN dbo.Admin_Dosen_TA a ON a.id_admin = r.id_admin
`;

async function listPengajuan({ nip = null, id = null } = {}, tx = null) {
  const sql = getSql();
  const req = await permintaan(tx);
  const where = [];
  if (nip !== null) {
    req.input('nip', sql.VarChar(25), nip);
    where.push('r.nip = @nip');
  }
  if (id !== null) {
    req.input('id', sql.Int, id);
    where.push('r.id_reschedule = @id');
  }
  const res = await req.query(`${SELECT_PENGAJUAN}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY CASE WHEN r.[status] = N'Menunggu' THEN 0 ELSE 1 END, r.tanggal_pengajuan DESC, r.id_reschedule DESC`);
  return res.recordset;
}

/** Baris pengajuan dikunci sampai transaksi selesai, sehingga dua admin tidak memutuskan bersamaan. */
async function ambilPengajuanTerkunci(tx, id) {
  const sql = getSql();
  const res = await new sql.Request(tx)
    .input('id', sql.Int, id)
    .query(`SELECT id_reschedule, id_jadwal, nip, jenis, [status], alasan,
                   CONVERT(CHAR(10), tanggal, 23) AS tanggal, id_sesi, id_ruangan
            FROM dbo.Reschedule WITH (UPDLOCK, HOLDLOCK)
            WHERE id_reschedule = @id`);
  return res.recordset[0] || null;
}

async function insertPengajuan({ idJadwal, nip, jenis, tanggal = null, idSesi = null, alasan }) {
  const sql = getSql();
  const res = await (await permintaan())
    .input('id', sql.Int, idJadwal)
    .input('nip', sql.VarChar(25), nip)
    .input('jenis', sql.NVarChar(20), jenis)
    .input('tgl', sql.VarChar(10), tanggal)
    .input('sesi', sql.TinyInt, idSesi)
    .input('alasan', sql.NVarChar(500), alasan)
    .query(`INSERT INTO dbo.Reschedule (id_jadwal, nip, jenis, tanggal, id_sesi, alasan)
            OUTPUT INSERTED.id_reschedule
            VALUES (@id, @nip, @jenis, CAST(@tgl AS DATE), @sesi, @alasan)`);
  return res.recordset[0].id_reschedule;
}

/**
 * Keputusan admin. Untuk pengajuan yang disetujui, kolom usulan diisi nilai yang benar-benar
 * diterapkan (admin boleh memilih slot atau ruangan lain).
 */
async function putuskanPengajuan(tx, { id, status, idAdmin, catatan, tanggal, idSesi, idRuangan, nipPengganti }) {
  const sql = getSql();
  const res = await new sql.Request(tx)
    .input('id', sql.Int, id)
    .input('status', sql.NVarChar(20), status)
    .input('admin', sql.Int, idAdmin)
    .input('catatan', sql.NVarChar(500), catatan || null)
    .input('tgl', sql.VarChar(10), tanggal || null)
    .input('sesi', sql.TinyInt, idSesi || null)
    .input('ruang', sql.Int, idRuangan || null)
    .input('pengganti', sql.VarChar(25), nipPengganti || null)
    .query(`UPDATE dbo.Reschedule
            SET [status] = @status, id_admin = @admin, catatan_admin = @catatan,
                tanggal_keputusan = ${SEKARANG_WIB},
                tanggal = CASE WHEN jenis = N'Pindah Jadwal' THEN COALESCE(CAST(@tgl AS DATE), tanggal) END,
                id_sesi = CASE WHEN jenis = N'Pindah Jadwal' THEN COALESCE(@sesi, id_sesi) END,
                id_ruangan = CASE WHEN jenis = N'Pindah Jadwal' THEN COALESCE(@ruang, id_ruangan) END,
                nip_pengganti = CASE WHEN jenis = N'Ganti Penguji' THEN COALESCE(@pengganti, nip_pengganti) END
            WHERE id_reschedule = @id AND [status] = N'Menunggu'`);
  return res.rowsAffected[0] > 0;
}

async function tarikPengajuan({ id, nip }) {
  const sql = getSql();
  const res = await (await permintaan())
    .input('id', sql.Int, id)
    .input('nip', sql.VarChar(25), nip)
    .query(`UPDATE dbo.Reschedule
            SET [status] = N'Ditarik', tanggal_keputusan = ${SEKARANG_WIB}
            WHERE id_reschedule = @id AND nip = @nip AND [status] = N'Menunggu'`);
  return res.rowsAffected[0] > 0;
}

module.exports = {
  kunciPenjadwalan,
  ambilJadwal,
  dataSlot,
  ambilDosen,
  listRuangan,
  pindahkanJadwal,
  gantiPenguji,
  hapusJadwal,
  catatAudit,
  kirimPesan,
  listPengajuan,
  ambilPengajuanTerkunci,
  insertPengajuan,
  putuskanPengajuan,
  tarikPengajuan,
};
