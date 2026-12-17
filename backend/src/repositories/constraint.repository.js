/**
 * constraint.repository.js - halangan dosen (tabel Halangan_Dosen & Halangan_Dosen_Sesi, migrasi 21).
 *
 * Dosen dianggap selalu tersedia; yang disimpan hanya kapan dosen TIDAK bisa menguji.
 */
const { getPool, getSql } = require('../config/database');

const tgl = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d || '').slice(0, 10));

async function permintaan(tx) {
  const sql = getSql();
  return tx ? new sql.Request(tx) : (await getPool()).request();
}

/** Satukan baris JOIN sesi menjadi satu objek per halangan. */
function kelompokkan(recordset) {
  const byId = new Map();
  for (const r of recordset) {
    if (!byId.has(r.id_halangan)) {
      byId.set(r.id_halangan, {
        id_halangan: r.id_halangan,
        nip: r.nip,
        nama_dosen: r.nama_dosen,
        kepakaran: r.kepakaran || '',
        tanggal_mulai: tgl(r.tanggal_mulai),
        tanggal_akhir: tgl(r.tanggal_akhir),
        seharian: Boolean(r.seharian),
        alasan: r.alasan || '',
        sesi: [],
      });
    }
    if (r.id_sesi !== null && r.id_sesi !== undefined) byId.get(r.id_halangan).sesi.push(Number(r.id_sesi));
  }
  return [...byId.values()];
}

/**
 * Halangan yang beririsan dengan rentang tanggal (opsional: hanya dosen tertentu).
 * Dipakai daftar halangan, generate jadwal, dan pemeriksaan perubahan jadwal.
 */
async function listHalangan({ nip = null, tanggalAwal = null, tanggalAkhir = null, nipList = null } = {}, tx = null) {
  const sql = getSql();
  const req = await permintaan(tx);
  const where = [];
  if (nip) {
    req.input('nip', sql.VarChar(25), nip);
    where.push('h.nip = @nip');
  }
  if (tanggalAwal) {
    req.input('awal', sql.VarChar(10), tanggalAwal);
    where.push('h.tanggal_akhir >= CAST(@awal AS DATE)');
  }
  if (tanggalAkhir) {
    req.input('akhir', sql.VarChar(10), tanggalAkhir);
    where.push('h.tanggal_mulai <= CAST(@akhir AS DATE)');
  }
  if (Array.isArray(nipList)) {
    const ph = nipList.map((n, i) => {
      req.input(`n${i}`, sql.VarChar(25), n);
      return `@n${i}`;
    });
    where.push(`h.nip IN (${ph.length ? ph.join(', ') : 'NULL'})`);
  }
  const res = await req.query(`
    SELECT h.id_halangan, h.nip, d.nama AS nama_dosen, h.tanggal_mulai, h.tanggal_akhir, h.seharian, h.alasan,
           hs.id_sesi,
           (SELECT STRING_AGG(k.kepakaran, ', ') FROM dbo.Dosen_Kepakaran k WHERE k.nip = h.nip) AS kepakaran
    FROM dbo.Halangan_Dosen h
    JOIN dbo.Dosen d ON d.nip = h.nip
    LEFT JOIN dbo.Halangan_Dosen_Sesi hs ON hs.id_halangan = h.id_halangan
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY h.tanggal_mulai ASC, d.nama ASC, h.id_halangan ASC, hs.id_sesi ASC`);
  return kelompokkan(res.recordset);
}

async function findById(id) {
  const sql = getSql();
  const res = await (await permintaan())
    .input('id', sql.Int, id)
    .query(`
      SELECT h.id_halangan, h.nip, d.nama AS nama_dosen, h.tanggal_mulai, h.tanggal_akhir, h.seharian, h.alasan, hs.id_sesi,
             NULL AS kepakaran
      FROM dbo.Halangan_Dosen h
      JOIN dbo.Dosen d ON d.nip = h.nip
      LEFT JOIN dbo.Halangan_Dosen_Sesi hs ON hs.id_halangan = h.id_halangan
      WHERE h.id_halangan = @id`);
  return kelompokkan(res.recordset)[0] || null;
}

async function dosenAda(nip) {
  const sql = getSql();
  const res = await (await permintaan()).input('nip', sql.VarChar(25), nip).query('SELECT nama FROM dbo.Dosen WHERE nip = @nip');
  return res.recordset[0] || null;
}

/** Simpan satu halangan beserta sesinya dalam satu transaksi. */
async function createHalangan({ nip, tanggalMulai, tanggalAkhir, seharian, sesiIds = [], alasan = null }) {
  const transaksi = require('../utils/transaksi');
  const sql = getSql();
  return transaksi.jalankanTransaksi(async (tx) => {
    const res = await new sql.Request(tx)
      .input('nip', sql.VarChar(25), nip)
      .input('mulai', sql.VarChar(10), tanggalMulai)
      .input('akhir', sql.VarChar(10), tanggalAkhir)
      .input('seharian', sql.Bit, seharian ? 1 : 0)
      .input('alasan', sql.NVarChar(200), alasan || null)
      .query(`INSERT INTO dbo.Halangan_Dosen (nip, tanggal_mulai, tanggal_akhir, seharian, alasan)
              OUTPUT INSERTED.id_halangan
              VALUES (@nip, CAST(@mulai AS DATE), CAST(@akhir AS DATE), @seharian, @alasan)`);
    const id = res.recordset[0].id_halangan;
    if (!seharian) {
      for (const idSesi of [...new Set(sesiIds)]) {
        await new sql.Request(tx)
          .input('id', sql.Int, id)
          .input('sesi', sql.TinyInt, idSesi)
          .query('INSERT INTO dbo.Halangan_Dosen_Sesi (id_halangan, id_sesi) VALUES (@id, @sesi)');
      }
    }
    return id;
  });
}

/** Sesi ikut terhapus (ON DELETE CASCADE). */
async function deleteHalangan(id) {
  const sql = getSql();
  const res = await (await permintaan()).input('id', sql.Int, id).query('DELETE FROM dbo.Halangan_Dosen WHERE id_halangan = @id');
  return res.rowsAffected[0] > 0;
}

module.exports = { listHalangan, findById, dosenAda, createHalangan, deleteHalangan };
