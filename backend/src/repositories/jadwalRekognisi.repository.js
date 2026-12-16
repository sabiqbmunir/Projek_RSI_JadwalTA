/**
 * jadwalRekognisi.repository.js
 * Jadwal penilaian dokumen Rekognisi: rentang hari, dosen penilai, dan deadline (tanpa jam/ruangan).
 */
const { getPool, getSql } = require('../config/database');

// Waktu WIB, supaya "hari ini" tidak bergantung pada zona waktu server database.
const SEKARANG_WIB = `DATEADD(HOUR, 7, SYSUTCDATETIME())`;

const SELECT_JADWAL = `
    SELECT
        r.id_rekognisi,
        r.nim,
        m.nama AS nama_mahasiswa,
        r.nama_file,
        r.ekstensi_file,
        r.tanggal_upload,
        r.[status] AS status_dokumen,
        jr.id_jadwal_rekognisi,
        jr.nip,
        d.nama AS nama_dosen,
        CONVERT(CHAR(10), jr.tanggal_mulai, 23) AS tanggal_mulai,
        CONVERT(CHAR(10), jr.deadline, 23) AS deadline,
        jr.hasil,
        jr.catatan,
        CONVERT(CHAR(10), jr.tanggal_dinilai, 23) AS tanggal_dinilai
    FROM dbo.Rekognisi r
    JOIN dbo.Mahasiswa m ON m.nim = r.nim
    LEFT JOIN dbo.Jadwal_Rekognisi jr ON jr.id_rekognisi = r.id_rekognisi
    LEFT JOIN dbo.Dosen d ON d.nip = jr.nip
`;

/** Menjalankan query; tabel yang belum ada dijelaskan sebagai migrasi yang belum dijalankan. */
async function jalankan(sqlText, inputs = {}) {
    const pool = await getPool();
    const req = pool.request();
    for (const [nama, [tipe, nilai]] of Object.entries(inputs)) req.input(nama, tipe, nilai);
    try {
        return await req.query(sqlText);
    } catch (err) {
        if (err.number === 208 && /Jadwal_Rekognisi/i.test(err.message)) {
            const e = new Error('Tabel Jadwal_Rekognisi belum ada. Jalankan migrasi database/14_jadwal_rekognisi.sql.');
            e.statusCode = 503;
            e.errorCode = 'ERR-MIGRASI-14';
            e.isOperational = true;
            throw e;
        }
        throw err;
    }
}

/** Tanpa filter: semua dokumen rekognisi, termasuk yang belum dijadwalkan. */
async function list({ nim = null, nip = null } = {}) {
    const sql = getSql();
    const where = [];
    const inputs = {};
    if (nim !== null) {
        where.push('r.nim = @nim');
        inputs.nim = [sql.VarChar(15), nim];
    }
    if (nip !== null) {
        where.push('jr.nip = @nip');
        inputs.nip = [sql.VarChar(25), nip];
    }
    const res = await jalankan(
        `${SELECT_JADWAL}
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY CASE WHEN r.[status] IS NULL THEN 0 ELSE 1 END, jr.deadline, r.tanggal_upload DESC`,
        inputs
    );
    return res.recordset;
}

async function findById(idJadwal) {
    const sql = getSql();
    const res = await jalankan(`${SELECT_JADWAL} WHERE jr.id_jadwal_rekognisi = @id`, { id: [sql.Int, idJadwal] });
    return res.recordset[0] || null;
}

async function findByRekognisi(idRekognisi) {
    const sql = getSql();
    const res = await jalankan(`${SELECT_JADWAL} WHERE r.id_rekognisi = @id`, { id: [sql.Int, idRekognisi] });
    return res.recordset[0] || null;
}

async function dosenAda(nip) {
    const sql = getSql();
    const res = await jalankan('SELECT 1 AS ada FROM dbo.Dosen WHERE nip = @nip', { nip: [sql.VarChar(25), nip] });
    return res.recordset.length > 0;
}

/** Mengembalikan id jadwal baru, atau null bila dokumen sudah dijadwalkan / sudah diputuskan. */
async function create({ idRekognisi, nip, tanggalMulai, deadline }) {
    const sql = getSql();
    try {
        const res = await jalankan(
            `INSERT INTO dbo.Jadwal_Rekognisi (id_rekognisi, nip, tanggal_mulai, deadline)
             OUTPUT INSERTED.id_jadwal_rekognisi
             SELECT r.id_rekognisi, @nip, @mulai, @deadline
             FROM dbo.Rekognisi r
             WHERE r.id_rekognisi = @id AND r.[status] IS NULL
               AND NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Rekognisi x WHERE x.id_rekognisi = r.id_rekognisi)`,
            {
                id: [sql.Int, idRekognisi],
                nip: [sql.VarChar(25), nip],
                mulai: [sql.VarChar(10), tanggalMulai],
                deadline: [sql.VarChar(10), deadline]
            }
        );
        return res.recordset[0]?.id_jadwal_rekognisi ?? null;
    } catch (err) {
        // Dua admin menjadwalkan dokumen yang sama bersamaan
        if (err.number === 2627 || err.number === 2601) return null;
        throw err;
    }
}

/** Hanya jadwal yang belum dinilai dan dokumennya belum diputuskan yang bisa diubah. */
async function update({ idJadwal, nip, tanggalMulai, deadline }) {
    const sql = getSql();
    const res = await jalankan(
        `UPDATE jr
         SET nip = @nip, tanggal_mulai = @mulai, deadline = @deadline
         FROM dbo.Jadwal_Rekognisi jr
         JOIN dbo.Rekognisi r ON r.id_rekognisi = jr.id_rekognisi
         WHERE jr.id_jadwal_rekognisi = @id AND jr.hasil IS NULL AND r.[status] IS NULL`,
        {
            id: [sql.Int, idJadwal],
            nip: [sql.VarChar(25), nip],
            mulai: [sql.VarChar(10), tanggalMulai],
            deadline: [sql.VarChar(10), deadline]
        }
    );
    return res.rowsAffected[0] > 0;
}

async function remove(idJadwal) {
    const sql = getSql();
    const res = await jalankan(
        `DELETE jr
         FROM dbo.Jadwal_Rekognisi jr
         JOIN dbo.Rekognisi r ON r.id_rekognisi = jr.id_rekognisi
         WHERE jr.id_jadwal_rekognisi = @id AND jr.hasil IS NULL AND r.[status] IS NULL`,
        { id: [sql.Int, idJadwal] }
    );
    return res.rowsAffected[0] > 0;
}

/** Hanya dosen yang ditugaskan, mulai tanggal_mulai, dan sebelum admin memutuskan. */
async function simpanPenilaian({ idJadwal, nip, hasil, catatan }) {
    const sql = getSql();
    const res = await jalankan(
        `UPDATE jr
         SET hasil = @hasil, catatan = @catatan, tanggal_dinilai = ${SEKARANG_WIB}
         FROM dbo.Jadwal_Rekognisi jr
         JOIN dbo.Rekognisi r ON r.id_rekognisi = jr.id_rekognisi
         WHERE jr.id_jadwal_rekognisi = @id AND jr.nip = @nip AND r.[status] IS NULL
           AND jr.tanggal_mulai <= CAST(${SEKARANG_WIB} AS DATE)`,
        {
            id: [sql.Int, idJadwal],
            nip: [sql.VarChar(25), nip],
            hasil: [sql.NVarChar(20), hasil],
            catatan: [sql.NVarChar(500), catatan || null]
        }
    );
    return res.rowsAffected[0] > 0;
}

module.exports = { list, findById, findByRekognisi, dosenAda, create, update, remove, simpanPenilaian };
