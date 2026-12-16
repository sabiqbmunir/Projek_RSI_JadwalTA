/* =====================================================================
   14_jadwal_rekognisi.sql
   Jadwal penilaian dokumen Rekognisi (revisi dosen).

   Rekognisi TIDAK memakai jam, sesi, atau ruangan seperti sidang. Yang
   dicatat hanya rentang hari, dosen yang ditugaskan, dan deadline.

   Relasi:
     Rekognisi (1) -- (0..1) Jadwal_Rekognisi   lewat id_rekognisi
     Dosen     (1) -- (N)    Jadwal_Rekognisi   lewat nip

   Aturan:
     - Satu dokumen rekognisi dinilai oleh satu dosen.
     - deadline tidak boleh sebelum tanggal_mulai.
     - hasil dan tanggal_dinilai terisi bersamaan.
     - Dokumen rekognisi dihapus: jadwalnya ikut terhapus.
     - Dosen yang punya jadwal rekognisi tidak bisa dihapus.
     - "Terlambat" tidak disimpan; dihitung dari deadline.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/14_jadwal_rekognisi.sql
   Skrip aman dijalankan ulang dan tidak bergantung pada migrasi 12 dan 13.
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

IF OBJECT_ID('dbo.Jadwal_Rekognisi', 'U') IS NULL
    CREATE TABLE dbo.Jadwal_Rekognisi (
        id_jadwal_rekognisi INT IDENTITY(1, 1) NOT NULL,
        id_rekognisi        INT           NOT NULL,
        nip                 VARCHAR(25)   NOT NULL,
        tanggal_mulai       DATE          NOT NULL,
        deadline            DATE          NOT NULL,
        hasil               NVARCHAR(20)  NULL,
        catatan             NVARCHAR(500) NULL,
        tanggal_dinilai     DATETIME2(0)  NULL,
        tanggal_dibuat      DATETIME2(0)  NOT NULL
            CONSTRAINT DF_Jadwal_Rekognisi_dibuat DEFAULT SYSDATETIME(),
        CONSTRAINT PK_Jadwal_Rekognisi PRIMARY KEY (id_jadwal_rekognisi),
        CONSTRAINT UQ_Jadwal_Rekognisi_dokumen UNIQUE (id_rekognisi),
        CONSTRAINT FK_Jadwal_Rekognisi_Rekognisi FOREIGN KEY (id_rekognisi)
            REFERENCES dbo.Rekognisi(id_rekognisi) ON DELETE CASCADE,
        CONSTRAINT FK_Jadwal_Rekognisi_Dosen FOREIGN KEY (nip)
            REFERENCES dbo.Dosen(nip),
        CONSTRAINT CK_Jadwal_Rekognisi_tanggal CHECK (deadline >= tanggal_mulai),
        CONSTRAINT CK_Jadwal_Rekognisi_hasil CHECK (hasil IN (N'Layak', N'Tidak Layak')),
        CONSTRAINT CK_Jadwal_Rekognisi_dinilai CHECK (
            (hasil IS NULL AND tanggal_dinilai IS NULL)
         OR (hasil IS NOT NULL AND tanggal_dinilai IS NOT NULL))
    );
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Jadwal_Rekognisi_nip' AND object_id = OBJECT_ID('dbo.Jadwal_Rekognisi'))
    CREATE INDEX IX_Jadwal_Rekognisi_nip ON dbo.Jadwal_Rekognisi(nip, deadline);
GO

COMMIT TRANSACTION;
GO
PRINT 'Migrasi 14_jadwal_rekognisi selesai.';
GO
