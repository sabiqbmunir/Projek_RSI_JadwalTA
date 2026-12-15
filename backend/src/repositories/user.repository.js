const { getPool, getSql } = require('../config/database');

// Nilai Dosen.role untuk akun dosen yang hanya dipakai sebagai akun Admin Divisi TA. Dosen dengan role ini
// tidak ditampilkan di daftar Dosen Pembimbing, tetapi akun & data lainnya tetap utuh (bisa login seperti biasa).
// Untuk menampilkannya lagi: UPDATE dbo.Dosen SET role = N'Dosen' WHERE nip = '<nip>'.
const ROLE_DOSEN_DISEMBUNYIKAN = 'Admin Saja';

class UserRepository {
    /**
     * Mengambil daftar dosen beserta bidang kepakaran (terurut ASC) & jumlah bimbingan aktif.
     */
    async getDosenList({ page = 1, per_page = 15, search = '' }) {
        const pool = await getPool();
        const sql = getSql();
        const offset = (page - 1) * per_page;

        const countReq = pool.request();
        countReq.input('role_sembunyi', sql.NVarChar(30), ROLE_DOSEN_DISEMBUNYIKAN);
        let whereClause = 'WHERE d.role <> @role_sembunyi';
        if (search) {
            countReq.input('q', sql.NVarChar(100), `%${search}%`);
            whereClause += ' AND (d.nama LIKE @q OR d.nip LIKE @q)';
        }

        const countRes = await countReq.query(`SELECT COUNT(*) AS total FROM Dosen d ${whereClause}`);
        const total = countRes.recordset[0].total;

        const dataReq = pool.request();
        dataReq.input('role_sembunyi', sql.NVarChar(30), ROLE_DOSEN_DISEMBUNYIKAN);
        if (search) dataReq.input('q', sql.NVarChar(100), `%${search}%`);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const dataRes = await dataReq.query(`
            SELECT
                d.nip,
                d.nama,
                d.email,
                ISNULL(vb.jumlah_bimbingan, 0) AS jumlah_bimbingan_aktif,
                ISNULL(vb.jumlah_bimbingan, 0) AS jumlah_bimbingan,
                d.role,
                STRING_AGG(k.kepakaran, ', ') WITHIN GROUP (ORDER BY k.kepakaran ASC) AS kepakaran
            FROM Dosen d
            LEFT JOIN Dosen_Kepakaran k ON d.nip = k.nip
            LEFT JOIN vw_Dosen_JumlahBimbingan vb ON d.nip = vb.nip
            ${whereClause}
            GROUP BY d.nip, d.nama, d.email, vb.jumlah_bimbingan, d.role
            ORDER BY d.nama ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        return { data: dataRes.recordset, total };
    }

    /**
     * Mengambil daftar mahasiswa dengan pagination dan pencarian.
     */
    async getMahasiswaList({ page = 1, per_page = 15, search = '' }) {
        const pool = await getPool();
        const sql = getSql();
        const offset = (page - 1) * per_page;

        const countReq = pool.request();
        let whereClause = '';
        if (search) {
            countReq.input('q', sql.NVarChar(100), `%${search}%`);
            whereClause = 'WHERE nama LIKE @q OR nim LIKE @q';
        }

        const countRes = await countReq.query(`SELECT COUNT(*) AS total FROM Mahasiswa ${whereClause}`);
        const total = countRes.recordset[0].total;

        const dataReq = pool.request();
        if (search) dataReq.input('q', sql.NVarChar(100), `%${search}%`);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const dataRes = await dataReq.query(`
            SELECT
                nim,
                nama,
                email,
                prodi,
                tahun_masuk,
                judul,
                role
            FROM Mahasiswa
            ${whereClause}
            ORDER BY nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        return { data: dataRes.recordset, total };
    }

    /**
     * Menambahkan satu atau lebih bidang kepakaran ke tabel Dosen_Kepakaran secara atomik.
     * Menghindari duplikasi PK (nip, kepakaran) dengan mengabaikan kepakaran yang sudah dimiliki.
     */
    async addDosenKepakaran(nip, kepakaranList) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const dosenReq = new sql.Request(transaction);
            dosenReq.input('nip', sql.VarChar(25), nip);
            const dosenRes = await dosenReq.query(`
                SELECT nip, nama, email
                FROM Dosen WITH (UPDLOCK, HOLDLOCK)
                WHERE nip = @nip
            `);

            if (dosenRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const dosen = dosenRes.recordset[0];

            const existingReq = new sql.Request(transaction);
            existingReq.input('nip', sql.VarChar(25), nip);
            const existingRes = await existingReq.query(`
                SELECT kepakaran
                FROM Dosen_Kepakaran WITH (UPDLOCK, HOLDLOCK)
                WHERE nip = @nip
            `);
            const existingSet = new Set(existingRes.recordset.map((r) => r.kepakaran));

            const added = [];
            for (const item of kepakaranList) {
                if (existingSet.has(item)) continue;
                const insReq = new sql.Request(transaction);
                insReq.input('nip', sql.VarChar(25), nip);
                insReq.input('kepakaran', sql.NVarChar(50), item);
                await insReq.query(`
                    INSERT INTO Dosen_Kepakaran (nip, kepakaran)
                    VALUES (@nip, @kepakaran)
                `);
                existingSet.add(item);
                added.push(item);
            }

            const updatedReq = new sql.Request(transaction);
            updatedReq.input('nip', sql.VarChar(25), nip);
            const updatedRes = await updatedReq.query(`
                SELECT kepakaran
                FROM Dosen_Kepakaran
                WHERE nip = @nip
                ORDER BY kepakaran ASC
            `);

            await transaction.commit();
            txStarted = false;

            const currentList = updatedRes.recordset.map((r) => r.kepakaran);
            return {
                outcome: 'SUCCESS',
                dosen,
                added,
                kepakaran_list: currentList,
                kepakaran: currentList.join(', ') || null
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }
}

module.exports = new UserRepository();
