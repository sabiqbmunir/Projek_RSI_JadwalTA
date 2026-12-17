/* =====================================================================
   20_status_semhas.sql
   Setiap mahasiswa punya baris Status_Sidang untuk ketiga tahap:
   Sempro, Semhas, dan Sidang TA.

   Sebelumnya baris Semhas tidak pernah dibuat, padahal Generate Jadwal
   kini mengecek status ketiga tahap (lihat docs/ALUR_PENJADWALAN.md):
     Sempro    : berkas Sempro approve, berkas Semhas & Sidang TA belum ada,
                 ketiga tahap belum lulus
     Semhas    : berkas Sempro & Semhas approve, berkas Sidang TA belum ada,
                 Sempro lulus, Semhas & Sidang TA belum lulus
     Sidang TA : ketiga berkas approve, Sempro & Semhas lulus,
                 Sidang TA belum lulus

   Status awal baris baru: 'Belum Mengikuti Sidang'. Bila berkas tahap itu
   sudah di-approve: 'Sedang Mengikuti <tahap>' (sama dengan sinkronisasi
   aplikasi). Status yang sudah ada tidak diubah.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/20_status_semhas.sql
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

INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
SELECT m.nim, t.jenis_sidang,
       CASE
           WHEN t.jenis_sidang = N'Sempro' AND EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro b
                WHERE b.nim = m.nim AND LOWER(ISNULL(b.[status], '')) = 'approve') THEN N'Sedang Mengikuti Sempro'
           WHEN t.jenis_sidang = N'Semhas' AND EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Semhas b
                WHERE b.nim = m.nim AND LOWER(ISNULL(b.[status], '')) = 'approve') THEN N'Sedang Mengikuti Semhas'
           WHEN t.jenis_sidang = N'Sidang TA' AND EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA b
                WHERE b.nim = m.nim AND LOWER(ISNULL(b.[status], '')) = 'approve') THEN N'Sedang Mengikuti Sidang Akhir'
           ELSE N'Belum Mengikuti Sidang'
       END
FROM dbo.Mahasiswa m
CROSS JOIN (VALUES (N'Sempro'), (N'Semhas'), (N'Sidang TA')) AS t(jenis_sidang)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Status_Sidang ss WHERE ss.nim = m.nim AND ss.jenis_sidang = t.jenis_sidang);

PRINT CONCAT('Baris Status_Sidang baru: ', @@ROWCOUNT);
GO

IF @@TRANCOUNT = 0
    THROW 52000, N'Transaksi migrasi hilang sebelum COMMIT; tidak ada yang disimpan.', 1;
COMMIT TRANSACTION;
GO
PRINT 'Migrasi 20_status_semhas selesai.';
GO
