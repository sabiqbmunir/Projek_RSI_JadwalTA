/* =====================================================================
   15_perubahan_jadwal.sql
   Pengajuan perubahan jadwal sidang oleh dosen (tabel Reschedule).

   Revisi dosen: bila dosen tidak bisa menguji atau ada jadwal mendadak,
   jadwal sidang harus bisa diubah lewat aplikasi.

   Sebelumnya Reschedule hanya menyimpan usulan tanggal dan sesi, tanpa
   status dan tanpa keputusan admin. Migrasi ini menambahkan:
     jenis              'Pindah Jadwal' (pindah tanggal/sesi/ruangan)
                        'Ganti Penguji' (dosen tidak bisa menguji)
     status             'Menunggu' -> 'Disetujui' / 'Ditolak' oleh admin,
                        atau 'Ditarik' oleh dosen yang mengajukan
     nip_pengganti      dosen pengganti yang dipilih admin (Ganti Penguji)
     tanggal_pengajuan  waktu pengajuan (WIB)
     id_admin           admin yang memutuskan
     catatan_admin      alasan keputusan (wajib saat menolak, diisi aplikasi)
     tanggal_keputusan  waktu keputusan atau penarikan (WIB)

   tanggal dan id_sesi kini boleh kosong: hanya Pindah Jadwal yang
   mengusulkan waktu baru.

   Aturan di database:
     - Pindah Jadwal wajib punya tanggal dan sesi usulan; Ganti Penguji tidak.
     - Pindah Jadwal yang disetujui wajib punya ruangan; Ganti Penguji yang
       disetujui wajib punya dosen pengganti.
     - Pengajuan yang sudah diputuskan wajib punya tanggal_keputusan.
     - Satu dosen hanya boleh punya satu pengajuan 'Menunggu' per jadwal.
     - Admin dihapus: keputusannya tetap ada, id_admin dikosongkan.

   Perubahan Jadwal dan Menguji dijalankan aplikasi dalam satu transaksi
   (lihat docs/ALUR_PENJADWALAN.md bagian 5).

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/15_perubahan_jadwal.sql
   Skrip aman dijalankan ulang. Membutuhkan migrasi 12 (Reschedule.id_sesi).
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

IF COL_LENGTH('dbo.Reschedule', 'id_sesi') IS NULL
    THROW 51500, N'Reschedule.id_sesi belum ada. Jalankan migrasi 12_rapikan_penjadwalan.sql terlebih dahulu.', 1;
GO

/* ---------------------------------------------------------------------
   1. Kolom baru. Baris lama otomatis menjadi 'Pindah Jadwal' / 'Menunggu'.
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Reschedule', 'jenis') IS NULL
    ALTER TABLE dbo.Reschedule ADD jenis NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Reschedule_jenis DEFAULT N'Pindah Jadwal';
IF COL_LENGTH('dbo.Reschedule', 'status') IS NULL
    ALTER TABLE dbo.Reschedule ADD [status] NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Reschedule_status DEFAULT N'Menunggu';
IF COL_LENGTH('dbo.Reschedule', 'nip_pengganti') IS NULL
    ALTER TABLE dbo.Reschedule ADD nip_pengganti VARCHAR(25) NULL;
-- Waktu WIB, sama dengan cara aplikasi menghitung "hari ini"
IF COL_LENGTH('dbo.Reschedule', 'tanggal_pengajuan') IS NULL
    ALTER TABLE dbo.Reschedule ADD tanggal_pengajuan DATETIME2(0) NOT NULL
        CONSTRAINT DF_Reschedule_pengajuan DEFAULT DATEADD(HOUR, 7, SYSUTCDATETIME());
IF COL_LENGTH('dbo.Reschedule', 'id_admin') IS NULL
    ALTER TABLE dbo.Reschedule ADD id_admin INT NULL;
IF COL_LENGTH('dbo.Reschedule', 'catatan_admin') IS NULL
    ALTER TABLE dbo.Reschedule ADD catatan_admin NVARCHAR(500) NULL;
IF COL_LENGTH('dbo.Reschedule', 'tanggal_keputusan') IS NULL
    ALTER TABLE dbo.Reschedule ADD tanggal_keputusan DATETIME2(0) NULL;
GO

/* ---------------------------------------------------------------------
   2. Usulan waktu hanya untuk Pindah Jadwal: tanggal & id_sesi boleh NULL.
      FK id_sesi dilepas sementara karena kolom ber-FK tidak bisa diubah.
   --------------------------------------------------------------------- */
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Reschedule') AND name = 'id_sesi' AND is_nullable = 0)
BEGIN
    IF OBJECT_ID('dbo.FK_Reschedule_Sesi', 'F') IS NOT NULL
        ALTER TABLE dbo.Reschedule DROP CONSTRAINT FK_Reschedule_Sesi;
    ALTER TABLE dbo.Reschedule ALTER COLUMN id_sesi TINYINT NULL;
END;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Reschedule') AND name = 'tanggal' AND is_nullable = 0)
    ALTER TABLE dbo.Reschedule ALTER COLUMN tanggal DATE NULL;
IF OBJECT_ID('dbo.FK_Reschedule_Sesi', 'F') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT FK_Reschedule_Sesi
        FOREIGN KEY (id_sesi) REFERENCES dbo.Sesi(id_sesi);
GO

/* ---------------------------------------------------------------------
   3. Relasi baru
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.FK_Reschedule_Pengganti', 'F') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT FK_Reschedule_Pengganti
        FOREIGN KEY (nip_pengganti) REFERENCES dbo.Dosen(nip);
IF OBJECT_ID('dbo.FK_Reschedule_Admin', 'F') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT FK_Reschedule_Admin
        FOREIGN KEY (id_admin) REFERENCES dbo.Admin_Dosen_TA(id_admin) ON DELETE SET NULL;
GO

/* ---------------------------------------------------------------------
   4. Aturan isi
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.CK_Reschedule_jenis', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_jenis
        CHECK (jenis IN (N'Pindah Jadwal', N'Ganti Penguji'));
IF OBJECT_ID('dbo.CK_Reschedule_status', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_status
        CHECK ([status] IN (N'Menunggu', N'Disetujui', N'Ditolak', N'Ditarik'));
IF OBJECT_ID('dbo.CK_Reschedule_usulan', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_usulan CHECK (
        (jenis = N'Pindah Jadwal' AND tanggal IS NOT NULL AND id_sesi IS NOT NULL AND nip_pengganti IS NULL)
     OR (jenis = N'Ganti Penguji' AND tanggal IS NULL AND id_sesi IS NULL AND id_ruangan IS NULL));
IF OBJECT_ID('dbo.CK_Reschedule_disetujui', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_disetujui CHECK (
        [status] <> N'Disetujui'
     OR (jenis = N'Pindah Jadwal' AND id_ruangan IS NOT NULL)
     OR (jenis = N'Ganti Penguji' AND nip_pengganti IS NOT NULL));
IF OBJECT_ID('dbo.CK_Reschedule_keputusan', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_keputusan CHECK (
        ([status] = N'Menunggu' AND tanggal_keputusan IS NULL AND id_admin IS NULL)
     OR ([status] <> N'Menunggu' AND tanggal_keputusan IS NOT NULL));
IF OBJECT_ID('dbo.CK_Reschedule_pengganti', 'C') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT CK_Reschedule_pengganti
        CHECK (nip_pengganti IS NULL OR nip_pengganti <> nip);
GO

-- Satu pengajuan menunggu per dosen per jadwal (klik ganda / dua tab)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Reschedule_menunggu' AND object_id = OBJECT_ID('dbo.Reschedule'))
    CREATE UNIQUE INDEX UQ_Reschedule_menunggu ON dbo.Reschedule(id_jadwal, nip)
        WHERE [status] = N'Menunggu';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Reschedule_status' AND object_id = OBJECT_ID('dbo.Reschedule'))
    CREATE INDEX IX_Reschedule_status ON dbo.Reschedule([status], tanggal_pengajuan);
GO

COMMIT TRANSACTION;
GO
PRINT 'Migrasi 15_perubahan_jadwal selesai.';
GO
