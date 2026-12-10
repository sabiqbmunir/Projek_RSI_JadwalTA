/**
 * constraint.repository.js - Repository untuk constraint jadwal dosen
 */
const { getPool, getSql } = require('../config/database');

/**
 * Simpan constraint jadwal kosong dosen
 * @param {Object} data - Data constraint
 * @returns {Promise<Object>} - Constraint yang disimpan dengan id
 */
async function simpanConstraint(data) {
  const pool = await getPool();
  const sql = getSql();
  const tx = new sql.Transaction(pool);

  try {
    await tx.begin();

    // Insert ke Jadwal_Kosong_Dosen
    const resJKD = await new sql.Request(tx)
      .input('nip', sql.VarChar(25), data.nip)
      .input('hari_tanggal', sql.Date, data.tanggal)
      .query(`
        INSERT INTO dbo.Jadwal_Kosong_Dosen (nip, hari_tanggal, id_jadwal)
        OUTPUT inserted.id_jadwal_kosong
        VALUES (@nip, @hari_tanggal, NULL)
      `);

    const idJadwalKosong = resJKD.recordset[0].id_jadwal_kosong;

    // Insert sesi-sesi yang tersedia
    if (Array.isArray(data.sesiIds) && data.sesiIds.length > 0) {
      for (const sesiId of data.sesiIds) {
        const sesiLabel = `Sesi ${sesiId}`;
        await new sql.Request(tx)
          .input('id_jadwal_kosong', sql.Int, idJadwalKosong)
          .input('sesi_jam', sql.NVarChar(30), sesiLabel)
          .query(`
            INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, sesi_jam)
            VALUES (@id_jadwal_kosong, @sesi_jam)
          `);
      }
    }

    await tx.commit();

    return {
      id_jadwal_kosong: idJadwalKosong,
      ...data,
    };
  } catch (err) {
    await tx.rollback();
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

  if (filters.tanggalMulai && filters.tanggalAkhir) {
    req.input('tanggalMulai', sql.Date, filters.tanggalMulai);
    req.input('tanggalAkhir', sql.Date, filters.tanggalAkhir);
    where.push('jkd.hari_tanggal BETWEEN @tanggalMulai AND @tanggalAkhir');
  } else if (filters.tanggalMulai) {
    req.input('tanggalMulai', sql.Date, filters.tanggalMulai);
    where.push('jkd.hari_tanggal >= @tanggalMulai');
  } else if (filters.tanggalAkhir) {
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
      jks.sesi_jam
    FROM dbo.Jadwal_Kosong_Dosen jkd
    INNER JOIN dbo.Dosen d ON d.nip = jkd.nip
    LEFT JOIN dbo.Jadwal_Kosong_Sesi jks ON jks.id_jadwal_kosong = jkd.id_jadwal_kosong
    ${whereSql}
    ORDER BY jkd.hari_tanggal ASC, jkd.nip ASC, jks.sesi_jam ASC
  `);

  // Group by id_jadwal_kosong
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
    if (row.sesi_jam) {
      // Extract sesi number from "Sesi 1", "Sesi 2", etc
      const match = /Sesi\s*(\d+)/i.exec(row.sesi_jam);
      const sesiId = match ? parseInt(match[1], 10) : null;
      grouped.get(key).sesiList.push({
        sesi_jam: row.sesi_jam,
        sesi_id: sesiId,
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
    await new sql.Request(tx)
      .input('id', sql.Int, idJadwalKosong)
      .input('tanggal', sql.Date, data.tanggal)
      .query(`
        UPDATE dbo.Jadwal_Kosong_Dosen
        SET hari_tanggal = @tanggal
        WHERE id_jadwal_kosong = @id
      `);

    // Hapus semua sesi lama
    await new sql.Request(tx)
      .input('id', sql.Int, idJadwalKosong)
      .query(`
        DELETE FROM dbo.Jadwal_Kosong_Sesi
        WHERE id_jadwal_kosong = @id
      `);

    // Insert sesi-sesi baru
    if (Array.isArray(data.sesiIds) && data.sesiIds.length > 0) {
      for (const sesiId of data.sesiIds) {
        const sesiLabel = `Sesi ${sesiId}`;
        await new sql.Request(tx)
          .input('id', sql.Int, idJadwalKosong)
          .input('sesi_jam', sql.NVarChar(30), sesiLabel)
          .query(`
            INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, sesi_jam)
            VALUES (@id, @sesi_jam)
          `);
      }
    }

    await tx.commit();

    return {
      id_jadwal_kosong: idJadwalKosong,
      ...data,
    };
  } catch (err) {
    await tx.rollback();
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
