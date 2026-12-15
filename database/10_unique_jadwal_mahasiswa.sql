/* =====================================================================
   MIGRASI: Cegah jadwal ganda per mahasiswa per jenis sidang
   ---------------------------------------------------------------------
   Lapisan pengaman di level database untuk melengkapi pengecekan di
   backend (sp_getapplock 'jadwal_generate' + cek ulang bentrok di
   jadwal.repository.js -> simpanJadwal).

   Satu mahasiswa hanya boleh memiliki SATU baris Jadwal untuk setiap
   jenis sidang (Sempro / Sidang TA). Reschedule mengubah baris yang
   sama (tabel Reschedule), bukan menambah baris Jadwal baru.

   Script idempoten & aman: jika masih ada data ganda, index TIDAK dibuat
   dan daftar data ganda ditampilkan agar dibersihkan terlebih dahulu.
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;

IF EXISTS (
    SELECT 1 FROM dbo.Jadwal
    GROUP BY nim, jenis_sidang
    HAVING COUNT(*) > 1
)
BEGIN
    PRINT 'Masih ada jadwal ganda. Bersihkan data berikut lalu jalankan ulang script ini:';
    SELECT nim, jenis_sidang, COUNT(*) AS jumlah
    FROM dbo.Jadwal
    GROUP BY nim, jenis_sidang
    HAVING COUNT(*) > 1;
END
ELSE IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'UQ_Jadwal_nim_jenis' AND object_id = OBJECT_ID('dbo.Jadwal')
)
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX UQ_Jadwal_nim_jenis
        ON dbo.Jadwal (nim ASC, jenis_sidang ASC);
    PRINT 'Unique index UQ_Jadwal_nim_jenis berhasil dibuat.';
END
ELSE
BEGIN
    PRINT 'Unique index UQ_Jadwal_nim_jenis sudah ada.';
END
GO
