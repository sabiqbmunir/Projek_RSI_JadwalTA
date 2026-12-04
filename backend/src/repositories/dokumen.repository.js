const { getPool, getSql } = require('../config/database');
const { deleteStoredFileIfExists } = require('../utils/fileStorage');

const STATUS_TABLES = {
    dokumen: {
        table: 'Dokumen_Pendaftaran',
        idCol: 'id_dokumen',
        statusType: 'NVarChar',
        statusLen: 30,
        selectCols: 'id_dokumen, id_berkas, jenis_dokumen, nama_file, [status]',
        outCols: 'INSERTED.id_dokumen, INSERTED.id_berkas, INSERTED.jenis_dokumen, INSERTED.nama_file, INSERTED.[status]'
    },
    rekognisi: {
        table: 'Rekognisi',
        idCol: 'id_rekognisi',
        statusType: 'VarChar',
        statusLen: 10,
        selectCols: 'id_rekognisi, nim, nama_file, [status]',
        outCols: 'INSERTED.id_rekognisi, INSERTED.nim, INSERTED.nama_file, INSERTED.[status]'
    }
};

class DokumenRepository {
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
                (SELECT COUNT(*) FROM Dokumen_Pendaftaran WHERE lokasi_file = @lokasi_file) +
                (SELECT COUNT(*) FROM Rekognisi WHERE lokasi_file = @lokasi_file) AS ref_count
        `);

        return Number(res.recordset[0]?.ref_count || 0);
    }

    /**
     * Membuat/mengambil id_berkas dan menyimpan metadata Dokumen_Pendaftaran dalam 1 transaksi.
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
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            // Pastikan NIM mahasiswa terdaftar
            const mhsReq = new sql.Request(transaction);
            mhsReq.input('nim', sql.VarChar(15), nim);
            const mhsRes = await mhsReq.query(`SELECT nim FROM Mahasiswa WHERE nim = @nim`);
            if (mhsRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAHASISWA_NOT_FOUND' };
            }

            // Cari atau buat header Berkas_Pendaftaran untuk (nim, jenis_sidang)
            const berkasReq = new sql.Request(transaction);
            berkasReq.input('nim', sql.VarChar(15), nim);
            berkasReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            const berkasRes = await berkasReq.query(`
                SELECT TOP 1 id_berkas
                FROM Berkas_Pendaftaran WITH (UPDLOCK, HOLDLOCK)
                WHERE nim = @nim AND jenis_sidang = @jenis_sidang
                ORDER BY id_berkas ASC
            `);

            let idBerkas = berkasRes.recordset[0]?.id_berkas;
            if (!idBerkas) {
                const insertBerkasReq = new sql.Request(transaction);
                insertBerkasReq.input('nim', sql.VarChar(15), nim);
                insertBerkasReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
                const insBerkasRes = await insertBerkasReq.query(`
                    INSERT INTO Berkas_Pendaftaran (nim, jenis_sidang)
                    OUTPUT INSERTED.id_berkas
                    VALUES (@nim, @jenis_sidang)
                `);
                idBerkas = insBerkasRes.recordset[0].id_berkas;
            }

            const insDokReq = new sql.Request(transaction);
            insDokReq.input('id_berkas', sql.Int, idBerkas);
            insDokReq.input('jenis_dokumen', sql.NVarChar(50), jenisDokumen);
            insDokReq.input('nama_file', sql.NVarChar(255), namaFile);
            insDokReq.input('lokasi_file', sql.NVarChar(500), lokasiFile);
            insDokReq.input('ekstensi_file', sql.VarChar(10), ekstensiFile);
            insDokReq.input('ukuran_file', sql.BigInt, ukuranFile);

            const dokRes = await insDokReq.query(`
                INSERT INTO Dokumen_Pendaftaran (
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

            const berkas = await this._syncBerkasParentStatus(transaction, idBerkas);

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                record: {
                    ...dokRes.recordset[0],
                    nim,
                    jenis_sidang: jenisSidang,
                    status_berkas: berkas.status
                }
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
     * Mengambil daftar Dokumen_Pendaftaran sesuai hak akses pengguna.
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
                        SELECT 1 FROM Pembimbing p
                        WHERE p.nim = bp.nim AND p.nip = @actor_nip AND LOWER(p.[status]) = 'disetujui'
                    )
                    OR EXISTS (
                        SELECT 1 FROM Menguji mg
                        JOIN Jadwal j ON mg.id_jadwal = j.id_jadwal
                        WHERE j.nim = bp.nim AND mg.nip = @actor_nip
                    )
                )`);
            }
            if (nim) {
                req.input('filter_nim', sql.VarChar(15), nim);
                where.push('bp.nim = @filter_nim');
            }
        }

        if (jenisSidang) {
            req.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            where.push('bp.jenis_sidang = @jenis_sidang');
        }
        if (jenisDokumen) {
            req.input('jenis_dokumen', sql.NVarChar(50), jenisDokumen);
            where.push('dp.jenis_dokumen = @jenis_dokumen');
        }

        const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
        const res = await req.query(`
            SELECT
                dp.id_dokumen,
                dp.id_berkas,
                bp.nim,
                m.nama AS nama_mahasiswa,
                bp.jenis_sidang,
                dp.[status] AS status,
                bp.[status] AS status_berkas,
                dp.jenis_dokumen,
                dp.nama_file,
                dp.lokasi_file,
                dp.ekstensi_file,
                dp.ukuran_file,
                dp.tanggal_upload
            FROM Dokumen_Pendaftaran dp
            JOIN Berkas_Pendaftaran bp ON dp.id_berkas = bp.id_berkas
            JOIN Mahasiswa m ON bp.nim = m.nim
            ${whereClause}
            ORDER BY dp.tanggal_upload DESC, dp.id_dokumen DESC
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
                        WHERE j.nim = r.nim AND mg.nip = @actor_nip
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
                r.[status]
            FROM Rekognisi r
            JOIN Mahasiswa m ON r.nim = m.nim
            ${whereClause}
            ORDER BY r.tanggal_upload DESC, r.id_rekognisi DESC
        `);

        return res.recordset;
    }

    async findDokumenPendaftaranById(idDokumen) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('id_dokumen', sql.Int, idDokumen);

        const res = await req.query(`
            SELECT
                dp.id_dokumen,
                dp.id_berkas,
                bp.nim,
                bp.jenis_sidang,
                dp.[status] AS status,
                bp.[status] AS status_berkas,
                dp.jenis_dokumen,
                dp.nama_file,
                dp.lokasi_file,
                dp.ekstensi_file,
                dp.ukuran_file,
                dp.tanggal_upload
            FROM Dokumen_Pendaftaran dp
            JOIN Berkas_Pendaftaran bp ON dp.id_berkas = bp.id_berkas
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
     * Menghapus metadata Dokumen_Pendaftaran dan file fisik secara konsisten dalam 1 transaksi.
     */
    async deleteDokumenPendaftaranAtomic({ idDokumen, actorRole, actorNim }) {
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
                    bp.jenis_sidang,
                    dp.jenis_dokumen,
                    dp.nama_file,
                    dp.lokasi_file
                FROM Dokumen_Pendaftaran dp WITH (UPDLOCK, HOLDLOCK)
                JOIN Berkas_Pendaftaran bp ON dp.id_berkas = bp.id_berkas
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
            await delReq.query(`DELETE FROM Dokumen_Pendaftaran WHERE id_dokumen = @id_dokumen`);

            let physicalDeleted = false;
            if (refCount <= 1) {
                physicalDeleted = await deleteStoredFileIfExists(record.lokasi_file);
            }

            await this._syncBerkasParentStatus(transaction, record.id_berkas);

            await transaction.commit();
            txStarted = false;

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

            let physicalDeleted = false;
            if (refCount <= 1) {
                physicalDeleted = await deleteStoredFileIfExists(record.lokasi_file);
            }

            await transaction.commit();
            txStarted = false;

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
     * Menghitung & menyinkronkan kolom status tabel Berkas_Pendaftaran:
     * - 'approve' hanya jika minimal 1 dokumen Pendaftaran (semua 'approve') DAN minimal 1 dokumen Turnitin (semua 'approve').
     * - 'reject' jika salah satu belum di-approve / di-reject / belum lengkap.
     */
    async _syncBerkasParentStatus(transaction, idBerkas) {
        const sql = getSql();
        const docsReq = new sql.Request(transaction);
        docsReq.input('id_berkas', sql.Int, idBerkas);
        const docsRes = await docsReq.query(`
            SELECT id_dokumen, jenis_dokumen, [status]
            FROM Dokumen_Pendaftaran WITH (UPDLOCK, HOLDLOCK)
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
            UPDATE Berkas_Pendaftaran
            SET [status] = @status
            OUTPUT INSERTED.id_berkas, INSERTED.nim, INSERTED.jenis_sidang, INSERTED.[status]
            WHERE id_berkas = @id_berkas
        `);

        const berkasRow = updRes.recordset[0] || { id_berkas: idBerkas, status: nextBerkasStatus };
        if (berkasRow.nim && berkasRow.jenis_sidang) {
            await this._syncStatusSidangFromBerkas(
                transaction,
                berkasRow.nim,
                berkasRow.jenis_sidang,
                berkasRow.status
            );
        }

        return berkasRow;
    }

    /**
     * Menyinkronkan status di tabel Status_Sidang mengikuti status Berkas_Pendaftaran:
     * - 'approve' -> 'Sedang Mengikuti Sempro' / 'Sedang Mengikuti Sidang Akhir'
     * - selain 'approve' ('reject' / pending / Diproses) -> 'Belum Mengikuti Sidang'
     * Catatan: Tidak menimpa status final ('Lulus ...' / 'Tidak Lulus ...') yang sudah diputuskan SuperAdmin.
     */
    async _syncStatusSidangFromBerkas(transaction, nim, jenisSidang, berkasStatus) {
        const sql = getSql();
        const isApproved = String(berkasStatus || '').trim().toLowerCase() === 'approve';
        const targetProgressStatus = isApproved
            ? (jenisSidang === 'Sempro' ? 'Sedang Mengikuti Sempro' : 'Sedang Mengikuti Sidang Akhir')
            : 'Belum Mengikuti Sidang';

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
        if (currentStatus.startsWith('Lulus ') || currentStatus.startsWith('Tidak Lulus ')) {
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
     * Helper terpadu untuk memperbarui kolom status ('approve' / 'reject') pada Dokumen_Pendaftaran atau Rekognisi.
     * Khusus Dokumen_Pendaftaran, otomatis menyinkronkan status induk Berkas_Pendaftaran.
     */
    async _updateApprovalStatus(targetKey, idValue, status) {
        const cfg = STATUS_TABLES[targetKey];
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

            const updReq = new sql.Request(transaction);
            updReq.input('id', sql.Int, idValue);
            updReq.input('status', sql[cfg.statusType](cfg.statusLen), status);
            const updRes = await updReq.query(`
                UPDATE ${cfg.table}
                SET [status] = @status
                OUTPUT ${cfg.outCols}
                WHERE ${cfg.idCol} = @id
            `);

            const updatedRecord = updRes.recordset[0];
            let berkas = null;
            if (targetKey === 'dokumen') {
                berkas = await this._syncBerkasParentStatus(transaction, updatedRecord.id_berkas);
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

    async updateDokumenPendaftaranStatus({ idDokumen, status }) {
        return await this._updateApprovalStatus('dokumen', idDokumen, status);
    }

    async updateRekognisiStatus({ idRekognisi, status }) {
        return await this._updateApprovalStatus('rekognisi', idRekognisi, status);
    }
}

module.exports = new DokumenRepository();
