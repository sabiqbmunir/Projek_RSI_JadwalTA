const { getPool, getSql } = require('../config/database');

const AUTO_APPROVE_LIMIT = 10;
const MAX_PENGAJUAN_MAHASISWA = 2;
const STATUS_DISETUJUI = 'disetujui';
const STATUS_MENUNGGU = 'menunggu';

class BimbinganRepository {
    /**
     * Ambil daftar pengajuan pembimbing milik seorang mahasiswa
     */
    async getByMahasiswa(nim) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nim', sql.VarChar(20), nim);

        const res = await req.query(`
            SELECT
                p.nip,
                p.nim,
                p.status,
                p.tanggal_pengajuan,
                d.nama AS nama_dosen
            FROM Pembimbing p
            JOIN Dosen d ON p.nip = d.nip
            WHERE p.nim = @nim
            ORDER BY p.tanggal_pengajuan ASC
        `);

        return res.recordset;
    }

    /**
     * Ambil daftar mahasiswa bimbingan untuk seorang dosen (Tabel 1: disetujui, Tabel 2: menunggu)
     */
    async getByDosen(nip) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nip', sql.VarChar(30), nip);

        const res = await req.query(`
            SELECT
                p.nip,
                p.nim,
                p.status,
                p.tanggal_pengajuan,
                m.nama,
                m.email,
                m.prodi,
                m.tahun_masuk AS angkatan,
                m.judul
            FROM Pembimbing p
            JOIN Mahasiswa m ON p.nim = m.nim
            WHERE p.nip = @nip
            ORDER BY p.tanggal_pengajuan ASC
        `);

        const approved = [];
        const pending = [];

        for (const row of res.recordset) {
            const st = (row.status || '').toLowerCase();
            if (st === STATUS_DISETUJUI) {
                approved.push(row);
            } else if (st === STATUS_MENUNGGU) {
                pending.push(row);
            }
        }

        return { approved, pending };
    }

    /**
     * Ajukan persetujuan dosen pembimbing secara atomik:
     * - Jika jumlah baris Tabel 1 (status = 'disetujui') < 10 (sehingga sesudah ditambah <= 10),
     *   mahasiswa otomatis masuk ke Tabel 1 (status = 'disetujui').
     * - Jika Tabel 1 sudah terisi 10 baris (>= 10), mahasiswa masuk ke Tabel 2 (status = 'menunggu').
     */
    async ajukanBimbingan({ nip, nim }) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const dosenReq = new sql.Request(transaction);
            dosenReq.input('nip', sql.VarChar(30), nip);
            const dosenRes = await dosenReq.query(`
                SELECT nip, nama
                FROM Dosen WITH (UPDLOCK, HOLDLOCK)
                WHERE nip = @nip
            `);
            if (dosenRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'DOSEN_NOT_FOUND' };
            }
            const dosenNama = dosenRes.recordset[0].nama;

            const mhsReq = new sql.Request(transaction);
            mhsReq.input('nim', sql.VarChar(20), nim);
            const mhsRes = await mhsReq.query(`
                SELECT nim, nama
                FROM Mahasiswa
                WHERE nim = @nim
            `);
            if (mhsRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAHASISWA_NOT_FOUND' };
            }

            const dupReq = new sql.Request(transaction);
            dupReq.input('nip', sql.VarChar(30), nip);
            dupReq.input('nim', sql.VarChar(20), nim);
            const dupRes = await dupReq.query(`
                SELECT status
                FROM Pembimbing WITH (UPDLOCK, HOLDLOCK)
                WHERE nip = @nip AND nim = @nim
            `);
            if (dupRes.recordset.length > 0) {
                await transaction.rollback();
                txStarted = false;
                return {
                    outcome: 'ALREADY_EXISTS',
                    existingStatus: dupRes.recordset[0].status
                };
            }

            const mhsCountReq = new sql.Request(transaction);
            mhsCountReq.input('nim', sql.VarChar(20), nim);
            const mhsCountRes = await mhsCountReq.query(`
                SELECT COUNT(*) AS total
                FROM Pembimbing WITH (UPDLOCK, HOLDLOCK)
                WHERE nim = @nim
            `);
            if (mhsCountRes.recordset[0].total >= MAX_PENGAJUAN_MAHASISWA) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAX_LIMIT_REACHED' };
            }

            const approvedCountReq = new sql.Request(transaction);
            approvedCountReq.input('nip', sql.VarChar(30), nip);
            approvedCountReq.input('statusDisetujui', sql.NVarChar(50), STATUS_DISETUJUI);
            const approvedCountRes = await approvedCountReq.query(`
                SELECT COUNT(*) AS approved_count
                FROM Pembimbing WITH (UPDLOCK, HOLDLOCK)
                WHERE nip = @nip AND LOWER(status) = @statusDisetujui
            `);
            const approvedCount = approvedCountRes.recordset[0].approved_count;

            // Jika jumlah baris Tabel 1 saat ini < 10 (setelah masuk <= 10), otomatis disetujui masuk Tabel 1.
            // Jika Tabel 1 sudah terisi 10 (>= 10), masuk antrean Tabel 2 (menunggu persetujuan dosen).
            const assignedStatus = approvedCount < AUTO_APPROVE_LIMIT ? STATUS_DISETUJUI : STATUS_MENUNGGU;

            const insertReq = new sql.Request(transaction);
            insertReq.input('nip', sql.VarChar(30), nip);
            insertReq.input('nim', sql.VarChar(20), nim);
            insertReq.input('status', sql.NVarChar(50), assignedStatus);
            await insertReq.query(`
                INSERT INTO Pembimbing (nip, nim, status, tanggal_pengajuan)
                VALUES (@nip, @nim, @status, GETDATE())
            `);

            if (assignedStatus === STATUS_DISETUJUI) {
                const incReq = new sql.Request(transaction);
                incReq.input('nip', sql.VarChar(30), nip);
                incReq.input('statusDisetujuiSync', sql.NVarChar(50), STATUS_DISETUJUI);
                await incReq.query(`
                    UPDATE Dosen
                    SET jumlah_bimbingan = (
                        SELECT COUNT(*)
                        FROM Pembimbing
                        WHERE nip = @nip AND LOWER(status) = @statusDisetujuiSync
                    )
                    WHERE nip = @nip
                `);
            }

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                assignedStatus,
                dosenNama,
                approvedCountBefore: approvedCount
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Dosen menyetujui mahasiswa dari Tabel 2 sehingga berpindah ke Tabel 1
     */
    async terimaBimbingan({ nip, nim }) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const checkReq = new sql.Request(transaction);
            checkReq.input('nip', sql.VarChar(30), nip);
            checkReq.input('nim', sql.VarChar(20), nim);
            const checkRes = await checkReq.query(`
                SELECT p.status, m.nama AS nama_mahasiswa
                FROM Pembimbing p WITH (UPDLOCK, HOLDLOCK)
                JOIN Mahasiswa m ON p.nim = m.nim
                WHERE p.nip = @nip AND p.nim = @nim
            `);

            if (checkRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const row = checkRes.recordset[0];
            if ((row.status || '').toLowerCase() === STATUS_DISETUJUI) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'ALREADY_APPROVED' };
            }

            const updReq = new sql.Request(transaction);
            updReq.input('nip', sql.VarChar(30), nip);
            updReq.input('nim', sql.VarChar(20), nim);
            updReq.input('status', sql.NVarChar(50), STATUS_DISETUJUI);
            await updReq.query(`
                UPDATE Pembimbing
                SET status = @status
                WHERE nip = @nip AND nim = @nim
            `);

            const incReq = new sql.Request(transaction);
            incReq.input('nip', sql.VarChar(30), nip);
            incReq.input('statusDisetujuiSync', sql.NVarChar(50), STATUS_DISETUJUI);
            await incReq.query(`
                UPDATE Dosen
                SET jumlah_bimbingan = (
                    SELECT COUNT(*)
                    FROM Pembimbing
                    WHERE nip = @nip AND LOWER(status) = @statusDisetujuiSync
                )
                WHERE nip = @nip
            `);

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                namaMahasiswa: row.nama_mahasiswa
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Dosen membatalkan bimbingan mahasiswa dari Tabel 1
     */
    async batalkanBimbingan({ nip, nim }) {
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const checkReq = new sql.Request(transaction);
            checkReq.input('nip', sql.VarChar(30), nip);
            checkReq.input('nim', sql.VarChar(20), nim);
            checkReq.input('statusDisetujui', sql.NVarChar(50), STATUS_DISETUJUI);
            const checkRes = await checkReq.query(`
                SELECT p.status, m.nama AS nama_mahasiswa
                FROM Pembimbing p WITH (UPDLOCK, HOLDLOCK)
                JOIN Mahasiswa m ON p.nim = m.nim
                WHERE p.nip = @nip AND p.nim = @nim AND LOWER(p.status) = @statusDisetujui
            `);

            if (checkRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'NOT_FOUND' };
            }

            const namaMahasiswa = checkRes.recordset[0].nama_mahasiswa;

            const delReq = new sql.Request(transaction);
            delReq.input('nip', sql.VarChar(30), nip);
            delReq.input('nim', sql.VarChar(20), nim);
            await delReq.query(`
                DELETE FROM Pembimbing
                WHERE nip = @nip AND nim = @nim
            `);

            const syncReq = new sql.Request(transaction);
            syncReq.input('nip', sql.VarChar(30), nip);
            syncReq.input('statusDisetujuiSync', sql.NVarChar(50), STATUS_DISETUJUI);
            await syncReq.query(`
                UPDATE Dosen
                SET jumlah_bimbingan = (
                    SELECT COUNT(*)
                    FROM Pembimbing
                    WHERE nip = @nip AND LOWER(status) = @statusDisetujuiSync
                )
                WHERE nip = @nip
            `);

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                namaMahasiswa
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }
}

module.exports = new BimbinganRepository();
