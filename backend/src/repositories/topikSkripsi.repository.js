const { getPool, getSql } = require('../config/database');

const PEMBIMBING_DISETUJUI_SQL = `
    m.nim IN (
        SELECT p.nim
        FROM Pembimbing p
        WHERE p.nip = @nip
          AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
    )
`;

class TopikSkripsiRepository {
    /**
     * Mengambil daftar mahasiswa beserta topik skripsi mereka (jika ada).
     * Untuk fitur "Kepakaran Skripsi" di dashboard dosen.
     *
     * Jika pemanggil punya NIP (dosen): hanya tampilkan mahasiswa BIMBINGAN (status 'Disetujui').
     * Jika tidak punya NIP: tampilkan semua mahasiswa.
     */
    async getMahasiswaWithTopik({ page = 1, per_page = 15, search = '', nip = null }) {
        const pool = await getPool();
        const sql = getSql();
        const offset = (page - 1) * per_page;
        const cleanNip = nip ? String(nip).trim() : '';

        const whereConditions = [];
        if (cleanNip) whereConditions.push(PEMBIMBING_DISETUJUI_SQL);
        if (search) whereConditions.push('(m.nama LIKE @q OR m.nim LIKE @q)');
        const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

        const bind = (req) => {
            if (search) req.input('q', sql.NVarChar(100), `%${search}%`);
            if (cleanNip) req.input('nip', sql.VarChar(25), cleanNip);
            return req;
        };

        const countRes = await bind(pool.request()).query(`
            SELECT COUNT(*) AS total
            FROM Mahasiswa m
            ${whereClause}
        `);
        const total = countRes.recordset[0].total;

        const dataReq = bind(pool.request());
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);
        const dataRes = await dataReq.query(`
            SELECT
                m.nim,
                m.nama,
                m.judul,
                ts.topik AS kepakaran
            FROM Mahasiswa m
            LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
            ${whereClause}
            ORDER BY m.nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        return { data: dataRes.recordset, total };
    }

    /** Mengecek apakah mahasiswa terdaftar. */
    async mahasiswaExists(nim) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('nim', sql.VarChar(15), nim);
        const res = await req.query(`SELECT 1 AS ok FROM Mahasiswa WHERE nim = @nim`);
        return res.recordset.length > 0;
    }

    /** Mengecek apakah dosen (NIP) adalah pembimbing disetujui dari mahasiswa (NIM). */
    async isPembimbingDisetujui(nip, nim) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('nip', sql.VarChar(25), nip);
        req.input('nim', sql.VarChar(15), nim);
        const res = await req.query(`
            SELECT 1 AS ok
            FROM Mahasiswa m
            WHERE m.nim = @nim AND ${PEMBIMBING_DISETUJUI_SQL}
        `);
        return res.recordset.length > 0;
    }

    /**
     * Update atau insert topik kepakaran mahasiswa ke tabel Topik_Skripsi (atomik via MERGE).
     */
    async upsertTopikSkripsi(nim, topik) {
        const pool = await getPool();
        const sql = getSql();

        const request = pool.request();
        request.input('nim', sql.VarChar(15), nim);
        request.input('topik', sql.NVarChar(100), topik);

        const res = await request.query(`
            MERGE Topik_Skripsi WITH (HOLDLOCK) AS target
            USING (SELECT @nim AS nim, @topik AS topik) AS src
                ON target.nim = src.nim
            WHEN MATCHED THEN
                UPDATE SET topik = src.topik
            WHEN NOT MATCHED THEN
                INSERT (nim, topik) VALUES (src.nim, src.topik)
            OUTPUT $action AS merge_action;
        `);

        const action = res.recordset[0]?.merge_action === 'UPDATE' ? 'updated' : 'inserted';
        return { action, nim, topik };
    }

    /** Jumlah dosen per kepakaran dari Dosen_Kepakaran, mis. { DIKE: 2, CSE: 3 }. */
    async countDosenPerKepakaran() {
        const pool = await getPool();
        const result = await pool.request().query(`
            SELECT kepakaran, COUNT(DISTINCT nip) AS jumlah
            FROM Dosen_Kepakaran
            GROUP BY kepakaran
        `);
        return Object.fromEntries(result.recordset.map((r) => [r.kepakaran, r.jumlah]));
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
            SELECT nim, topik
            FROM Topik_Skripsi
            WHERE nim = @nim
        `);

        return result.recordset[0] || null;
    }
}

module.exports = new TopikSkripsiRepository();
