/* =====================================================================
   21_halangan_dosen.sql
   Constraint dosen berubah dari "jadwal kosong" menjadi "halangan".

   Sebelumnya (Jadwal_Kosong_Dosen + Jadwal_Kosong_Sesi): dosen hanya bisa
   menguji pada tanggal & sesi yang diisi sebagai jadwal kosong. Tanggal
   tanpa data = dosen dianggap tidak tersedia, sehingga admin harus mengisi
   setiap dosen untuk setiap hari penjadwalan.

   Sekarang: dosen dianggap SELALU tersedia. Yang dicatat hanya halangannya:
     Halangan_Dosen       satu baris per halangan: dosen, rentang tanggal,
                          seharian atau tidak, dan alasan
     Halangan_Dosen_Sesi  sesi yang terhalang (hanya bila seharian = 0)

   Contoh: "Dr. A dinas luar 12-14 Jan" = 1 baris, seharian = 1.
           "Dr. B mengajar setiap pagi 7 Jan" = 1 baris + sesi 1-4.

   Tabel Jadwal_Kosong_Dosen & Jadwal_Kosong_Sesi TIDAK dihapus (datanya
   tetap ada), tetapi tidak dipakai lagi oleh aplikasi.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/21_halangan_dosen.sql
   Skrip aman dijalankan ulang.
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

IF OBJECT_ID('dbo.Halangan_Dosen', 'U') IS NULL
    CREATE TABLE dbo.Halangan_Dosen (
        id_halangan    INT IDENTITY(1, 1) NOT NULL,
        nip            VARCHAR(25)   NOT NULL,
        tanggal_mulai  DATE          NOT NULL,
        tanggal_akhir  DATE          NOT NULL,
        seharian       BIT           NOT NULL CONSTRAINT DF_Halangan_Dosen_seharian DEFAULT 1,
        alasan         NVARCHAR(200) NULL,
        tanggal_dibuat DATETIME2(0)  NOT NULL
            CONSTRAINT DF_Halangan_Dosen_dibuat DEFAULT DATEADD(HOUR, 7, SYSUTCDATETIME()),
        CONSTRAINT PK_Halangan_Dosen PRIMARY KEY (id_halangan),
        CONSTRAINT FK_Halangan_Dosen_Dosen FOREIGN KEY (nip)
            REFERENCES dbo.Dosen(nip) ON DELETE CASCADE,
        CONSTRAINT CK_Halangan_Dosen_tanggal CHECK (tanggal_akhir >= tanggal_mulai)
    );
GO

IF OBJECT_ID('dbo.Halangan_Dosen_Sesi', 'U') IS NULL
    CREATE TABLE dbo.Halangan_Dosen_Sesi (
        id_halangan INT     NOT NULL,
        id_sesi     TINYINT NOT NULL,
        CONSTRAINT PK_Halangan_Dosen_Sesi PRIMARY KEY (id_halangan, id_sesi),
        CONSTRAINT FK_Halangan_Dosen_Sesi_Halangan FOREIGN KEY (id_halangan)
            REFERENCES dbo.Halangan_Dosen(id_halangan) ON DELETE CASCADE,
        CONSTRAINT FK_Halangan_Dosen_Sesi_Sesi FOREIGN KEY (id_sesi)
            REFERENCES dbo.Sesi(id_sesi)
    );
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Halangan_Dosen_tanggal' AND object_id = OBJECT_ID('dbo.Halangan_Dosen'))
    CREATE INDEX IX_Halangan_Dosen_tanggal ON dbo.Halangan_Dosen(tanggal_mulai, tanggal_akhir) INCLUDE (nip, seharian);
GO

IF @@TRANCOUNT = 0
    THROW 52100, N'Transaksi migrasi hilang sebelum COMMIT; tidak ada yang disimpan.', 1;
COMMIT TRANSACTION;
GO
PRINT 'Migrasi 21_halangan_dosen selesai.';
GO
