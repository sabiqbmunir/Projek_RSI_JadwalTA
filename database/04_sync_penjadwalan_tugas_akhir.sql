/* =====================================================================
   SINKRONISASI DATABASE [Penjadwalan Tugas Akhir] DENGAN BACKEND APP
   DBMS: Microsoft SQL Server (172.22.118.235:1433)
   Tujuan:
     1. Konversi password dummy SHA-256 ('password123') menjadi hash bcrypt cost 12
        agar seluruh akun dummy dapat langsung login melalui aplikasi web.
     2. Menambahkan tabel Log_audit, Password_Reset_Tokens, triggers audit,
        serta Stored Procedures (sp_registrasi_mahasiswa, sp_registrasi_dosen,
        sp_catat_login_audit) yang selaras dengan skema baru (tanpa kolom
        Dosen.jumlah_bimbingan & menggunakan tabel Menjabat untuk Admin_Dosen_TA).
     3. Memperluas tabel Pesan agar mendukung pesan dua arah antar peran
        (Admin, Dosen, Mahasiswa) dengan tetap mempertahankan FK id_admin, nim, nip.
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO

/* ==========================================================
   1. KONVERSI PASSWORD DUMMY SHA-256 ('password123') -> BCRYPT
   ========================================================== */
DECLARE @bcrypt_password123 NVARCHAR(255) = N'$2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm';

UPDATE dbo.Dosen
SET [password] = @bcrypt_password123
WHERE [password] = N'EF92B778BAFE771E89245B89ECBC08A44A4E166C06659911881F383D4473E94F';

UPDATE dbo.Admin_Dosen_TA
SET [password] = @bcrypt_password123
WHERE [password] = N'EF92B778BAFE771E89245B89ECBC08A44A4E166C06659911881F383D4473E94F';

UPDATE dbo.Mahasiswa
SET [password] = @bcrypt_password123
WHERE [password] = N'EF92B778BAFE771E89245B89ECBC08A44A4E166C06659911881F383D4473E94F';
GO

/* ==========================================================
   2. TABEL LOG_AUDIT & PASSWORD_RESET_TOKENS
   ========================================================== */
IF OBJECT_ID('dbo.Log_audit', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Log_audit (
        log_id       UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID(),
        user_email   NVARCHAR(150)    NOT NULL,
        jenis_aksi   NVARCHAR(50)     NOT NULL,
        tabel_target NVARCHAR(50)     NULL,
        id_target    NVARCHAR(50)     NULL,
        old_values   NVARCHAR(MAX)    NULL,
        new_values   NVARCHAR(MAX)    NULL,
        alamat_ip    NVARCHAR(45)     NOT NULL,
        waktu_dibuat DATETIME2        NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Log_audit PRIMARY KEY (log_id)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_waktu' AND object_id = OBJECT_ID('dbo.Log_audit'))
    CREATE INDEX IX_Log_audit_waktu ON dbo.Log_audit(waktu_dibuat DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_email' AND object_id = OBJECT_ID('dbo.Log_audit'))
    CREATE INDEX IX_Log_audit_email ON dbo.Log_audit(user_email);
GO

IF OBJECT_ID('dbo.Password_Reset_Tokens', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Password_Reset_Tokens (
        id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        email         NVARCHAR(100)     NOT NULL,
        token         NVARCHAR(128)     NOT NULL UNIQUE,
        confirmed     BIT               NOT NULL DEFAULT 0,
        used          BIT               NOT NULL DEFAULT 0,
        expires_at    DATETIME2         NOT NULL,
        confirmed_at  DATETIME2         NULL,
        used_at       DATETIME2         NULL,
        created_at    DATETIME2         NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

/* ==========================================================
   3. TRIGGER APPEND-ONLY & TRIGGER AUDIT
   ========================================================== */
CREATE OR ALTER TRIGGER dbo.trg_audit_log_append_only
ON dbo.Log_audit
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 50001, 'Tabel Log_audit bersifat append-only. Baris data tidak boleh diubah atau dihapus.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_mahasiswa
ON dbo.Mahasiswa
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'USER_CREATED',
            'Mahasiswa',
            i.nim,
            NULL,
            (SELECT i.nim, i.nama, i.email, i.prodi, i.tahun_masuk, i.judul, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'USER_UPDATED' END,
            'Mahasiswa',
            i.nim,
            (SELECT d.nim, d.nama, d.email, d.prodi, d.tahun_masuk, d.judul, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.nim, i.nama, i.email, i.prodi, i.tahun_masuk, i.judul, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.nim = d.nim;
    END;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            d.email,
            'USER_DELETED',
            'Mahasiswa',
            d.nim,
            (SELECT d.nim, d.nama, d.email, d.prodi, d.tahun_masuk, d.judul, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            NULL,
            '127.0.0.1'
        FROM deleted d;
    END;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_dosen
ON dbo.Dosen
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'DOSEN_CREATED',
            'Dosen',
            i.nip,
            NULL,
            (SELECT i.nip, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'DOSEN_UPDATED' END,
            'Dosen',
            i.nip,
            (SELECT d.nip, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.nip, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.nip = d.nip;
    END;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            d.email,
            'DOSEN_DELETED',
            'Dosen',
            d.nip,
            (SELECT d.nip, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            NULL,
            '127.0.0.1'
        FROM deleted d;
    END;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_admin
ON dbo.Admin_Dosen_TA
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'ADMIN_CREATED',
            'Admin_Dosen_TA',
            CAST(i.id_admin AS NVARCHAR(50)),
            NULL,
            (SELECT i.id_admin, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'ADMIN_UPDATED' END,
            'Admin_Dosen_TA',
            CAST(i.id_admin AS NVARCHAR(50)),
            (SELECT d.id_admin, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.id_admin, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.id_admin = d.id_admin;
    END;
END;
GO

/* ==========================================================
   4. PERLUAS TABEL PESAN UNTUK FITUR PESAN DUA ARAH WEB APP
   ========================================================== */
IF OBJECT_ID('dbo.CK_Pesan_penerima', 'C') IS NOT NULL
    ALTER TABLE dbo.Pesan DROP CONSTRAINT CK_Pesan_penerima;
GO

ALTER TABLE dbo.Pesan ALTER COLUMN id_admin INT NULL;
GO

IF COL_LENGTH('dbo.Pesan', 'pengirim_role') IS NULL
    ALTER TABLE dbo.Pesan ADD pengirim_role VARCHAR(20) NULL;
IF COL_LENGTH('dbo.Pesan', 'pengirim_id') IS NULL
    ALTER TABLE dbo.Pesan ADD pengirim_id VARCHAR(30) NULL;
IF COL_LENGTH('dbo.Pesan', 'penerima_role') IS NULL
    ALTER TABLE dbo.Pesan ADD penerima_role VARCHAR(20) NULL;
IF COL_LENGTH('dbo.Pesan', 'penerima_id') IS NULL
    ALTER TABLE dbo.Pesan ADD penerima_id VARCHAR(30) NULL;
IF COL_LENGTH('dbo.Pesan', 'status_dibaca') IS NULL
    ALTER TABLE dbo.Pesan ADD status_dibaca BIT NOT NULL CONSTRAINT DF_Pesan_dibaca DEFAULT 0;
GO

ALTER TABLE dbo.Pesan
    ADD CONSTRAINT CK_Pesan_penerima
    CHECK (nim IS NOT NULL OR nip IS NOT NULL OR (penerima_role IS NOT NULL AND penerima_id IS NOT NULL));
GO

UPDATE dbo.Pesan
SET
    pengirim_role = COALESCE(pengirim_role, CASE WHEN id_admin IS NOT NULL THEN 'admin' ELSE NULL END),
    pengirim_id   = COALESCE(pengirim_id, CASE WHEN id_admin IS NOT NULL THEN CAST(id_admin AS VARCHAR(30)) ELSE NULL END),
    penerima_role = COALESCE(penerima_role, CASE WHEN nim IS NOT NULL THEN 'mahasiswa' WHEN nip IS NOT NULL THEN 'dosen' ELSE NULL END),
    penerima_id   = COALESCE(penerima_id, CASE WHEN nim IS NOT NULL THEN nim WHEN nip IS NOT NULL THEN nip ELSE NULL END)
WHERE pengirim_role IS NULL OR penerima_role IS NULL;
GO

/* ==========================================================
   5. STORED PROCEDURES AUTENTIKASI & REGISTRASI
   ========================================================== */
CREATE OR ALTER PROCEDURE dbo.sp_registrasi_mahasiswa
    @p_nim         VARCHAR(20),
    @p_nama        NVARCHAR(100),
    @p_email       NVARCHAR(100),
    @p_password    NVARCHAR(255),
    @p_prodi       NVARCHAR(100),
    @p_tahun_masuk INT,
    @p_judul       NVARCHAR(300) = NULL,
    @p_alamat_ip   NVARCHAR(45)  = '127.0.0.1',
    @p_result      NVARCHAR(30)  OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Dosen WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @p_email)
        BEGIN
            SET @p_result = 'EMAIL_EXISTS';
            RETURN;
        END;

        IF EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = @p_nim)
        BEGIN
            SET @p_result = 'NIM_EXISTS';
            RETURN;
        END;

        BEGIN TRANSACTION;

        INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
        VALUES (LEFT(@p_nim, 15), @p_nama, @p_email, @p_password, @p_prodi, CAST(@p_tahun_masuk AS SMALLINT), @p_judul, N'Mahasiswa');

        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        VALUES (
            @p_email,
            'REGISTER_SUCCESS',
            'Mahasiswa',
            LEFT(@p_nim, 15),
            NULL,
            (SELECT LEFT(@p_nim, 15) AS nim, @p_nama AS nama, @p_email AS email, @p_prodi AS prodi, @p_tahun_masuk AS tahun_masuk FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            @p_alamat_ip
        );

        COMMIT TRANSACTION;
        SET @p_result = 'SUCCESS';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @p_result = 'ERROR';
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_registrasi_dosen
    @p_nip         VARCHAR(30),
    @p_nama        NVARCHAR(100),
    @p_email       NVARCHAR(100),
    @p_password    NVARCHAR(255),
    @p_kepakaran   NVARCHAR(255) = NULL,
    @p_alamat_ip   NVARCHAR(45)  = '127.0.0.1',
    @p_result      NVARCHAR(30)  OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Dosen WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @p_email)
        BEGIN
            SET @p_result = 'EMAIL_EXISTS';
            RETURN;
        END;

        IF EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = @p_nip)
        BEGIN
            SET @p_result = 'NIP_EXISTS';
            RETURN;
        END;

        BEGIN TRANSACTION;

        INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
        VALUES (LEFT(@p_nip, 25), @p_nama, @p_email, @p_password, N'Dosen');

        IF @p_kepakaran IS NOT NULL AND LEN(TRIM(@p_kepakaran)) > 0
        BEGIN
            INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran)
            SELECT DISTINCT LEFT(@p_nip, 25), LEFT(TRIM(value), 50)
            FROM STRING_SPLIT(@p_kepakaran, ',')
            WHERE LEN(TRIM(value)) > 0;
        END;

        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        VALUES (
            @p_email,
            'REGISTER_SUCCESS',
            'Dosen',
            LEFT(@p_nip, 25),
            NULL,
            (SELECT LEFT(@p_nip, 25) AS nip, @p_nama AS nama, @p_email AS email, @p_kepakaran AS kepakaran FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            @p_alamat_ip
        );

        COMMIT TRANSACTION;
        SET @p_result = 'SUCCESS';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @p_result = 'ERROR';
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_catat_login_audit
    @p_email      NVARCHAR(150),
    @p_jenis_aksi NVARCHAR(50),
    @p_alamat_ip  NVARCHAR(45),
    @p_info       NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
    VALUES (@p_email, @p_jenis_aksi, 'Pengguna', @p_email, NULL, @p_info, @p_alamat_ip);
END;
GO
