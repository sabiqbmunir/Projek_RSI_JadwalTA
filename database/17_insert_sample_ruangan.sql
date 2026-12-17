/*
 * 17_insert_sample_ruangan.sql
 * Menambahkan data ruangan untuk testing generate jadwal
 */

USE [Penjadwalan Tugas Akhir];
GO

-- Cek apakah tabel Ruangan sudah ada
IF OBJECT_ID('dbo.Ruangan', 'U') IS NULL
BEGIN
    PRINT 'ERROR: Tabel dbo.Ruangan tidak ditemukan!';
    RETURN;
END;
GO

-- Insert ruangan sample (hanya jika belum ada)
IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan)
BEGIN
    PRINT 'Menambahkan data ruangan sample...';
    
    SET IDENTITY_INSERT dbo.Ruangan ON;
    
    INSERT INTO dbo.Ruangan (id_ruangan, nama_ruangan)
    VALUES 
        (101, N'Lab Jarkom (R.101)'),
        (102, N'Lab RPL (R.102)'),
        (103, N'Lab Multimedia (R.103)'),
        (201, N'Ruang Seminar 1 (R.201)'),
        (202, N'Ruang Seminar 2 (R.202)'),
        (203, N'Ruang Sidang (R.203)');
    
    SET IDENTITY_INSERT dbo.Ruangan OFF;
    
    PRINT 'Berhasil menambahkan 6 ruangan.';
END
ELSE
BEGIN
    PRINT 'Tabel Ruangan sudah berisi data. Skip insert.';
END;
GO

-- Tampilkan hasil
SELECT id_ruangan, nama_ruangan 
FROM dbo.Ruangan 
ORDER BY id_ruangan;
GO
