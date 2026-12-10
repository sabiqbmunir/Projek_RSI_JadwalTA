const { getPool, getSql } = require('../config/database');

class TopikSkripsiRepository {
    /**
     * Mengambil daftar mahasiswa beserta topik skripsi mereka (jika ada).
     * Untuk fitur "Kepakaran Skripsi" di dashboard dosen.
     */
    async getMahasiswaWithTopik({ page = 1, per_page = 15, search = '' }) {
        const pool = await getPool();
        const sql = getSql();
        const offset = (page - 1) * per_page;

        const countReq = pool.request();
        let whereClause = '';
        if (search) {
            countReq.input('q', sql.NVarChar(100), `%${search}%`);
            whereClause = 'WHERE m.nama LIKE @q OR m.nim LIKE @q';
        }

        const countRes = await countReq.query(`SELECT COUNT(*) AS total FROM Mahasiswa m ${whereClause}`);
        const total = countRes.recordset[0].total;

        const dataReq = pool.request();
        if (search) dataReq.input('q', sql.NVarChar(100), `%${search}%`);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const dataRes = await dataReq.query(`
            SELECT
                m.nim,
                m.nama,
                m.judul,
                ts.topik AS kepakaran,
                ts.id_topik
            FROM Mahasiswa m
            LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
            ${whereClause}
            ORDER BY m.nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        return { data: dataRes.recordset, total };
    }

    /**
     * Update atau insert topik kepakaran mahasiswa ke tabel Topik_Skripsi.
     * Jika nim sudah ada, update topik. Jika belum ada, insert baru.
     */
    async upsertTopikSkripsi(nim, topik) {
        const pool = await getPool();
        const sql = getSql();

        const request = pool.request();
        request.input('nim', sql.VarChar(15), nim);
        request.input('topik', sql.NVarChar(100), topik);

        // Cek apakah nim sudah ada di Topik_Skripsi
        const checkRes = await request.query(`
            SELECT id_topik FROM Topik_Skripsi WHERE nim = @nim
        `);

        if (checkRes.recordset.length > 0) {
            // UPDATE
            await request.query(`
                UPDATE Topik_Skripsi
                SET topik = @topik
                WHERE nim = @nim
            `);
            return { action: 'updated', nim, topik };
        } else {
            // INSERT
            await request.query(`
                INSERT INTO Topik_Skripsi (nim, topik)
                VALUES (@nim, @topik)
            `);
            return { action: 'inserted', nim, topik };
        }
    }

    /**
     * Mendapatkan topik kepakaran mahasiswa berdasarkan NIM.
     */
    async getTopikByNim(nim) {
        const pool = await getPool();
        const sql = getSql();

        const request = pool.request();
        request.input('nim', sql.VarChar(15), nim);

        const result = await request.query(`
            SELECT id_topik, nim, topik
            FROM Topik_Skripsi
            WHERE nim = @nim
        `);

        return result.recordset[0] || null;
    }
}

module.exports = new TopikSkripsiRepository();
