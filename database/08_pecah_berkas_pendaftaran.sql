/* =====================================================================
   MIGRASI REFACTORING SKEMA: PEMECAHAN TABEL BERKAS & DOKUMEN PER JENIS SIDANG
   Target Database: [Penjadwalan Tugas Akhir]
   ---------------------------------------------------------------------
   CATATAN PENTING:
   Script ini merepresentasikan migrasi pemecahan tabel dari skema lama
   (Berkas_Pendaftaran & Dokumen_Pendaftaran) ke skema baru per jenis sidang
   dan bersifat idempoten (JANGAN dieksekusi jika database sudah dimigrasi).

   Skema Baru:
     - dbo.Berkas_Pendaftaran_Sempro   (id_berkas IDENTITY PK, nim, status)
     - dbo.Berkas_Pendaftaran_SidangTA (id_berkas IDENTITY PK, nim, status)
     - dbo.Dokumen_Pendaftaran_Sempro  (FK id_berkas -> Berkas_Pendaftaran_Sempro)
     - dbo.Dokumen_Pendaftaran_SidangTA(FK id_berkas -> Berkas_Pendaftaran_SidangTA)
   Skema Lama:
     - dbo.Berkas_Pendaftaran  -> dbo.Berkas_Pendaftaran_old
     - dbo.Dokumen_Pendaftaran -> dbo.Dokumen_Pendaftaran_old
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRANSACTION;

-- 1. Buat tabel baru Berkas_Pendaftaran_Sempro & Berkas_Pendaftaran_SidangTA (tanpa kolom jenis_sidang)
IF OBJECT_ID('dbo.Berkas_Pendaftaran_Sempro', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Berkas_Pendaftaran_Sempro (
        id_berkas INT IDENTITY(1, 1) NOT NULL,
        nim       VARCHAR(15)        NOT NULL,
        [status]  VARCHAR(10)        NULL,
        CONSTRAINT PK_Berkas_Sempro PRIMARY KEY (id_berkas),
        CONSTRAINT FK_BerkasSempro_Mahasiswa FOREIGN KEY (nim)
            REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE,
        CONSTRAINT CK_BerkasSempro_status CHECK ([status] = 'reject' OR [status] = 'approve')
    );
END;

IF OBJECT_ID('dbo.Berkas_Pendaftaran_SidangTA', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Berkas_Pendaftaran_SidangTA (
        id_berkas INT IDENTITY(1, 1) NOT NULL,
        nim       VARCHAR(15)        NOT NULL,
        [status]  VARCHAR(10)        NULL,
        CONSTRAINT PK_Berkas_SidangTA PRIMARY KEY (id_berkas),
        CONSTRAINT FK_BerkasSidangTA_Mahasiswa FOREIGN KEY (nim)
            REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE,
        CONSTRAINT CK_BerkasSidangTA_status CHECK ([status] = 'reject' OR [status] = 'approve')
    );
END;

-- 2. Buat tabel baru Dokumen_Pendaftaran_Sempro & Dokumen_Pendaftaran_SidangTA
IF OBJECT_ID('dbo.Dokumen_Pendaftaran_Sempro', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Dokumen_Pendaftaran_Sempro (
        id_dokumen     INT IDENTITY(1, 1) NOT NULL,
        id_berkas      INT                NOT NULL,
        jenis_dokumen  NVARCHAR(50)       NOT NULL,
        nama_file      NVARCHAR(255)      NOT NULL,
        lokasi_file    NVARCHAR(500)      NOT NULL,
        ekstensi_file  VARCHAR(10)        NOT NULL,
        ukuran_file    BIGINT             NOT NULL,
        tanggal_upload DATETIME2(0)       NOT NULL CONSTRAINT DF_DokSempro_tanggal DEFAULT SYSDATETIME(),
        [status]       NVARCHAR(30)       NOT NULL CONSTRAINT DF_DokSempro_status DEFAULT N'Diproses',
        CONSTRAINT PK_Dokumen_Sempro PRIMARY KEY (id_dokumen),
        CONSTRAINT FK_DokSempro_Berkas FOREIGN KEY (id_berkas)
            REFERENCES dbo.Berkas_Pendaftaran_Sempro(id_berkas) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_DokSempro_id_berkas
        ON dbo.Dokumen_Pendaftaran_Sempro (id_berkas ASC);
END;

IF OBJECT_ID('dbo.Dokumen_Pendaftaran_SidangTA', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Dokumen_Pendaftaran_SidangTA (
        id_dokumen     INT IDENTITY(1, 1) NOT NULL,
        id_berkas      INT                NOT NULL,
        jenis_dokumen  NVARCHAR(50)       NOT NULL,
        nama_file      NVARCHAR(255)      NOT NULL,
        lokasi_file    NVARCHAR(500)      NOT NULL,
        ekstensi_file  VARCHAR(10)        NOT NULL,
        ukuran_file    BIGINT             NOT NULL,
        tanggal_upload DATETIME2(0)       NOT NULL CONSTRAINT DF_DokSidangTA_tanggal DEFAULT SYSDATETIME(),
        [status]       NVARCHAR(30)       NOT NULL CONSTRAINT DF_DokSidangTA_status DEFAULT N'Diproses',
        CONSTRAINT PK_Dokumen_SidangTA PRIMARY KEY (id_dokumen),
        CONSTRAINT FK_DokSidangTA_Berkas FOREIGN KEY (id_berkas)
            REFERENCES dbo.Berkas_Pendaftaran_SidangTA(id_berkas) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_DokSidangTA_id_berkas
        ON dbo.Dokumen_Pendaftaran_SidangTA (id_berkas ASC);
END;

-- 3. Salin data historis dari tabel lama (mempertahankan id_berkas & id_dokumen) lalu rename tabel lama ke *_old
IF OBJECT_ID('dbo.Berkas_Pendaftaran', 'U') IS NOT NULL
   AND OBJECT_ID('dbo.Dokumen_Pendaftaran', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro)
    BEGIN
        SET IDENTITY_INSERT dbo.Berkas_Pendaftaran_Sempro ON;
        INSERT INTO dbo.Berkas_Pendaftaran_Sempro (id_berkas, nim, [status])
        SELECT id_berkas, nim, [status]
        FROM dbo.Berkas_Pendaftaran
        WHERE jenis_sidang = N'Sempro';
        SET IDENTITY_INSERT dbo.Berkas_Pendaftaran_Sempro OFF;
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA)
    BEGIN
        SET IDENTITY_INSERT dbo.Berkas_Pendaftaran_SidangTA ON;
        INSERT INTO dbo.Berkas_Pendaftaran_SidangTA (id_berkas, nim, [status])
        SELECT id_berkas, nim, [status]
        FROM dbo.Berkas_Pendaftaran
        WHERE jenis_sidang = N'Sidang TA';
        SET IDENTITY_INSERT dbo.Berkas_Pendaftaran_SidangTA OFF;
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro)
    BEGIN
        SET IDENTITY_INSERT dbo.Dokumen_Pendaftaran_Sempro ON;
        INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (
            id_dokumen, id_berkas, jenis_dokumen, nama_file, lokasi_file,
            ekstensi_file, ukuran_file, tanggal_upload, [status]
        )
        SELECT
            dp.id_dokumen, dp.id_berkas, dp.jenis_dokumen, dp.nama_file, dp.lokasi_file,
            dp.ekstensi_file, dp.ukuran_file, dp.tanggal_upload, dp.[status]
        FROM dbo.Dokumen_Pendaftaran dp
        JOIN dbo.Berkas_Pendaftaran bp ON dp.id_berkas = bp.id_berkas
        WHERE bp.jenis_sidang = N'Sempro';
        SET IDENTITY_INSERT dbo.Dokumen_Pendaftaran_Sempro OFF;
    END;

    IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_SidangTA)
    BEGIN
        SET IDENTITY_INSERT dbo.Dokumen_Pendaftaran_SidangTA ON;
        INSERT INTO dbo.Dokumen_Pendaftaran_SidangTA (
            id_dokumen, id_berkas, jenis_dokumen, nama_file, lokasi_file,
            ekstensi_file, ukuran_file, tanggal_upload, [status]
        )
        SELECT
            dp.id_dokumen, dp.id_berkas, dp.jenis_dokumen, dp.nama_file, dp.lokasi_file,
            dp.ekstensi_file, dp.ukuran_file, dp.tanggal_upload, dp.[status]
        FROM dbo.Dokumen_Pendaftaran dp
        JOIN dbo.Berkas_Pendaftaran bp ON dp.id_berkas = bp.id_berkas
        WHERE bp.jenis_sidang = N'Sidang TA';
        SET IDENTITY_INSERT dbo.Dokumen_Pendaftaran_SidangTA OFF;
    END;

    IF OBJECT_ID('dbo.Dokumen_Pendaftaran_old', 'U') IS NULL
        EXEC sp_rename 'dbo.Dokumen_Pendaftaran', 'Dokumen_Pendaftaran_old';

    IF OBJECT_ID('dbo.Berkas_Pendaftaran_old', 'U') IS NULL
        EXEC sp_rename 'dbo.Berkas_Pendaftaran', 'Berkas_Pendaftaran_old';
END;

COMMIT TRANSACTION;
GO
