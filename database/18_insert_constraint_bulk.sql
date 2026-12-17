/*
 * 18_insert_constraint_bulk.sql
 * Insert constraint jadwal kosong dosen untuk semua dosen
 * pada tanggal 07-14 Januari 2027 (Sesi 1-4 pagi)
 */

USE [Penjadwalan Tugas Akhir];
GO

PRINT 'Menambahkan constraint jadwal kosong dosen...';
PRINT '';

DECLARE @tanggal_mulai DATE = '2027-01-07';
DECLARE @tanggal_akhir DATE = '2027-01-14';
DECLARE @current_date DATE = @tanggal_mulai;

-- Loop untuk setiap tanggal (skip Sabtu-Minggu)
WHILE @current_date <= @tanggal_akhir
BEGIN
    -- Skip weekend
    IF DATEPART(WEEKDAY, @current_date) NOT IN (1, 7)  -- 1=Minggu, 7=Sabtu
    BEGIN
        PRINT 'Tanggal: ' + CONVERT(VARCHAR(10), @current_date, 120);
        
        -- Insert untuk setiap dosen
        INSERT INTO dbo.Jadwal_Kosong_Dosen (nip, hari_tanggal)
        SELECT d.nip, @current_date
        FROM dbo.Dosen d
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.Jadwal_Kosong_Dosen jkd
            WHERE jkd.nip = d.nip AND jkd.hari_tanggal = @current_date
        );
        
        -- Insert sesi 1-4 (pagi) untuk setiap constraint yang baru dibuat
        INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi)
        SELECT jkd.id_jadwal_kosong, s.id_sesi
        FROM dbo.Jadwal_Kosong_Dosen jkd
        CROSS JOIN (SELECT 1 AS id_sesi UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) s
        WHERE jkd.hari_tanggal = @current_date
          AND NOT EXISTS (
              SELECT 1 FROM dbo.Jadwal_Kosong_Sesi jks
              WHERE jks.id_jadwal_kosong = jkd.id_jadwal_kosong
                AND jks.id_sesi = s.id_sesi
          );
        
        PRINT '  - Dosen yang di-update: ' + CAST(@@ROWCOUNT AS VARCHAR(10));
    END
    
    SET @current_date = DATEADD(DAY, 1, @current_date);
END;

PRINT '';
PRINT 'Selesai!';
PRINT '';

-- Tampilkan ringkasan
SELECT 
    d.nama AS nama_dosen,
    COUNT(DISTINCT jkd.hari_tanggal) AS jumlah_hari,
    STRING_AGG(CONVERT(VARCHAR(10), jkd.hari_tanggal, 120), ', ') 
        WITHIN GROUP (ORDER BY jkd.hari_tanggal) AS tanggal_list
FROM dbo.Jadwal_Kosong_Dosen jkd
JOIN dbo.Dosen d ON d.nip = jkd.nip
WHERE jkd.hari_tanggal BETWEEN @tanggal_mulai AND @tanggal_akhir
GROUP BY d.nama, jkd.nip
ORDER BY d.nama;
GO
