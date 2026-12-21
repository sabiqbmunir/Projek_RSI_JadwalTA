const { getPool, getSql } = require('../config/database');

class AuthRepository {
    constructor() {
        this._resetTableReady = false;
    }

    async ensurePasswordResetTable() {
        if (this._resetTableReady) return;
        const pool = await getPool();
        await pool.request().query(`
            IF OBJECT_ID('Password_Reset_Tokens', 'U') IS NULL
            BEGIN
                CREATE TABLE Password_Reset_Tokens (
                    id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    email         NVARCHAR(100)     NOT NULL,
                    token         NVARCHAR(128)     NOT NULL UNIQUE,
                    confirmed     BIT               NOT NULL DEFAULT 0,
                    used          BIT               NOT NULL DEFAULT 0,
                    expires_at    DATETIME2         NOT NULL,
                    confirmed_at  DATETIME2         NULL,
                    used_at       DATETIME2         NULL,
                    created_at    DATETIME2         NOT NULL DEFAULT SYSUTCDATETIME(),
                    nim           VARCHAR(15)       NULL,
                    nip           VARCHAR(25)       NULL,
                    id_admin      INT               NULL,
                    CONSTRAINT FK_PRT_Mahasiswa FOREIGN KEY (nim)
                        REFERENCES Mahasiswa(nim) ON DELETE CASCADE,
                    CONSTRAINT FK_PRT_Dosen FOREIGN KEY (nip)
                        REFERENCES Dosen(nip) ON DELETE CASCADE,
                    CONSTRAINT FK_PRT_Admin FOREIGN KEY (id_admin)
                        REFERENCES Admin_Dosen_TA(id_admin) ON DELETE CASCADE,
                    CONSTRAINT CK_PRT_satu_akun CHECK (
                        (CASE WHEN nim IS NULL THEN 0 ELSE 1 END
                       + CASE WHEN nip IS NULL THEN 0 ELSE 1 END
                       + CASE WHEN id_admin IS NULL THEN 0 ELSE 1 END) <= 1)
                );
            END
        `);
        this._resetTableReady = true;
    }
    /**
     * Mencari pengguna di 3 tabel (Mahasiswa, Dosen, Admin_Dosen_TA) berdasarkan email
     * Seluruh query menggunakan parameterized query (mencegah SQL Injection)
     */
    async findUserByEmail(email) {
        const pool = await getPool();
        const sql = getSql();

        // 1. Cek Admin_Dosen_TA terlebih dahulu (SuperAdmin), NIP diambil dari tabel Menjabat
        const adminReq = pool.request();
        adminReq.input('email', sql.NVarChar(100), email);
        const adminRes = await adminReq.query(`
            SELECT TOP 1
                CAST(a.id_admin AS NVARCHAR(30)) AS id,
                m.nip,
                a.nama,
                a.email,
                a.password,
                a.role,
                'SuperAdmin' AS normalized_role,
                'admin' AS user_type
            FROM Admin_Dosen_TA a
            LEFT JOIN Menjabat m ON a.id_admin = m.id_admin
            WHERE a.email = @email
        `);

        if (adminRes.recordset.length > 0) {
            return adminRes.recordset[0];
        }

        // 2. Cek Dosen (Admin)
        const dosenReq = pool.request();
        dosenReq.input('email', sql.NVarChar(100), email);
        const dosenRes = await dosenReq.query(`
            SELECT 
                d.nip AS id,
                d.nip,
                d.nama,
                d.email,
                d.password,
                ISNULL(pb.jumlah_tabel1, 0) AS jumlah_bimbingan,
                d.role,
                'Admin' AS normalized_role,
                'dosen' AS user_type,
                STRING_AGG(k.kepakaran, ', ') AS kepakaran
            FROM Dosen d
            LEFT JOIN Dosen_Kepakaran k ON d.nip = k.nip
            LEFT JOIN (
                SELECT nip, COUNT(*) AS jumlah_tabel1
                FROM Pembimbing
                WHERE LOWER(status) = 'disetujui'
                GROUP BY nip
            ) pb ON d.nip = pb.nip
            WHERE d.email = @email
            GROUP BY d.nip, d.nama, d.email, d.password, d.role, pb.jumlah_tabel1
        `);

        if (dosenRes.recordset.length > 0) {
            return dosenRes.recordset[0];
        }

        // 3. Cek Mahasiswa (User)
        const mhsReq = pool.request();
        mhsReq.input('email', sql.NVarChar(100), email);
        const mhsRes = await mhsReq.query(`
            SELECT 
                nim AS id,
                nim,
                nama,
                email,
                password,
                prodi,
                tahun_masuk,
                judul,
                role,
                'User' AS normalized_role,
                'mahasiswa' AS user_type
            FROM Mahasiswa 
            WHERE email = @email
        `);

        if (mhsRes.recordset.length > 0) {
            const mhs = mhsRes.recordset[0];
            const sidangStatus = await this.getMahasiswaSidangStatus(mhs.nim);
            return {
                ...mhs,
                ...sidangStatus
            };
        }

        return null;
    }

    /**
     * Mengambil status Sempro, Semhas, Sidang TA (Reguler), SidangTA_Rekognisi, dan status aktif saat ini untuk satu mahasiswa.
     */
    async getMahasiswaSidangStatus(nim) {
        const pool = await getPool();
        const sql = getSql();
        const req = pool.request();
        req.input('nim', sql.VarChar(20), nim);

        const res = await req.query(`
            SELECT
                (SELECT TOP 1 [status] FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Sempro') AS ss_sempro,
                (SELECT TOP 1 tanggal_diperbarui FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Sempro') AS tgl_sempro,
                (SELECT TOP 1 [status] FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Semhas') AS ss_semhas,
                (SELECT TOP 1 tanggal_diperbarui FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Semhas') AS tgl_semhas,
                (SELECT TOP 1 [status] FROM dbo.Berkas_Pendaftaran_Semhas WHERE nim = @nim ORDER BY id_berkas ASC) AS bp_semhas,
                (SELECT TOP 1 [status] FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Sidang TA') AS ss_sidang,
                (SELECT TOP 1 tanggal_diperbarui FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'Sidang TA') AS tgl_sidang,
                (SELECT TOP 1 [status] FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'SidangTA_Rekognisi') AS ss_sidang_rekognisi,
                (SELECT TOP 1 tanggal_diperbarui FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = N'SidangTA_Rekognisi') AS tgl_sidang_rekognisi,
                (SELECT TOP 1 [status] FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = @nim ORDER BY id_berkas ASC) AS bp_sempro,
                (SELECT TOP 1 [status] FROM dbo.Berkas_Pendaftaran_SidangTA WHERE nim = @nim ORDER BY id_berkas ASC) AS bp_sidang,
                (SELECT TOP 1 [status] FROM dbo.Berkas_Pendaftaran_SidangTA_Rekognisi WHERE nim = @nim ORDER BY id_berkas ASC) AS bp_sidang_rekognisi
        `);

        const row = res.recordset[0] || {};
        const norm = (v) => String(v || '').trim();
        const isFinal = (v) => v.startsWith('Lulus ') || v.startsWith('Tidak Lulus ');

        const ssSempro = norm(row.ss_sempro);
        const bpSempro = norm(row.bp_sempro).toLowerCase();
        const statusSempro = isFinal(ssSempro)
            ? ssSempro
            : bpSempro === 'approve'
            ? 'Sedang Mengikuti Sempro'
            : 'Belum Mengikuti Sidang';

        const ssSemhas = norm(row.ss_semhas);
        const bpSemhas = norm(row.bp_semhas).toLowerCase();
        const statusSemhas = isFinal(ssSemhas)
            ? ssSemhas
            : bpSemhas === 'approve'
            ? 'Sedang Mengikuti Semhas'
            : 'Belum Mengikuti Sidang';

        const ssSidang = norm(row.ss_sidang);
        const bpSidang = norm(row.bp_sidang).toLowerCase();
        const statusSidangTA = isFinal(ssSidang)
            ? ssSidang
            : bpSidang === 'approve'
            ? 'Sedang Mengikuti Sidang Akhir'
            : 'Belum Mengikuti Sidang';

        const ssSidangRekognisi = norm(row.ss_sidang_rekognisi);
        const bpSidangRekognisi = norm(row.bp_sidang_rekognisi).toLowerCase();
        const statusSidangTARekognisi = isFinal(ssSidangRekognisi)
            ? ssSidangRekognisi
            : bpSidangRekognisi === 'approve'
            ? 'Sedang Mengikuti Sidang Akhir Rekognisi'
            : 'Belum Mengikuti Sidang';

        const BELUM = 'Belum Mengikuti Sidang';
        const statusSekarang =
            statusSidangTARekognisi !== BELUM
                ? statusSidangTARekognisi
                : statusSidangTA !== BELUM
                ? statusSidangTA
                : statusSemhas !== BELUM
                ? statusSemhas
                : statusSempro;

        return {
            status_sempro: statusSempro,
            status_semhas: statusSemhas,
            status_sidang_ta: statusSidangTA,
            status_sidang_ta_rekognisi: statusSidangTARekognisi,
            status_sekarang: statusSekarang,
            status_berkas_sempro: row.bp_sempro || null,
            status_berkas_semhas: row.bp_semhas || null,
            status_berkas_sidang_ta: row.bp_sidang || null,
            status_berkas_sidang_ta_rekognisi: row.bp_sidang_rekognisi || null,
            status_sempro_diperbarui: row.tgl_sempro || null,
            status_semhas_diperbarui: row.tgl_semhas || null,
            status_sidang_ta_diperbarui: row.tgl_sidang || null,
            status_sidang_ta_rekognisi_diperbarui: row.tgl_sidang_rekognisi || null
        };
    }

    async findMahasiswaByNim(nim) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nim', sql.VarChar(20), nim);
        const res = await req.query(`
            SELECT nim, nama, email, prodi, tahun_masuk, judul, role
            FROM Mahasiswa 
            WHERE nim = @nim
        `);

        return res.recordset[0] || null;
    }

    async findDosenByNip(nip) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('nip', sql.VarChar(30), nip);
        const res = await req.query(`
            SELECT 
                d.nip, 
                d.nama, 
                d.email, 
                ISNULL(vb.jumlah_bimbingan, 0) AS jumlah_bimbingan, 
                d.role,
                STRING_AGG(k.kepakaran, ', ') AS kepakaran
            FROM Dosen d
            LEFT JOIN Dosen_Kepakaran k ON d.nip = k.nip
            LEFT JOIN vw_Dosen_JumlahBimbingan vb ON d.nip = vb.nip
            WHERE d.nip = @nip
            GROUP BY d.nip, d.nama, d.email, vb.jumlah_bimbingan, d.role
        `);

        return res.recordset[0] || null;
    }

    /**
     * Memanggil Stored Procedure sp_registrasi_mahasiswa
     * Memenuhi kaidah atomisitas transaksi & DB impact mapping
     */
    async registerMahasiswaViaSP(data, clientIp = '127.0.0.1') {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('p_nim', sql.VarChar(20), data.nim);
        req.input('p_nama', sql.NVarChar(100), data.nama);
        req.input('p_email', sql.NVarChar(100), data.email);
        req.input('p_password', sql.NVarChar(255), data.passwordHash);
        req.input('p_prodi', sql.NVarChar(100), data.prodi);
        req.input('p_tahun_masuk', sql.Int, data.tahun_masuk);
        req.input('p_judul', sql.NVarChar(300), data.judul || null);
        req.input('p_alamat_ip', sql.NVarChar(45), clientIp);
        req.output('p_result', sql.NVarChar(30));

        const result = await req.execute('sp_registrasi_mahasiswa');
        return result.output.p_result;
    }

    /**
     * Memanggil Stored Procedure sp_registrasi_dosen
     */
    async registerDosenViaSP(data, clientIp = '127.0.0.1') {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('p_nip', sql.VarChar(30), data.nip);
        req.input('p_nama', sql.NVarChar(100), data.nama);
        req.input('p_email', sql.NVarChar(100), data.email);
        req.input('p_password', sql.NVarChar(255), data.passwordHash);
        req.input('p_kepakaran', sql.NVarChar(255), data.kepakaran || null);
        req.input('p_alamat_ip', sql.NVarChar(45), clientIp);
        req.output('p_result', sql.NVarChar(30));

        const result = await req.execute('sp_registrasi_dosen');
        return result.output.p_result;
    }

    /**
     * Mencatat aktivitas log audit (Login, Gagal Login, Logout, dll)
     */
    async logAudit(email, aksi, ip = '127.0.0.1', info = null) {
        try {
            const pool = await getPool();
            const sql = getSql();

            const req = pool.request();
            req.input('p_email', sql.NVarChar(150), email);
            req.input('p_jenis_aksi', sql.NVarChar(50), aksi);
            req.input('p_alamat_ip', sql.NVarChar(45), ip);
            req.input('p_info', sql.NVarChar(sql.MAX), info ? JSON.stringify(info) : null);

            await req.execute('sp_catat_login_audit');
        } catch (err) {
            console.error('Error saat mencatat log audit:', err.message);
        }
    }

    /**
     * Mendapatkan daftar audit log dengan pagination dan filter slicer
     */
    async getAuditLogs({
        page = 1,
        per_page = 15,
        email = null,
        aksi = null,
        target = null,
        start_date = null,
        end_date = null
    }) {
        const pool = await getPool();
        const sql = getSql();

        const offset = (page - 1) * per_page;

        const aksiList = aksi
            ? String(aksi).split(',').map((s) => s.trim()).filter(Boolean)
            : [];
        const targetList = target
            ? String(target).split(',').map((s) => s.trim()).filter(Boolean)
            : [];

        const startDt = start_date ? new Date(`${start_date}T00:00:00+07:00`) : null;
        const endDt = end_date ? new Date(`${end_date}T23:59:59.999+07:00`) : null;

        const buildWhereAndBind = (req) => {
            const whereClauses = [];

            if (email) {
                req.input('email', sql.NVarChar(150), `%${email.trim()}%`);
                whereClauses.push('user_email LIKE @email');
            }

            if (aksiList.length > 0) {
                const placeholders = aksiList.map((val, idx) => {
                    const param = `aksi_${idx}`;
                    req.input(param, sql.NVarChar(50), val);
                    return `@${param}`;
                });
                whereClauses.push(`jenis_aksi IN (${placeholders.join(', ')})`);
            }

            if (targetList.length > 0) {
                const placeholders = targetList.map((val, idx) => {
                    const param = `target_${idx}`;
                    req.input(param, sql.NVarChar(50), val);
                    return `@${param}`;
                });
                whereClauses.push(`tabel_target IN (${placeholders.join(', ')})`);
            }

            if (startDt && !Number.isNaN(startDt.getTime())) {
                req.input('startDate', sql.DateTime2, startDt);
                whereClauses.push('waktu_dibuat >= @startDate');
            }

            if (endDt && !Number.isNaN(endDt.getTime())) {
                req.input('endDate', sql.DateTime2, endDt);
                whereClauses.push('waktu_dibuat <= @endDate');
            }

            return whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
        };

        const countReq = pool.request();
        const countWhere = buildWhereAndBind(countReq);
        const countRes = await countReq.query(`SELECT COUNT(*) AS total FROM Log_audit ${countWhere}`);
        const total = countRes.recordset[0].total;

        const dataReq = pool.request();
        const dataWhere = buildWhereAndBind(dataReq);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const [dataRes, actionsRes, targetsRes] = await Promise.all([
            dataReq.query(`
                SELECT 
                    log_id,
                    user_email,
                    jenis_aksi,
                    tabel_target,
                    id_target,
                    old_values,
                    new_values,
                    alamat_ip,
                    waktu_dibuat
                FROM Log_audit
                ${dataWhere}
                ORDER BY waktu_dibuat DESC
                OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
            `),
            pool.request().query(`
                SELECT DISTINCT jenis_aksi
                FROM Log_audit
                WHERE jenis_aksi IS NOT NULL
                ORDER BY jenis_aksi ASC
            `),
            pool.request().query(`
                SELECT DISTINCT tabel_target
                FROM Log_audit
                WHERE tabel_target IS NOT NULL
                ORDER BY tabel_target ASC
            `)
        ]);

        return {
            data: dataRes.recordset,
            meta: {
                current_page: page,
                per_page: per_page,
                total: total,
                last_page: Math.ceil(total / per_page) || 1,
                facets: {
                    actions: actionsRes.recordset.map((r) => r.jenis_aksi),
                    targets: targetsRes.recordset.map((r) => r.tabel_target)
                }
            }
        };
    }

    /**
     * Buat token konfirmasi reset password baru (berlaku 15 menit)
     * Token dihubungkan ke satu akun: Admin -> Dosen -> Mahasiswa (urutan sama dengan findUserByEmail).
     * Kolom nim/nip/id_admin berasal dari migrasi database/13_relasi_log_dan_token.sql.
     */
    async createPasswordResetToken({ email, token, expiresMinutes = 15 }) {
        await this.ensurePasswordResetTable();
        const pool = await getPool();
        const sql = getSql();
        const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

        const invReq = pool.request();
        invReq.input('email', sql.NVarChar(100), email);
        await invReq.query(`
            UPDATE Password_Reset_Tokens
            SET used = 1
            WHERE email = @email AND used = 0
        `);

        const insReq = pool.request();
        insReq.input('email', sql.NVarChar(100), email);
        insReq.input('token', sql.NVarChar(128), token);
        insReq.input('expires_at', sql.DateTime2, expiresAt);
        await insReq.query(`
            INSERT INTO Password_Reset_Tokens (email, token, confirmed, used, expires_at, nim, nip, id_admin)
            SELECT @email, @token, 0, 0, @expires_at,
                   CASE WHEN a.id_admin IS NULL AND d.nip IS NULL THEN m.nim END,
                   CASE WHEN a.id_admin IS NULL THEN d.nip END,
                   a.id_admin
            FROM (VALUES (@email)) AS e(email)
            LEFT JOIN Admin_Dosen_TA a ON a.email = e.email
            LEFT JOIN Dosen d ON d.email = e.email
            LEFT JOIN Mahasiswa m ON m.email = e.email
        `);

        return { email, token, expiresAt };
    }

    /**
     * Konfirmasi token reset password dari klik link email:
     * menghapus password lama (set '') di tabel akun terkait dan menandai token confirmed = 1
     */
    async confirmAndEraseOldPassword(token) {
        await this.ensurePasswordResetTable();
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const checkReq = new sql.Request(transaction);
            checkReq.input('token', sql.NVarChar(128), token);
            const checkRes = await checkReq.query(`
                SELECT id, email, confirmed, used, expires_at
                FROM Password_Reset_Tokens WITH (UPDLOCK, HOLDLOCK)
                WHERE token = @token
                  AND used = 0
                  AND expires_at > SYSUTCDATETIME()
            `);

            if (checkRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'INVALID_OR_EXPIRED' };
            }

            const record = checkRes.recordset[0];

            if (!record.confirmed) {
                const wipeReq = new sql.Request(transaction);
                wipeReq.input('email', sql.NVarChar(100), record.email);
                await wipeReq.query(`
                    UPDATE Mahasiswa SET password = '' WHERE email = @email;
                    UPDATE Dosen SET password = '' WHERE email = @email;
                    UPDATE Admin_Dosen_TA SET password = '' WHERE email = @email;
                `);

                const markReq = new sql.Request(transaction);
                markReq.input('id', sql.Int, record.id);
                await markReq.query(`
                    UPDATE Password_Reset_Tokens
                    SET confirmed = 1, confirmed_at = SYSUTCDATETIME()
                    WHERE id = @id
                `);
            }

            await transaction.commit();
            txStarted = false;
            return { outcome: 'SUCCESS', email: record.email };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Cek apakah token sudah dikonfirmasi, belum dipakai, dan belum kedaluwarsa
     */
    async verifyConfirmedResetToken(token) {
        await this.ensurePasswordResetTable();
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('token', sql.NVarChar(128), token);
        const res = await req.query(`
            SELECT email, confirmed, used, expires_at
            FROM Password_Reset_Tokens
            WHERE token = @token
              AND confirmed = 1
              AND used = 0
              AND expires_at > SYSUTCDATETIME()
        `);

        return res.recordset[0] || null;
    }

    /**
     * Simpan password baru (sudah di-hash bcrypt) dan tandai token terpakai
     */
    async completePasswordReset({ token, passwordHash }) {
        await this.ensurePasswordResetTable();
        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const checkReq = new sql.Request(transaction);
            checkReq.input('token', sql.NVarChar(128), token);
            const checkRes = await checkReq.query(`
                SELECT id, email
                FROM Password_Reset_Tokens WITH (UPDLOCK, HOLDLOCK)
                WHERE token = @token
                  AND confirmed = 1
                  AND used = 0
                  AND expires_at > SYSUTCDATETIME()
            `);

            if (checkRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'INVALID_OR_EXPIRED' };
            }

            const record = checkRes.recordset[0];

            const updReq = new sql.Request(transaction);
            updReq.input('email', sql.NVarChar(100), record.email);
            updReq.input('password', sql.NVarChar(255), passwordHash);
            await updReq.query(`
                UPDATE Mahasiswa SET password = @password WHERE email = @email;
                UPDATE Dosen SET password = @password WHERE email = @email;
                UPDATE Admin_Dosen_TA SET password = @password WHERE email = @email;
            `);

            const doneReq = new sql.Request(transaction);
            doneReq.input('id', sql.Int, record.id);
            await doneReq.query(`
                UPDATE Password_Reset_Tokens
                SET used = 1, used_at = SYSUTCDATETIME()
                WHERE id = @id
            `);

            await transaction.commit();
            txStarted = false;
            return { outcome: 'SUCCESS', email: record.email };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }
}

module.exports = new AuthRepository();
