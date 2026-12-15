/**
 * constraint.repository.js - Repository untuk constraint jadwal dosen
 */
const { getPool, getSql } = require('../config/database');

/**
 * Simpan sesi-sesi (id_sesi master dbo.Sesi) untuk satu baris Jadwal_Kosong_Dosen.
 * Sesi yang sudah ada dilewati (PK id_jadwal_kosong + id_sesi).
 */
async function _insertSesi(tx, sql, idJadwalKosong, sesiIds = []) {
  for (const idSesi of [...new Set(sesiIds)]) {
    await new sql.Request(tx)
      .input('id', sql.Int, idJadwalKosong)
      .input('id_sesi', sql.TinyInt, idSesi)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Sesi WHERE id_jadwal_kosong = @id AND id_sesi = @id_sesi)
          INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi) VALUES (@id, @id_sesi)
      `);
  }
}

/**
 * Simpan constraint jadwal kosong dosen.
 * Satu dosen hanya punya SATU baris per tanggal (UQ_JKD_nip_tanggal): bila tanggal itu sudah ada,
 * sesi baru digabungkan ke baris yang sama.
 * @param {{nip:string, tanggal:string, sesiIds:number[]}} data
 * @returns {Promise<Object>} - Constraint yang disimpan dengan id
 */
async function simpanConstraint(data) {
  const pool = await getPool();
  const sql = getSql();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin();

    const res = await new sql.Request(tx)
      .input('nip', sql.VarChar(25), data.nip)
      .input('hari_tanggal', sql.Date, data.tanggal)
      .query(`
        DECLARE @id INT = (SELECT id_jadwal_kosong FROM dbo.Jadwal_Kosong_Dosen WITH (UPDLOCK, HOLDLOCK)
                           WHERE nip = @nip AND hari_tanggal = @hari_tanggal);
        IF @id IS NULL
        BEGIN
          INSERT INTO dbo.Jadwal_Kosong_Dosen (nip, hari_tanggal) VALUES (@nip, @hari_tanggal);
          SET @id = SCOPE_IDENTITY();
          SELECT @id AS id_jadwal_kosong, CAST(0 AS BIT) AS digabung;
        END
        ELSE
          SELECT @id AS id_jadwal_kosong, CAST(1 AS BIT) AS digabung;
      `);
    const { id_jadwal_kosong: idJadwalKosong, digabung } = res.recordset[0];

    await _insertSesi(tx, sql, idJadwalKosong, data.sesiIds);
    await tx.commit();

    return {
      id_jadwal_kosong: idJadwalKosong,
      digabung: Boolean(digabung),
      ...data,
    };
  } catch (err) {
    await tx.rollback().catch(() => {}); // jangan sampai menutupi error asli
    throw err;
  }
}

/**
 * Ambil semua constraint jadwal kosong dosen dengan filter opsional
 * @param {Object} filters - Filter pencarian
 * @returns {Promise<Array>} - Daftar constraint
 */
async function getConstraintList(filters = {}) {
  const pool = await getPool();
  const sql = getSql();
  const req = pool.request();

  const where = [];
  if (filters.nip) {
    req.input('nip', sql.VarChar(25), filters.nip);
    where.push('jkd.nip = @nip');
  }
  if (filters.tanggalMulai) {
    req.input('tanggalMulai', sql.Date, filters.tanggalMulai);
    where.push('jkd.hari_tanggal >= @tanggalMulai');
  }
  if (filters.tanggalAkhir) {
    req.input('tanggalAkhir', sql.Date, filters.tanggalAkhir);
    where.push('jkd.hari_tanggal <= @tanggalAkhir');
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const result = await req.query(`
    SELECT
      jkd.id_jadwal_kosong,
      jkd.nip,
      d.nama AS nama_dosen,
      jkd.hari_tanggal,
      s.id_sesi,
      s.nama_sesi,
      CONVERT(VARCHAR(5), s.jam_mulai, 108) AS jam_mulai,
      CONVERT(VARCHAR(5), s.jam_selesai, 108) AS jam_selesai
    FROM dbo.Jadwal_Kosong_Dosen jkd
    INNER JOIN dbo.Dosen d ON d.nip = jkd.nip
    LEFT JOIN dbo.Jadwal_Kosong_Sesi jks ON jks.id_jadwal_kosong = jkd.id_jadwal_kosong
    LEFT JOIN dbo.Sesi s ON s.id_sesi = jks.id_sesi
    ${whereSql}
    ORDER BY jkd.hari_tanggal ASC, jkd.nip ASC, s.jam_mulai ASC
  `);

  const grouped = new Map();
  for (const row of result.recordset) {
    const key = row.id_jadwal_kosong;
    if (!grouped.has(key)) {
      grouped.set(key, {
        id_jadwal_kosong: row.id_jadwal_kosong,
        nip: row.nip,
        nama_dosen: row.nama_dosen,
        tanggal: row.hari_tanggal instanceof Date
          ? row.hari_tanggal.toISOString().slice(0, 10)
          : String(row.hari_tanggal || '').slice(0, 10),
        sesiList: [],
      });
    }
    if (row.id_sesi !== null && row.id_sesi !== undefined) {
      grouped.get(key).sesiList.push({
        sesi_id: Number(row.id_sesi),
        sesi_jam: `${row.nama_sesi} (${row.jam_mulai}-${row.jam_selesai})`,
      });
    }
  }

  return Array.from(grouped.values());
}

/**
 * Hapus constraint jadwal kosong dosen berdasarkan ID
 * @param {number} idJadwalKosong 
 * @returns {Promise<boolean>}
 */
async function hapusConstraint(idJadwalKosong) {
  const pool = await getPool();
  const sql = getSql();

  const result = await pool.request()
    .input('id', sql.Int, idJadwalKosong)
    .query(`
      DELETE FROM dbo.Jadwal_Kosong_Dosen
      WHERE id_jadwal_kosong = @id
    `);

  return result.rowsAffected[0] > 0;
}

/**
 * Update constraint jadwal kosong dosen
 * @param {number} idJadwalKosong 
 * @param {Object} data 
 * @returns {Promise<Object>}
 */
async function updateConstraint(idJadwalKosong, data) {
  const pool = await getPool();
  const sql = getSql();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin();

    // Update tanggal di Jadwal_Kosong_Dosen
    const upd = await new sql.Request(tx)
      .input('id', sql.Int, idJadwalKosong)
      .input('tanggal', sql.Date, data.tanggal)
      .query(`
        UPDATE dbo.Jadwal_Kosong_Dosen
        SET hari_tanggal = @tanggal
        WHERE id_jadwal_kosong = @id
      `);

    // Constraint tidak ditemukan -> kembalikan null (service memetakan ke 404)
    if (!upd.rowsAffected || upd.rowsAffected[0] === 0) {
      await tx.rollback();
      return null;
    }

    // Ganti seluruh sesi
    await new sql.Request(tx)
      .input('id', sql.Int, idJadwalKosong)
      .query(`DELETE FROM dbo.Jadwal_Kosong_Sesi WHERE id_jadwal_kosong = @id`);
    await _insertSesi(tx, sql, idJadwalKosong, data.sesiIds);

    await tx.commit();

    return {
      id_jadwal_kosong: idJadwalKosong,
      ...data,
    };
  } catch (err) {
    await tx.rollback().catch(() => {}); // jangan sampai menutupi error asli
    throw err;
  }
}

/**
 * Ambil kepakaran dosen dari tabel Dosen_Kepakaran
 * @param {string} nip 
 * @returns {Promise<Array<string>>}
 */
async function getDosenKepakaran(nip) {
  const pool = await getPool();
  const sql = getSql();

  const result = await pool.request()
    .input('nip', sql.VarChar(25), nip)
    .query(`
      SELECT kepakaran
      FROM dbo.Dosen_Kepakaran
      WHERE nip = @nip
      ORDER BY kepakaran ASC
    `);

  return result.recordset.map(r => r.kepakaran);
}

/**
 * Hapus semua constraint untuk rentang tanggal tertentu (untuk reset/regenerate)
 * @param {string} tanggalMulai 
 * @param {string} tanggalAkhir 
 * @returns {Promise<number>} - Jumlah constraint yang dihapus
 */
async function hapusConstraintByTanggalRange(tanggalMulai, tanggalAkhir) {
  const pool = await getPool();
  const sql = getSql();

  const result = await pool.request()
    .input('tanggalMulai', sql.Date, tanggalMulai)
    .input('tanggalAkhir', sql.Date, tanggalAkhir)
    .query(`
      DELETE FROM dbo.Jadwal_Kosong_Dosen
      WHERE hari_tanggal BETWEEN @tanggalMulai AND @tanggalAkhir
    `);

  return result.rowsAffected[0] || 0;
}

module.exports = {
  simpanConstraint,
  getConstraintList,
  hapusConstraint,
  updateConstraint,
  getDosenKepakaran,
  hapusConstraintByTanggalRange,
};
