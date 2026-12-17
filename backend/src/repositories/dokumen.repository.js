const { getPool, getSql } = require('../config/database');
const { deleteStoredFileIfExists } = require('../utils/fileStorage');
const { PENDAFTARAN_TABLE_MAP, resolvePendaftaranTables } = require('../utils/berkasTables');
const { STATUS_SIDANG, PROGRESS_STATUS_BY_JENIS, isFinalStatus } = require('../utils/statusSidang');

const REKOGNISI_STATUS_SPEC = {
    table: 'dbo.Rekognisi',
    idCol: 'id_rekognisi',
    statusType: 'VarChar',
    statusLen: 10,
    selectCols: 'id_rekognisi, nim, nama_file, [status]',
    outCols: 'INSERTED.id_rekognisi, INSERTED.nim, INSERTED.nama_file, INSERTED.[status]'
};

const DOKUMEN_SELECT_COLS = 'id_dokumen, id_berkas, jenis_dokumen, nama_file, [status]';
const DOKUMEN_OUT_COLS = 'INSERTED.id_dokumen, INSERTED.id_berkas, INSERTED.jenis_dokumen, INSERTED.nama_file, INSERTED.[status]';

class DokumenRepository {
    /**
     * Memeriksa status mahasiswa di Status_Sidang untuk jenis sidang tertentu.
     * Return status mahasiswa atau null jika tidak ada.
     */
    async getStatusMahasiswa({ nim, jenisSidang }) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nim', sql.VarChar(15), nim);
        req.input('jenis_sidang', sql.NVarChar(20), jenisSidang);

        const res = await req.query(`
            SELECT [status], tanggal_diperbarui
            FROM dbo.Status_Sidang
            WHERE nim = @nim AND jenis_sidang = @jenis_sidang
        `);

        if (res.recordset.length === 0) {
            return null;
        }

        return {
            status: res.recordset[0].status,
            tanggal_diperbarui: res.recordset[0].tanggal_diperbarui
        };
    }

    /**
     * Memeriksa apakah dosen (NIP) adalah pembimbing disetujui atau penguji mahasiswa (NIM).
     */
    async isDosenTerkaitMahasiswa({ nip, nim }) {
        if (!nip || !nim) return false;
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nip', sql.VarChar(25), nip);
        req.input('nim', sql.VarChar(15), nim);

        const res = await req.query(`
            SELECT TOP 1 1 AS allowed
            FROM (
                SELECT 1 AS flag
                FROM Pembimbing
                WHERE nim = @nim
                  AND nip = @nip
                  AND LOWER([status]) = 'disetujui'
                UNION ALL
                SELECT 1 AS flag
                FROM Menguji mg
                JOIN Jadwal j ON mg.id_jadwal = j.id_jadwal
                WHERE j.nim = @nim
                  AND mg.nip = @nip
                  AND j.diarsipkan = 0
            ) t
        `);

        return res.recordset.length > 0;
    }

    /**
     * Menghitung total referensi lokasi_file di seluruh tabel dokumen untuk mencegah penghapusan file milik dokumen lain.
     */
    async countFileReferences(transaction, lokasiFile) {
        const sql = getSql();
        const req = new sql.Request(transaction);
        req.input('lokasi_file', sql.NVarChar(500), lokasiFile);

        const res = await req.query(`
            SELECT
                (SELECT COUNT(*) FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = @lokasi_file) +
                (SELECT COUNT(*) FROM dbo.Dokumen_Pendaftaran_Semhas WHERE lokasi_file = @lokasi_file) +
                (SELECT COUNT(*) FROM dbo.Dokumen_Pendaftaran_SidangTA WHERE lokasi_file = @lokasi_file) +
                (SELECT COUNT(*) FROM dbo.Rekognisi WHERE lokasi_file = @lokasi_file) AS ref_count
        `);

        return Number(res.recordset[0]?.ref_count || 0);
    }

    /**
     * Membuat/mengambil id_berkas dan menyimpan metadata dokumen ke tabel per jenis sidang dalam 1 transaksi atomik.
     * Jika dokumen dengan jenis_dokumen yang sama sudah ada dan berstatus 'reject', maka dokumen lama akan dihapus
     * dan diganti dengan dokumen baru (re-upload). Jika sudah ada dan statusnya bukan 'reject', akan mengembalikan error.
     */
    async createDokumenPendaftaran({
        nim,
        jenisSidang,
        jenisDokumen,
        namaFile,
        lokasiFile,
        ekstensiFile,
        ukuranFile
    }) {
        const tables = resolvePendaftaranTables(jenisSidang);
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        let oldFileToDelete = null;
        try {
            await transaction.begin();
            txStarted = true;

            // Pastikan NIM mahasiswa terdaftar
            const mhsReq = new sql.Request(transaction);
            mhsReq.input('nim', sql.VarChar(15), nim);
            const mhsRes = await mhsReq.query(`SELECT nim FROM dbo.Mahasiswa WHERE nim = @nim`);
            if (mhsRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAHASISWA_NOT_FOUND' };
            }

            // Kunci per (tabel_berkas, nim) dalam transaksi agar upload bersamaan tidak membuat header ganda
            const lockReq = new sql.Request(transaction);
            lockReq.input('lock_res', sql.NVarChar(255), `${tables.berkasTable}:${nim}`);
            const lockRes = await lockReq.query(`
                DECLARE @rc INT;
                EXEC @rc = sp_getapplock
                    @Resource = @lock_res,
                    @LockMode = 'Exclusive',
                    @LockOwner = 'Transaction',
                    @LockTimeout = 10000;
                SELECT @rc AS lock_rc;
            `);
            if (Number(lockRes.recordset[0]?.lock_rc ?? -1) < 0) {
                throw new Error('Gagal memperoleh kunci transaksi untuk berkas pendaftaran');
            }

            // Cari atau buat header pada Berkas_Pendaftaran_Sempro / Berkas_Pendaftaran_SidangTA
            const berkasReq = new sql.Request(transaction);
            berkasReq.input('nim', sql.VarChar(15), nim);
            const berkasRes = await berkasReq.query(`
                SELECT TOP 1 id_berkas
                FROM ${tables.berkasTable} WITH (UPDLOCK, HOLDLOCK)
                WHERE nim = @nim
                ORDER BY id_berkas ASC
            `);

            let idBerkas = berkasRes.recordset[0]?.id_berkas;
            if (!idBerkas) {
                const insertBerkasReq = new sql.Request(transaction);
                insertBerkasReq.input('nim', sql.VarChar(15), nim);
                const insBerkasRes = await insertBerkasReq.query(`
                    INSERT INTO ${tables.berkasTable} (nim)
                    OUTPUT INSERTED.id_berkas
                    VALUES (@nim)
                `);
                idBerkas = insBerkasRes.recordset[0].id_berkas;
            }

            // Kunci per (tabel_dokumen, id_berkas, jenis_dokumen) untuk mencegah race condition saat re-upload
            const docLockReq = new sql.Request(transaction);
            docLockReq.input('doc_lock_res', sql.NVarChar(255), `${tables.dokumenTable}:${idBerkas}:${jenisDokumen}`);
            const docLockRes = await docLockReq.query(`
                DECLARE @rc INT;
                EXEC @rc = sp_getapplock
                    @Resource = @doc_lock_res,
                    @LockMode = 'Exclusive',
                    @LockOwner = 'Transaction',
                    @LockTimeout = 10000;
                SELECT @rc AS lock_rc;
            `);
            if (Number(docLockRes.recordset[0]?.lock_rc ?? -1) < 0) {
                throw new Error('Gagal memperoleh kunci transaksi untuk jenis dokumen');
            }

            // Cek apakah sudah ada dokumen dengan jenis_dokumen yang sama
            const checkDocReq = new sql.Request(transaction);
            checkDocReq.input('id_berkas', sql.Int, idBerkas);
            checkDocReq.input('jenis_dokumen', sql.NVarChar(50), jenisDokumen);
            const checkDocRes = await checkDocReq.query(`
                SELECT
                    id_dokumen,
                    jenis_dokumen,
                    nama_file,
                    lokasi_file,
                    [status],
                    tanggal_upload
                FROM ${tables.dokumenTable} WITH (UPDLOCK, HOLDLOCK)
                WHERE id_berkas = @id_berkas AND jenis_dokumen = @jenis_dokumen
            `);

            let oldDocument = null;
            let isReupload = false;

            if (checkDocRes.recordset.length > 0) {
                oldDocument = checkDocRes.recordset[0];
                const oldStatus = String(oldDocument.status || '').trim().toLowerCase();

                // Jika dokumen lama bukan 'reject', tidak boleh upload ulang
                if (oldStatus !== 'reject') {
                    await transaction.rollback();
                    txStarted = false;
                    return {
                        outcome: 'DUPLICATE_DOCUMENT_TYPE',
                        currentStatus: oldDocument.status,
                        existingDocument: oldDocument
                    };
                }

                // Jika dokumen lama berstatus 'reject', hapus dokumen lama (re-upload)
                isReupload = true;
                const delOldReq = new sql.Request(transaction);
                delOldReq.input('id_dokumen', sql.Int, oldDocument.id_dokumen);
                await delOldReq.query(`DELETE FROM ${tables.dokumenTable} WHERE id_dokumen = @id_dokumen`);

                // Simpan info file lama untuk dihapus setelah commit
                const refCount = await this.countFileReferences(transaction, oldDocument.lokasi_file);
                if (refCount <= 0) {
                    oldFileToDelete = oldDocument.lokasi_file;
                }
            }

            // Insert dokumen baru
            const insDokReq = new sql.Request(transaction);
            insDokReq.input('id_berkas', sql.Int, idBerkas);
            insDokReq.input('jenis_dokumen', sql.NVarChar(50), jenisDokumen);
            insDokReq.input('nama_file', sql.NVarChar(255), namaFile);
            insDokReq.input('lokasi_file', sql.NVarChar(500), lokasiFile);
            insDokReq.input('ekstensi_file', sql.VarChar(10), ekstensiFile);
            insDokReq.input('ukuran_file', sql.BigInt, ukuranFile);

            const dokRes = await insDokReq.query(`
                INSERT INTO ${tables.dokumenTable} (
                    id_berkas,
                    jenis_dokumen,
                    nama_file,
                    lokasi_file,
                    ekstensi_file,
                    ukuran_file
                )
                OUTPUT
                    INSERTED.id_dokumen,
                    INSERTED.id_berkas,
                    INSERTED.jenis_dokumen,
                    INSERTED.nama_file,
                    INSERTED.lokasi_file,
                    INSERTED.ekstensi_file,
                    INSERTED.ukuran_file,
                    INSERTED.tanggal_upload,
                    INSERTED.[status]
                VALUES (
                    @id_berkas,
                    @jenis_dokumen,
                    @nama_file,
                    @lokasi_file,
                    @ekstensi_file,
                    @ukuran_file
                )
            `);

            const newDocument = dokRes.recordset[0];

            // Sinkronkan status berkas induk
            const berkas = await this._syncBerkasParentStatus(transaction, tables.jenisSidang, idBerkas);

            await transaction.commit();
            txStarted = false;

            // Setelah commit berhasil, hapus file fisik lama (jika ada)
            if (oldFileToDelete) {
                await deleteStoredFileIfExists(oldFileToDelete).catch((err) => {
                    console.error(`Gagal menghapus file fisik lama ${oldFileToDelete}:`, err.message);
                });
            }

            return {
                outcome: isReupload ? 'REUPLOADED' : 'SUCCESS',
                record: {
                    ...newDocument,
                    nim,
                    jenis_sidang: tables.jenisSidang,
                    status_berkas: berkas.status
                },
                oldDocument: isReupload ? oldDocument : null,
                physicalDeleted: isReupload ? Boolean(oldFileToDelete) : false
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Menyimpan metadata dokumen Rekognisi ke tabel Rekognisi dalam 1 transaksi.
     */
    async createRekognisi({ nim, namaFile, lokasiFile, ekstensiFile, ukuranFile }) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const mhsReq = new sql.Request(transaction);
            mhsReq.input('nim', sql.VarChar(15), nim);
            const mhsRes = await mhsReq.query(`SELECT nim FROM Mahasiswa WHERE nim = @nim`);
            if (mhsRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAHASISWA_NOT_FOUND' };
            }

            const insReq = new sql.Request(transaction);
            insReq.input('nim', sql.VarChar(15), nim);
            insReq.input('nama_file', sql.NVarChar(255), namaFile);
            insReq.input('lokasi_file', sql.NVarChar(500), lokasiFile);
            insReq.input('ekstensi_file', sql.VarChar(10), ekstensiFile);
            insReq.input('ukuran_file', sql.BigInt, ukuranFile);

            const res = await insReq.query(`
                INSERT INTO Rekognisi (
                    nim,
                    nama_file,
                    lokasi_file,
                    ekstensi_file,
                    ukuran_file
                )
                OUTPUT
                    INSERTED.id_rekognisi,
                    INSERTED.nim,
                    INSERTED.nama_file,
                    INSERTED.lokasi_file,
                    INSERTED.ekstensi_file,
                    INSERTED.ukuran_file,
                    INSERTED.tanggal_upload,
                    INSERTED.[status]
                VALUES (
                    @nim,
                    @nama_file,
                    @lokasi_file,
                    @ekstensi_file,
                    @ukuran_file
                )
            `);

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                record: res.recordset[0]
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Mengambil daftar dokumen pendaftaran sesuai hak akses pengguna.
     * Jika jenisSidang dipilih, langsung mengarah ke tabel terkait; jika kosong, digabung via UNION ALL.
     */
    async listDokumenPendaftaran({ role, actorNim, actorNip, nim, jenisSidang, jenisDokumen }) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();

        const where = [];
        if (role === 'User') {
            req.input('actor_nim', sql.VarChar(15), actorNim || '');
            where.push('bp.nim = @actor_nim');
        } else {
            if (role === 'Admin') {
                req.input('actor_nip', sql.VarChar(25), actorNip || '');
                where.push(`(
                    EXISTS (
                        SELECT 1 FROM dbo.Pembimbing p
                        WHERE p.nim = bp.nim AND p.nip = @actor_nip AND LOWER(p.[status]) = 'disetujui'
                    )
                    OR EXISTS (
                        SELECT 1 FROM dbo.Menguji mg
                        JOIN dbo.Jadwal j ON mg.id_jadwal = j.id_jadwal
                        WHERE j.nim = bp.nim AND mg.nip = @actor_nip AND j.diarsipkan = 0
                    )
                )`);
            }
            if (nim) {
                req.input('filter_nim', sql.VarChar(15), nim);
                where.push('bp.nim = @filter_nim');
            }
        }

        if (jenisDokumen) {
            req.input('jenis_dokumen', sql.NVarChar(50), jenisDokumen);
            where.push('dp.jenis_dokumen = @jenis_dokumen');
        }

        const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
        const buildBranchQuery = (tables) => `
            SELECT
                dp.id_dokumen,
                dp.id_berkas,
                bp.nim,
                m.nama AS nama_mahasiswa,
                CAST(N'${tables.jenisSidang}' AS NVARCHAR(20)) AS jenis_sidang,
                dp.[status] AS status,
                bp.[status] AS status_berkas,
                dp.jenis_dokumen,
                dp.nama_file,
                dp.lokasi_file,
                dp.ekstensi_file,
                dp.ukuran_file,
                dp.tanggal_upload,
                dp.tanggal_status_update
            FROM ${tables.dokumenTable} dp
            JOIN ${tables.berkasTable} bp ON dp.id_berkas = bp.id_berkas
            JOIN dbo.Mahasiswa m ON bp.nim = m.nim
            ${whereClause}
        `;

        if (jenisSidang) {
            const targetTables = resolvePendaftaranTables(jenisSidang);
            const res = await req.query(`
                ${buildBranchQuery(targetTables)}
                ORDER BY dp.tanggal_upload DESC, dp.id_dokumen DESC
            `);
            return res.recordset;
        }

        const unionBranches = Object.values(PENDAFTARAN_TABLE_MAP)
            .map(buildBranchQuery)
            .join('\nUNION ALL\n');

        const res = await req.query(`
            SELECT *
            FROM (
                ${unionBranches}
            ) AS combined_docs
            ORDER BY combined_docs.tanggal_upload DESC, combined_docs.id_dokumen DESC, combined_docs.jenis_sidang ASC
        `);

        return res.recordset;
    }

    /**
     * Mengambil daftar dokumen Rekognisi sesuai hak akses pengguna.
     */
    async listRekognisi({ role, actorNim, actorNip, nim }) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();

        const where = [];
        if (role === 'User') {
            req.input('actor_nim', sql.VarChar(15), actorNim || '');
            where.push('r.nim = @actor_nim');
        } else {
            if (role === 'Admin') {
                req.input('actor_nip', sql.VarChar(25), actorNip || '');
                where.push(`(
                    EXISTS (
                        SELECT 1 FROM Pembimbing p
                        WHERE p.nim = r.nim AND p.nip = @actor_nip AND LOWER(p.[status]) = 'disetujui'
                    )
                    OR EXISTS (
                        SELECT 1 FROM Menguji mg
                        JOIN Jadwal j ON mg.id_jadwal = j.id_jadwal
                        WHERE j.nim = r.nim AND mg.nip = @actor_nip AND j.diarsipkan = 0
                    )
                )`);
            }
            if (nim) {
                req.input('filter_nim', sql.VarChar(15), nim);
                where.push('r.nim = @filter_nim');
            }
        }

        const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
        const res = await req.query(`
            SELECT
                r.id_rekognisi,
                r.nim,
                m.nama AS nama_mahasiswa,
                r.nama_file,
                r.lokasi_file,
                r.ekstensi_file,
                r.ukuran_file,
                r.tanggal_upload,
                r.[status],
                r.tanggal_status_update
            FROM Rekognisi r
            JOIN Mahasiswa m ON r.nim = m.nim
            ${whereClause}
            ORDER BY r.tanggal_upload DESC, r.id_rekognisi DESC
        `);

        return res.recordset;
    }

    async findDokumenPendaftaranById(idDokumen, jenisSidang) {
        const tables = resolvePendaftaranTables(jenisSidang);
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('id_dokumen', sql.Int, idDokumen);

        const res = await req.query(`
            SELECT
                dp.id_dokumen,
                dp.id_berkas,
                bp.nim,
                CAST(N'${tables.jenisSidang}' AS NVARCHAR(20)) AS jenis_sidang,
                dp.[status] AS status,
                bp.[status] AS status_berkas,
                dp.jenis_dokumen,
                dp.nama_file,
                dp.lokasi_file,
                dp.ekstensi_file,
                dp.ukuran_file,
                dp.tanggal_upload
            FROM ${tables.dokumenTable} dp
            JOIN ${tables.berkasTable} bp ON dp.id_berkas = bp.id_berkas
            WHERE dp.id_dokumen = @id_dokumen
        `);

        return res.recordset[0] || null;
    }

    async findRekognisiById(idRekognisi) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('id_rekognisi', sql.Int, idRekognisi);

        const res = await req.query(`
            SELECT
                r.id_rekognisi,
                r.nim,
                r.nama_file,
                r.lokasi_file,
                r.ekstensi_file,
                r.ukuran_file,
                r.tanggal_upload,
                r.[status]
            FROM Rekognisi r
            WHERE r.id_rekognisi = @id_rekognisi
        `);

        return res.recordset[0] || null;
    }

    /**
     * Menghapus metadata dokumen pendaftaran (per jenis sidang) dan file fisik secara konsisten dalam 1 transaksi.
     */
    async deleteDokumenPendaftaranAtomic({ idDokumen, jenisSidang, actorRole, actorNim }) {
        const tables = resolvePendaftaranTables(jenisSidang);
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const selReq = new sql.Request(transaction);
            selReq.input('id_dokumen', sql.Int, idDokumen);
            const selRes = await selReq.query(`
                SELECT
                    dp.id_dokumen,
                    dp.id_berkas,
                    bp.nim,
                    CAST(N'${tables.jenisSidang}' AS NVARCHAR(20)) AS jenis_sidang,
                    dp.jenis_dokumen,
                    dp.nama_file,
                    dp.lokasi_file
                FROM ${tables.dokumenTable} dp WITH (UPDLOCK, HOLDLOCK)
                JOIN ${tables.berkasTable} bp ON dp.id_berkas = bp.id_berkas
                WHERE dp.id_dokumen = @id_dokumen
            `);

            if (selRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const record = selRes.recordset[0];
            if (actorRole !== 'SuperAdmin' && record.nim !== actorNim) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'FORBIDDEN' };
            }

            const refCount = await this.countFileReferences(transaction, record.lokasi_file);

            const delReq = new sql.Request(transaction);
            delReq.input('id_dokumen', sql.Int, idDokumen);
            await delReq.query(`DELETE FROM ${tables.dokumenTable} WHERE id_dokumen = @id_dokumen`);

            await this._syncBerkasParentStatus(transaction, tables.jenisSidang, record.id_berkas);

            await transaction.commit();
            txStarted = false;

            // Hapus file fisik SETELAH commit berhasil, agar file tidak hilang bila transaksi di-rollback.
            let physicalDeleted = false;
            if (refCount <= 1) {
                physicalDeleted = await deleteStoredFileIfExists(record.lokasi_file).catch(() => false);
            }

            return {
                outcome: 'SUCCESS',
                record,
                physicalDeleted
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Menghapus metadata Rekognisi dan file fisik secara konsisten dalam 1 transaksi.
     */
    async deleteRekognisiAtomic({ idRekognisi, actorRole, actorNim }) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const selReq = new sql.Request(transaction);
            selReq.input('id_rekognisi', sql.Int, idRekognisi);
            const selRes = await selReq.query(`
                SELECT
                    id_rekognisi,
                    nim,
                    nama_file,
                    lokasi_file
                FROM Rekognisi WITH (UPDLOCK, HOLDLOCK)
                WHERE id_rekognisi = @id_rekognisi
            `);

            if (selRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const record = selRes.recordset[0];
            if (actorRole !== 'SuperAdmin' && record.nim !== actorNim) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'FORBIDDEN' };
            }

            const refCount = await this.countFileReferences(transaction, record.lokasi_file);

            const delReq = new sql.Request(transaction);
            delReq.input('id_rekognisi', sql.Int, idRekognisi);
            await delReq.query(`DELETE FROM Rekognisi WHERE id_rekognisi = @id_rekognisi`);

            await transaction.commit();
            txStarted = false;

            // Hapus file fisik SETELAH commit berhasil
            let physicalDeleted = false;
            if (refCount <= 1) {
                physicalDeleted = await deleteStoredFileIfExists(record.lokasi_file).catch(() => false);
            }

            return {
                outcome: 'SUCCESS',
                record,
                physicalDeleted
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Menghitung & menyinkronkan kolom status berkas induk (Berkas_Pendaftaran_Sempro / Berkas_Pendaftaran_SidangTA):
     * - 'approve' hanya jika minimal 1 dokumen Pendaftaran (semua 'approve') DAN minimal 1 dokumen Turnitin (semua 'approve').
     * - 'reject' jika salah satu belum di-approve / di-reject / belum lengkap.
     */
    async _syncBerkasParentStatus(transaction, jenisSidang, idBerkas) {
        const tables = resolvePendaftaranTables(jenisSidang);
        const sql = getSql();
        const docsReq = new sql.Request(transaction);
        docsReq.input('id_berkas', sql.Int, idBerkas);
        const docsRes = await docsReq.query(`
            SELECT id_dokumen, jenis_dokumen, [status]
            FROM ${tables.dokumenTable} WITH (UPDLOCK, HOLDLOCK)
            WHERE id_berkas = @id_berkas
        `);

        const rows = docsRes.recordset || [];
        const isTurnitin = (row) => String(row.jenis_dokumen || '').toLowerCase().includes('turnitin');
        const isApproved = (row) => String(row.status || '').trim().toLowerCase() === 'approve';

        const pendaftaranDocs = rows.filter((row) => !isTurnitin(row));
        const turnitinDocs = rows.filter(isTurnitin);

        const bothApproved =
            pendaftaranDocs.length > 0 &&
            turnitinDocs.length > 0 &&
            pendaftaranDocs.every(isApproved) &&
            turnitinDocs.every(isApproved);

        const nextBerkasStatus = bothApproved ? 'approve' : 'reject';

        const updReq = new sql.Request(transaction);
        updReq.input('id_berkas', sql.Int, idBerkas);
        updReq.input('status', sql.VarChar(10), nextBerkasStatus);
        const updRes = await updReq.query(`
            UPDATE ${tables.berkasTable}
            SET [status] = @status
            OUTPUT INSERTED.id_berkas, INSERTED.nim, INSERTED.[status]
            WHERE id_berkas = @id_berkas
        `);

        const berkasRow = {
            ...(updRes.recordset[0] || { id_berkas: idBerkas, status: nextBerkasStatus }),
            jenis_sidang: tables.jenisSidang
        };

        if (berkasRow.nim) {
            await this._syncStatusSidangFromBerkas(
                transaction,
                berkasRow.nim,
                tables.jenisSidang,
                berkasRow.status
            );
        }

        return berkasRow;
    }

    /**
     * Menyinkronkan status di tabel Status_Sidang mengikuti status berkas pendaftaran per jenis sidang:
     * - berkas 'approve' (Berkas Pendaftaran + Turnitin approve) -> 'Sedang Mengikuti Sempro' / 'Sedang Mengikuti Sidang Akhir'
     * - selain itu (belum upload / belum lengkap / reject / Diproses) -> 'Belum Mengikuti Sidang'
     * Catatan: Tidak menimpa status final ('Lulus ...' / 'Tidak Lulus ...') yang sudah diputuskan SuperAdmin.
     */
    async _syncStatusSidangFromBerkas(transaction, nim, jenisSidang, berkasStatus) {
        const sql = getSql();
        const isApproved = String(berkasStatus || '').trim().toLowerCase() === 'approve';
        const targetProgressStatus = isApproved
            ? PROGRESS_STATUS_BY_JENIS[jenisSidang]
            : STATUS_SIDANG.BELUM;

        const curReq = new sql.Request(transaction);
        curReq.input('nim', sql.VarChar(15), nim);
        curReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
        const curRes = await curReq.query(`
            SELECT [status]
            FROM Status_Sidang WITH (UPDLOCK, HOLDLOCK)
            WHERE nim = @nim AND jenis_sidang = @jenis_sidang
        `);

        if (curRes.recordset.length === 0) {
            const insReq = new sql.Request(transaction);
            insReq.input('nim', sql.VarChar(15), nim);
            insReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            insReq.input('status', sql.NVarChar(50), targetProgressStatus);
            await insReq.query(`
                INSERT INTO Status_Sidang (nim, jenis_sidang, [status], tanggal_diperbarui)
                VALUES (@nim, @jenis_sidang, @status, SYSDATETIME())
            `);
            return targetProgressStatus;
        }

        const currentStatus = String(curRes.recordset[0].status || '');
        if (isFinalStatus(currentStatus)) {
            return currentStatus;
        }
        if (currentStatus === targetProgressStatus) {
            return currentStatus;
        }

        const updReq = new sql.Request(transaction);
        updReq.input('nim', sql.VarChar(15), nim);
        updReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
        updReq.input('status', sql.NVarChar(50), targetProgressStatus);
        await updReq.query(`
            UPDATE Status_Sidang
            SET [status] = @status, tanggal_diperbarui = SYSDATETIME()
            WHERE nim = @nim AND jenis_sidang = @jenis_sidang
        `);

        return targetProgressStatus;
    }

    /**
     * Helper terpadu untuk memperbarui kolom status ('approve' / 'reject') pada dokumen pendaftaran atau Rekognisi.
     * Khusus dokumen pendaftaran, otomatis menyinkronkan status berkas induk pada tabel jenis sidang terkait.
     */
    async _updateApprovalStatus({ targetKey, idValue, jenisSidang = null, status }) {
        const pendaftaranTables = targetKey === 'dokumen' ? resolvePendaftaranTables(jenisSidang) : null;
        const cfg = targetKey === 'dokumen'
            ? {
                table: pendaftaranTables.dokumenTable,
                idCol: 'id_dokumen',
                statusType: 'NVarChar',
                statusLen: 30,
                // tanggal_status_update wajib ikut diambil: tanpa kolom ini pengecekan
                // "sudah direview" di bawah tidak pernah berjalan untuk dokumen pendaftaran.
                selectCols: DOKUMEN_SELECT_COLS + ', tanggal_upload, tanggal_status_update',
                outCols: DOKUMEN_OUT_COLS + ', INSERTED.tanggal_status_update'
            }
            : {
                ...REKOGNISI_STATUS_SPEC,
                selectCols: REKOGNISI_STATUS_SPEC.selectCols + ', tanggal_upload, tanggal_status_update',
                outCols: REKOGNISI_STATUS_SPEC.outCols + ', INSERTED.tanggal_status_update'
            };

        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const selReq = new sql.Request(transaction);
            selReq.input('id', sql.Int, idValue);
            const selRes = await selReq.query(`
                SELECT ${cfg.selectCols}
                FROM ${cfg.table} WITH (UPDLOCK, HOLDLOCK)
                WHERE ${cfg.idCol} = @id
            `);

            if (selRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const prevRecord = selRes.recordset[0];
            
            // Check if document has been updated since last status change
            // Allow status update only if:
            // 1. No previous status update (tanggal_status_update is NULL), OR
            // 2. Document has been reuploaded (tanggal_upload > tanggal_status_update)
            const tanggalUpload = prevRecord.tanggal_upload;
            const tanggalStatusUpdate = prevRecord.tanggal_status_update;
            
            if (tanggalStatusUpdate && tanggalUpload) {
                const uploadTime = new Date(tanggalUpload).getTime();
                const statusTime = new Date(tanggalStatusUpdate).getTime();
                
                // If document hasn't been reuploaded since last review, prevent status change
                if (uploadTime <= statusTime) {
                    await transaction.rollback();
                    txStarted = false;
                    return { 
                        outcome: 'ALREADY_REVIEWED',
                        previousStatus: prevRecord.status || null,
                        message: 'Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.'
                    };
                }
            }

            const updReq = new sql.Request(transaction);
            updReq.input('id', sql.Int, idValue);
            updReq.input('status', sql[cfg.statusType](cfg.statusLen), status);
            const updRes = await updReq.query(`
                UPDATE ${cfg.table}
                SET [status] = @status,
                    tanggal_status_update = GETDATE()
                OUTPUT ${cfg.outCols}
                WHERE ${cfg.idCol} = @id
            `);

            const updatedRecord = updRes.recordset[0];
            let berkas = null;
            if (targetKey === 'dokumen') {
                berkas = await this._syncBerkasParentStatus(
                    transaction,
                    pendaftaranTables.jenisSidang,
                    updatedRecord.id_berkas
                );
                updatedRecord.jenis_sidang = pendaftaranTables.jenisSidang;
            }

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                previousStatus: prevRecord.status || null,
                record: updatedRecord,
                berkas
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    async updateDokumenPendaftaranStatus({ idDokumen, jenisSidang, status }) {
        return await this._updateApprovalStatus({
            targetKey: 'dokumen',
            idValue: idDokumen,
            jenisSidang,
            status
        });
    }

    async updateRekognisiStatus({ idRekognisi, status }) {
        const result = await this._updateApprovalStatus({
            targetKey: 'rekognisi',
            idValue: idRekognisi,
            status
        });
        
        // Jika rekognisi di-approve, auto-update Status_Sidang ke "Lulus Sidang Akhir"
        if (result.outcome === 'SUCCESS' && status === 'approve') {
            const pool = await getPool();
            const sql = getSql();
            
            const nim = result.record.nim;
            
            // Update Status_Sidang ke "Lulus Sidang Akhir"
            const updateStatusReq = pool.request();
            updateStatusReq.input('nim', sql.VarChar(15), nim);
            updateStatusReq.input('jenis_sidang', sql.NVarChar(20), 'Sidang TA');
            updateStatusReq.input('status', sql.NVarChar(50), 'Lulus Sidang Akhir');
            
            await updateStatusReq.query(`
                -- Insert or update Status_Sidang
                IF EXISTS (SELECT 1 FROM Status_Sidang WHERE nim = @nim AND jenis_sidang = @jenis_sidang)
                BEGIN
                    UPDATE Status_Sidang
                    SET [status] = @status, tanggal_diperbarui = SYSDATETIME()
                    WHERE nim = @nim AND jenis_sidang = @jenis_sidang
                END
                ELSE
                BEGIN
                    INSERT INTO Status_Sidang (nim, jenis_sidang, [status], tanggal_diperbarui)
                    VALUES (@nim, @jenis_sidang, @status, SYSDATETIME())
                END
            `);
        }
        
        return result;
    }
}

module.exports = new DokumenRepository();
