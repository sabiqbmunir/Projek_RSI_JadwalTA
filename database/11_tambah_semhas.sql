/*
 * 11_tambah_semhas.sql
 * Menambahkan tahap Seminar Hasil (Semhas) sebagai jenis sidang tersendiri.
 *
 * Alur tahap: Sempro -> (Lulus Sidang Sempro) -> Semhas -> Sidang TA
 *
 * Perubahan:
 *   1. Tabel baru Berkas_Pendaftaran_Semhas & Dokumen_Pendaftaran_Semhas (struktur = tabel Sempro).
 *   2. CHECK constraint Jadwal.jenis_sidang & Status_Sidang.jenis_sidang mengizinkan N'Semhas'.
 *   3. CHECK constraint Status_Sidang.[status] mengizinkan status Semhas:
 *        'Sedang Mengikuti Semhas', 'Lulus Semhas', 'Tidak Lulus Semhas'.
 *   (Detail_Nilai.jenis_nilai sudah mengizinkan 'Semhas' sejak awal.)
 *
 * Skrip aman dijalankan berulang (idempotent). Jalankan dengan:
 *   node backend/scripts/migrate-semhas.js
 * Pembatalan (rollback) ada di bagian bawah file (dikomentari).
 */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
GO

-- 1. Tabel berkas & dokumen pendaftaran Semhas
IF OBJECT_ID('dbo.Berkas_Pendaftaran_Semhas', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Berkas_Pendaftaran_Semhas (
        id_berkas INT IDENTITY(1, 1) NOT NULL,
        nim       VARCHAR(15)        NOT NULL,
        [status]  VARCHAR(10)        NULL,
        CONSTRAINT PK_Berkas_Semhas PRIMARY KEY (id_berkas),
        CONSTRAINT FK_BerkasSemhas_Mahasiswa FOREIGN KEY (nim)
            REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE,
        CONSTRAINT CK_BerkasSemhas_status CHECK ([status] = 'reject' OR [status] = 'approve')
    );
END;
GO

IF OBJECT_ID('dbo.Dokumen_Pendaftaran_Semhas', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Dokumen_Pendaftaran_Semhas (
        id_dokumen            INT IDENTITY(1, 1) NOT NULL,
        id_berkas             INT                NOT NULL,
        jenis_dokumen         NVARCHAR(50)       NOT NULL,
        nama_file             NVARCHAR(255)      NOT NULL,
        lokasi_file           NVARCHAR(500)      NOT NULL,
        ekstensi_file         VARCHAR(10)        NOT NULL,
        ukuran_file           BIGINT             NOT NULL,
        tanggal_upload        DATETIME2          NOT NULL CONSTRAINT DF_DokSemhas_tanggal_upload DEFAULT (SYSDATETIME()),
        [status]              NVARCHAR(30)       NOT NULL CONSTRAINT DF_DokSemhas_status DEFAULT (N'Diproses'),
        tanggal_status_update DATETIME           NULL,
        CONSTRAINT PK_Dokumen_Semhas PRIMARY KEY (id_dokumen),
        CONSTRAINT FK_DokSemhas_Berkas FOREIGN KEY (id_berkas)
            REFERENCES dbo.Berkas_Pendaftaran_Semhas(id_berkas) ON DELETE CASCADE
    );
END;
GO

-- 2. Jadwal.jenis_sidang
IF OBJECT_ID('dbo.CK_Jadwal_jenis', 'C') IS NOT NULL
    ALTER TABLE dbo.Jadwal DROP CONSTRAINT CK_Jadwal_jenis;
ALTER TABLE dbo.Jadwal ADD CONSTRAINT CK_Jadwal_jenis
    CHECK ([jenis_sidang] IN (N'Sempro', N'Semhas', N'Sidang TA'));
GO

-- 3. Status_Sidang.jenis_sidang & Status_Sidang.[status]
IF OBJECT_ID('dbo.CK_Status_Sidang_Jenis', 'C') IS NOT NULL
    ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT CK_Status_Sidang_Jenis;
ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Jenis
    CHECK ([jenis_sidang] IN (N'Sempro', N'Semhas', N'Sidang TA'));
GO

IF OBJECT_ID('dbo.CK_Status_Sidang_Status', 'C') IS NOT NULL
    ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT CK_Status_Sidang_Status;
ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Status
    CHECK ([status] IN (
        N'Belum Mengikuti Sidang',
        N'Sedang Mengikuti Sempro',
        N'Lulus Sidang Sempro',
        N'Tidak Lulus Sidang Sempro',
        N'Sedang Mengikuti Semhas',
        N'Lulus Semhas',
        N'Tidak Lulus Semhas',
        N'Sedang Mengikuti Sidang Akhir',
        N'Lulus Sidang Akhir',
        N'Tidak Lulus Sidang Akhir'
    ));
GO

/* ---------------------------------------------------------------------------
 * ROLLBACK (jalankan manual bila ingin membatalkan; data Semhas akan hilang)
 * ---------------------------------------------------------------------------
DELETE FROM dbo.Jadwal WHERE jenis_sidang = N'Semhas';
DELETE FROM dbo.Status_Sidang WHERE jenis_sidang = N'Semhas';
DROP TABLE dbo.Dokumen_Pendaftaran_Semhas;
DROP TABLE dbo.Berkas_Pendaftaran_Semhas;
ALTER TABLE dbo.Jadwal DROP CONSTRAINT CK_Jadwal_jenis;
ALTER TABLE dbo.Jadwal ADD CONSTRAINT CK_Jadwal_jenis CHECK ([jenis_sidang] IN (N'Sempro', N'Sidang TA'));
ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT CK_Status_Sidang_Jenis;
ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Jenis CHECK ([jenis_sidang] IN (N'Sempro', N'Sidang TA'));
ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT CK_Status_Sidang_Status;
ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Status CHECK ([status] IN (
    N'Belum Mengikuti Sidang', N'Sedang Mengikuti Sempro', N'Lulus Sidang Sempro', N'Tidak Lulus Sidang Sempro',
    N'Sedang Mengikuti Sidang Akhir', N'Lulus Sidang Akhir', N'Tidak Lulus Sidang Akhir'));
 * ------------------------------------------------------------------------- */
