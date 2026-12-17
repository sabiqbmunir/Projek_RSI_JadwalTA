/* =====================================================================
   22_pemakaian_ruangan.sql
   Ketersediaan ruangan berubah dari "pola kosong" menjadi "pemakaian".

   Sebelumnya (Jadwal_Kosong_Ruangan): hanya jam yang terbaca KOSONG dari
   Google Sheets yang boleh dipakai sidang. Hari/ruangan yang tidak terbaca
   (mis. blok Senin-Selasa tanpa nomor sesi, atau Ruang Sidang A/B yang tidak
   ada di sheet) dianggap terpakai seharian, dan admin tidak bisa mengaturnya.

   Sekarang: ruangan dianggap SELALU kosong, kecuali ada pemakaian:
     Pemakaian_Ruangan  ruangan, jam mulai - jam selesai, dan kapan berlaku:
       - mingguan : hari (Senin..Sabtu), opsional dibatasi tanggal_mulai/akhir
                    (mis. kuliah setiap Senin 07:30-09:15 selama semester)
       - tanggal  : hari NULL, berlaku setiap hari pada tanggal_mulai..akhir
                    (mis. ruangan dipakai acara 12-14 Jan seharian)
     sumber 'Sheets' = hasil impor Google Sheets (diganti setiap impor),
     sumber 'Manual' = diisi admin di aplikasi (tidak tersentuh impor).

   Tabel Jadwal_Kosong_Ruangan TIDAK dihapus, tetapi tidak dipakai lagi.
   SETELAH migrasi: klik "Perbarui dari Sheets" di menu Jadwal Ruangan agar
   jadwal kuliah terimpor; sebelum itu semua ruangan dianggap kosong.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/22_pemakaian_ruangan.sql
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

IF OBJECT_ID('dbo.Pemakaian_Ruangan', 'U') IS NULL
    CREATE TABLE dbo.Pemakaian_Ruangan (
        id_pemakaian   INT IDENTITY(1, 1) NOT NULL,
        id_ruangan     INT           NOT NULL,
        hari           NVARCHAR(10)  NULL,
        tanggal_mulai  DATE          NULL,
        tanggal_akhir  DATE          NULL,
        jam_mulai      TIME(0)       NOT NULL,
        jam_selesai    TIME(0)       NOT NULL,
        keterangan     NVARCHAR(200) NULL,
        sumber         NVARCHAR(10)  NOT NULL CONSTRAINT DF_Pemakaian_Ruangan_sumber DEFAULT N'Manual',
        tanggal_dibuat DATETIME2(0)  NOT NULL
            CONSTRAINT DF_Pemakaian_Ruangan_dibuat DEFAULT DATEADD(HOUR, 7, SYSUTCDATETIME()),
        CONSTRAINT PK_Pemakaian_Ruangan PRIMARY KEY (id_pemakaian),
        CONSTRAINT FK_Pemakaian_Ruangan_Ruangan FOREIGN KEY (id_ruangan)
            REFERENCES dbo.Ruangan(id_ruangan) ON DELETE CASCADE,
        CONSTRAINT CK_Pemakaian_Ruangan_jam CHECK (jam_selesai > jam_mulai),
        CONSTRAINT CK_Pemakaian_Ruangan_hari CHECK (
            hari IS NULL OR hari IN (N'Senin', N'Selasa', N'Rabu', N'Kamis', N'Jumat', N'Sabtu', N'Minggu')),
        -- Tanpa hari (pemakaian per tanggal) wajib punya rentang tanggal
        CONSTRAINT CK_Pemakaian_Ruangan_kapan CHECK (
            hari IS NOT NULL OR (tanggal_mulai IS NOT NULL AND tanggal_akhir IS NOT NULL)),
        CONSTRAINT CK_Pemakaian_Ruangan_tanggal CHECK (
            tanggal_mulai IS NULL OR tanggal_akhir IS NULL OR tanggal_akhir >= tanggal_mulai),
        CONSTRAINT CK_Pemakaian_Ruangan_sumber CHECK (sumber IN (N'Manual', N'Sheets'))
    );
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pemakaian_Ruangan_ruangan' AND object_id = OBJECT_ID('dbo.Pemakaian_Ruangan'))
    CREATE INDEX IX_Pemakaian_Ruangan_ruangan ON dbo.Pemakaian_Ruangan(id_ruangan, hari) INCLUDE (jam_mulai, jam_selesai, tanggal_mulai, tanggal_akhir);
GO

IF @@TRANCOUNT = 0
    THROW 52200, N'Transaksi migrasi hilang sebelum COMMIT; tidak ada yang disimpan.', 1;
COMMIT TRANSACTION;
GO
PRINT 'Migrasi 22_pemakaian_ruangan selesai. Klik "Perbarui dari Sheets" agar jadwal kuliah terimpor.';
GO
