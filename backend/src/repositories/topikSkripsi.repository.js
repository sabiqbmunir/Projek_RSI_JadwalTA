const { getPool, getSql } = require('../config/database');

class TopikSkripsiRepository {
    /**
     * Mengambil daftar mahasiswa beserta topik skripsi mereka (jika ada).
     * Untuk fitur "Kepakaran Skripsi" di dashboard dosen.
     * 
     * Jika dipanggil oleh DOSEN: hanya tampilkan mahasiswa bimbingan (status 'Disetujui')
     * Jika dipanggil oleh ADMIN/STAFF: tampilkan semua mahasiswa
     */
    async getMahasiswaWithTopik({ page = 1, per_page = 15, search = '', nip = null, role = null }) {
        try {
            const pool = await getPool();
            const sql = getSql();
            const offset = (page - 1) * per_page;

            // Normalize role
            const normalizedRole = String(role || '').toLowerCase();
            const isDosen = normalizedRole.includes('dosen') && !normalizedRole.includes('admin') && !normalizedRole.includes('staff');

            console.log('[TopikSkripsi] getMahasiswaWithTopik:', { isDosen, nip, role, normalizedRole });

            // Build WHERE clause
            let whereConditions = [];
            
            // Filter untuk dosen: hanya mahasiswa bimbingan dengan status 'Disetujui'
            if (isDosen && nip) {
                whereConditions.push(`
                    EXISTS (
                        SELECT 1 FROM Pembimbing p 
                        WHERE p.nim = m.nim 
                        AND p.nip = @nip 
                        AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
                    )
                `);
            }

            // Filter search
            if (search) {
                whereConditions.push('(m.nama LIKE @q OR m.nim LIKE @q)');
            }

            const whereClause = whereConditions.length > 0 
                ? 'WHERE ' + whereConditions.join(' AND ')
                : '';

            console.log('[TopikSkripsi] WHERE clause:', whereClause);

            // Count query
            const countReq = pool.request();
            if (search) countReq.input('q', sql.NVarChar(100), `%${search}%`);
            if (isDosen && nip) countReq.input('nip', sql.VarChar(50), nip);

            const countRes = await countReq.query(`
                SELECT COUNT(*) AS total 
                FROM Mahasiswa m 
                ${whereClause}
            `);
            const total = countRes.recordset[0].total;

            console.log('[TopikSkripsi] Total mahasiswa:', total);

            // Data query
            const dataReq = pool.request();
            if (search) dataReq.input('q', sql.NVarChar(100), `%${search}%`);
            if (isDosen && nip) dataReq.input('nip', sql.VarChar(50), nip);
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

            console.log('[TopikSkripsi] Data fetched:', dataRes.recordset.length, 'rows');

            return { data: dataRes.recordset, total };
        } catch (error) {
            console.error('[TopikSkripsi] Error in getMahasiswaWithTopik:', error);
            throw error;
        }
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
