/* =====================================================================
   19_arsip_jadwal.sql
   "Hapus hasil generate" oleh Admin TA tanpa menghapus data.

   Jadwal yang dihapus dari tampilan diberi tanda arsip (diarsipkan = 1):
     - tidak tampil lagi bagi admin, dosen, dan mahasiswa;
     - tidak dihitung bentrok, sehingga mahasiswa, dosen, dan ruangannya
       bisa dijadwalkan lagi lewat Generate;
     - barisnya (beserta Menguji) tetap tersimpan di database.

   Perubahan:
     1. Jadwal.diarsipkan (BIT, default 0) dan Jadwal.tanggal_arsip (WIB).
     2. UQ_Jadwal_nim_jenis dan UQ_Jadwal_ruangan_slot hanya berlaku untuk
        jadwal aktif (indeks unik berfilter WHERE diarsipkan = 0).
     3. View, prosedur, dan trigger yang membaca Jadwal mengabaikan arsip.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/19_arsip_jadwal.sql
   Skrip aman dijalankan ulang. Indeks berfilter membutuhkan
   QUOTED_IDENTIFIER ON (sudah default di run-sql-file.js; sqlcmd pakai -I).
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

/* 1. Kolom arsip ------------------------------------------------------ */
IF COL_LENGTH('dbo.Jadwal', 'diarsipkan') IS NULL
    ALTER TABLE dbo.Jadwal ADD diarsipkan BIT NOT NULL
        CONSTRAINT DF_Jadwal_diarsipkan DEFAULT 0;
IF COL_LENGTH('dbo.Jadwal', 'tanggal_arsip') IS NULL
    ALTER TABLE dbo.Jadwal ADD tanggal_arsip DATETIME2(0) NULL;
GO
IF OBJECT_ID('dbo.CK_Jadwal_arsip', 'C') IS NULL
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT CK_Jadwal_arsip CHECK (
        (diarsipkan = 0 AND tanggal_arsip IS NULL) OR (diarsipkan = 1 AND tanggal_arsip IS NOT NULL));
GO

/* 2. Keunikan hanya untuk jadwal aktif ---------------------------------- */
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Jadwal') AND name = 'UQ_Jadwal_nim_jenis' AND has_filter = 0)
    DROP INDEX UQ_Jadwal_nim_jenis ON dbo.Jadwal;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Jadwal') AND name = 'UQ_Jadwal_nim_jenis')
    CREATE UNIQUE INDEX UQ_Jadwal_nim_jenis ON dbo.Jadwal(nim, jenis_sidang) WHERE diarsipkan = 0;
GO
IF OBJECT_ID('dbo.UQ_Jadwal_ruangan_slot', 'UQ') IS NOT NULL
    ALTER TABLE dbo.Jadwal DROP CONSTRAINT UQ_Jadwal_ruangan_slot;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID('dbo.Jadwal') AND name = 'UQ_Jadwal_ruangan_slot')
    CREATE UNIQUE INDEX UQ_Jadwal_ruangan_slot ON dbo.Jadwal(id_ruangan, tanggal, id_sesi) WHERE diarsipkan = 0;
GO

/* 3. Objek database yang membaca Jadwal --------------------------------- */
CREATE OR ALTER VIEW dbo.vw_Jadwal_Lengkap
AS
SELECT  j.id_jadwal,
        j.jenis_sidang,
        j.tanggal,
        s.jam_mulai,
        s.jam_selesai,
        mhs.nim,
        mhs.nama     AS nama_mahasiswa,
        r.nama_ruangan,
        STRING_AGG(d.nama, N', ') AS dosen_penguji
FROM    dbo.Jadwal j
JOIN    dbo.Sesi      s   ON s.id_sesi = j.id_sesi
JOIN    dbo.Mahasiswa mhs ON mhs.nim = j.nim
JOIN    dbo.Ruangan   r   ON r.id_ruangan = j.id_ruangan
LEFT JOIN dbo.Menguji m   ON m.id_jadwal = j.id_jadwal
LEFT JOIN dbo.Dosen   d   ON d.nip = m.nip
WHERE   j.diarsipkan = 0
GROUP BY j.id_jadwal, j.jenis_sidang, j.tanggal, s.jam_mulai, s.jam_selesai,
         mhs.nim, mhs.nama, r.nama_ruangan;
GO

CREATE OR ALTER VIEW dbo.vw_Jadwal_Sidang
AS
SELECT
    j.id_jadwal,
    j.nim,
    m.nama        AS nama_mahasiswa,
    j.jenis_sidang,
    ss.[status]   AS status_sidang,
    j.tanggal,
    j.id_sesi,
    s.nama_sesi,
    s.jam_mulai,
    s.jam_selesai,
    j.id_ruangan,
    r.nama_ruangan
FROM dbo.Jadwal j
JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
JOIN dbo.Mahasiswa m      ON m.nim = j.nim
JOIN dbo.Sesi s           ON s.id_sesi = j.id_sesi
JOIN dbo.Ruangan r        ON r.id_ruangan = j.id_ruangan
WHERE j.diarsipkan = 0;
GO

-- Bentrok ruangan, mahasiswa, dan dosen hanya dihitung terhadap jadwal aktif
CREATE OR ALTER PROCEDURE dbo.sp_TambahJadwal
    @nim            VARCHAR(15),
    @id_ruangan     INT,
    @jenis_sidang   NVARCHAR(20),
    @tanggal        DATE,
    @id_sesi        TINYINT,
    @nip_penguji1   VARCHAR(25),
    @nip_penguji2   VARCHAR(25) = NULL,
    @id_jadwal_baru INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Sesi WHERE id_sesi = @id_sesi)
        THROW 50001, N'Sesi tidak ditemukan.', 1;
    IF @nip_penguji2 IS NOT NULL AND @nip_penguji2 = @nip_penguji1
        THROW 50002, N'Dosen penguji 1 dan 2 tidak boleh sama.', 1;

    BEGIN TRAN;
    IF EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
               WHERE id_ruangan = @id_ruangan AND tanggal = @tanggal AND id_sesi = @id_sesi AND diarsipkan = 0)
    BEGIN
        ROLLBACK TRAN;
        THROW 50003, N'Ruangan sudah dipakai pada tanggal dan sesi tersebut.', 1;
    END
    IF EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = @nim AND jenis_sidang = @jenis_sidang AND diarsipkan = 0)
    BEGIN
        ROLLBACK TRAN;
        THROW 50004, N'Mahasiswa sudah memiliki jadwal untuk jenis sidang ini.', 1;
    END
    IF EXISTS (SELECT 1
               FROM dbo.Menguji m
               JOIN dbo.Jadwal  j ON j.id_jadwal = m.id_jadwal
               WHERE m.nip IN (@nip_penguji1, @nip_penguji2)
                 AND j.tanggal = @tanggal AND j.id_sesi = @id_sesi AND j.diarsipkan = 0)
    BEGIN
        ROLLBACK TRAN;
        THROW 50005, N'Salah satu dosen penguji sudah menguji pada tanggal dan sesi tersebut.', 1;
    END

    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi)
    VALUES (@nim, @id_ruangan, @jenis_sidang, @tanggal, @id_sesi);
    SET @id_jadwal_baru = SCOPE_IDENTITY();

    -- urutan 1-2 = pembimbing, 3-4 = penguji
    INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji1, N'Penguji', 3);
    IF @nip_penguji2 IS NOT NULL
        INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji2, N'Penguji', 4);
    COMMIT TRAN;
END;
GO

-- Penguji dari jadwal yang diarsipkan tidak lagi berhak memberi nilai
CREATE OR ALTER TRIGGER dbo.trg_Detail_Nilai_ValidasiDosen
ON dbo.Detail_Nilai
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM   inserted i
        JOIN   dbo.Nilai n ON n.id_nilai = i.id_nilai
        WHERE  -- bukan pembimbing yang disetujui
               NOT EXISTS (SELECT 1
                           FROM dbo.Pembimbing p
                           WHERE p.nim = n.nim
                             AND p.nip = i.nip
                             AND p.[status] = N'Disetujui')
          AND  -- dan bukan penguji pada jadwal aktif yang sesuai tahapnya
               NOT EXISTS (SELECT 1
                           FROM dbo.Menguji m
                           JOIN dbo.Jadwal  j ON j.id_jadwal = m.id_jadwal
                           WHERE j.nim = n.nim
                             AND m.nip = i.nip
                             AND j.diarsipkan = 0
                             AND (   i.jenis_nilai = N'Semhas'
                                  OR (i.jenis_nilai = N'Sempro'       AND j.jenis_sidang = N'Sempro')
                                  OR (i.jenis_nilai = N'Sidang Akhir' AND j.jenis_sidang = N'Sidang TA')))
    )
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50040, N'Dosen bukan pembimbing (Disetujui) atau penguji mahasiswa ini untuk tahap tersebut, sehingga tidak boleh memberi nilai.', 1;
    END
END;
GO

IF @@TRANCOUNT = 0
    THROW 51900, N'Transaksi migrasi hilang sebelum COMMIT; tidak ada yang disimpan.', 1;
COMMIT TRANSACTION;
GO
PRINT 'Migrasi 19_arsip_jadwal selesai.';
GO
