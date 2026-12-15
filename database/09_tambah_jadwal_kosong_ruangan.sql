/* =====================================================================
   MIGRATION: Tambah Tabel Jadwal_Kosong_Ruangan
   ---------------------------------------------------------------------
   File ini menambahkan tabel Jadwal_Kosong_Ruangan dan 
   Jadwal_Kosong_Ruangan_Sesi untuk tracking ketersediaan ruangan
   pada tanggal dan sesi tertentu.
   
   Pattern ini mirip dengan Jadwal_Kosong_Dosen yang sudah ada.
   
   Relasi:
   - Jadwal_Kosong_Ruangan.id_ruangan -> Ruangan.id_ruangan
   - Jadwal_Kosong_Ruangan.id_jadwal -> Jadwal.id_jadwal (optional)
   - Jadwal_Kosong_Ruangan_Sesi.id_jadwal_kosong_ruangan -> 
     Jadwal_Kosong_Ruangan.id_jadwal_kosong_ruangan
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;
GO

/* ==========================================================
   1. TABEL JADWAL_KOSONG_RUANGAN
   ========================================================== */

-- Tabel utama untuk menyimpan ketersediaan ruangan per tanggal
IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan', 'U') IS NULL
BEGIN
    PRINT 'Creating table Jadwal_Kosong_Ruangan...';
    
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan (
        id_jadwal_kosong_ruangan int IDENTITY(1, 1) NOT NULL,
        id_ruangan               int                NOT NULL,
        hari_tanggal             date               NOT NULL,
        id_jadwal                int                NULL,
        keterangan               nvarchar(200)      NULL,
        dibuat_pada              datetime2          NOT NULL CONSTRAINT DF_JKR_dibuat DEFAULT SYSUTCDATETIME(),
        
        CONSTRAINT PK_Jadwal_Kosong_Ruangan PRIMARY KEY (id_jadwal_kosong_ruangan),
        
        -- Foreign key ke Ruangan
        CONSTRAINT FK_JKR_Ruangan FOREIGN KEY (id_ruangan)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Ruangan(id_ruangan) 
            ON DELETE CASCADE,
        
        -- Foreign key ke Jadwal (optional, untuk tracking ruangan yang sudah terpakai)
        CONSTRAINT FK_JKR_Jadwal FOREIGN KEY (id_jadwal)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal(id_jadwal) 
            ON DELETE SET NULL
    );
    
    PRINT 'Table Jadwal_Kosong_Ruangan created successfully.';
END
ELSE
BEGIN
    PRINT 'Table Jadwal_Kosong_Ruangan already exists.';
END;
GO

-- Index untuk performa query
IF NOT EXISTS (SELECT 1 FROM sys.indexes 
               WHERE name = 'IX_JKR_ruangan_tanggal' 
               AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan'))
BEGIN
    PRINT 'Creating index IX_JKR_ruangan_tanggal...';
    
    CREATE NONCLUSTERED INDEX IX_JKR_ruangan_tanggal
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan 
        (id_ruangan ASC, hari_tanggal ASC)
        WITH (
            PAD_INDEX = OFF, 
            FILLFACTOR = 100, 
            SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, 
            STATISTICS_NORECOMPUTE = OFF, 
            ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, 
            ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
    
    PRINT 'Index IX_JKR_ruangan_tanggal created successfully.';
END
ELSE
BEGIN
    PRINT 'Index IX_JKR_ruangan_tanggal already exists.';
END;
GO

-- Index untuk query berdasarkan tanggal
IF NOT EXISTS (SELECT 1 FROM sys.indexes 
               WHERE name = 'IX_JKR_tanggal' 
               AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan'))
BEGIN
    PRINT 'Creating index IX_JKR_tanggal...';
    
    CREATE NONCLUSTERED INDEX IX_JKR_tanggal
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan 
        (hari_tanggal ASC)
        INCLUDE (id_ruangan, id_jadwal)
        WITH (
            PAD_INDEX = OFF, 
            FILLFACTOR = 100, 
            SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, 
            STATISTICS_NORECOMPUTE = OFF, 
            ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, 
            ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
    
    PRINT 'Index IX_JKR_tanggal created successfully.';
END
ELSE
BEGIN
    PRINT 'Index IX_JKR_tanggal already exists.';
END;
GO

/* ==========================================================
   2. TABEL JADWAL_KOSONG_RUANGAN_SESI
   ========================================================== */

-- Tabel detail untuk menyimpan sesi-sesi yang tersedia/kosong
IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi', 'U') IS NULL
BEGIN
    PRINT 'Creating table Jadwal_Kosong_Ruangan_Sesi...';
    
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan_Sesi (
        id_jadwal_kosong_ruangan int          NOT NULL,
        sesi_jam                 nvarchar(30) NOT NULL,
        
        CONSTRAINT PK_Jadwal_Kosong_Ruangan_Sesi 
            PRIMARY KEY (id_jadwal_kosong_ruangan, sesi_jam),
        
        -- Foreign key ke Jadwal_Kosong_Ruangan dengan CASCADE delete
        CONSTRAINT FK_JKRS_JKR FOREIGN KEY (id_jadwal_kosong_ruangan)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan(id_jadwal_kosong_ruangan) 
            ON DELETE CASCADE
    );
    
    PRINT 'Table Jadwal_Kosong_Ruangan_Sesi created successfully.';
END
ELSE
BEGIN
    PRINT 'Table Jadwal_Kosong_Ruangan_Sesi already exists.';
END;
GO

-- Index untuk performa query sesi
IF NOT EXISTS (SELECT 1 FROM sys.indexes 
               WHERE name = 'IX_JKRS_id_sesi' 
               AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi'))
BEGIN
    PRINT 'Creating index IX_JKRS_id_sesi...';
    
    CREATE NONCLUSTERED INDEX IX_JKRS_id_sesi
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan_Sesi 
        (id_jadwal_kosong_ruangan ASC, sesi_jam ASC)
        WITH (
            PAD_INDEX = OFF, 
            FILLFACTOR = 100, 
            SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, 
            STATISTICS_NORECOMPUTE = OFF, 
            ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, 
            ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
    
    PRINT 'Index IX_JKRS_id_sesi created successfully.';
END
ELSE
BEGIN
    PRINT 'Index IX_JKRS_id_sesi already exists.';
END;
GO

/* ==========================================================
   3. CONSTRAINT TAMBAHAN (OPSIONAL)
   ========================================================== */

-- Constraint untuk memastikan tidak ada duplikasi ruangan + tanggal
IF NOT EXISTS (SELECT 1 FROM sys.indexes 
               WHERE name = 'UQ_JKR_ruangan_tanggal' 
               AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan'))
BEGIN
    PRINT 'Creating unique constraint UQ_JKR_ruangan_tanggal...';
    
    CREATE UNIQUE NONCLUSTERED INDEX UQ_JKR_ruangan_tanggal
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Ruangan 
        (id_ruangan ASC, hari_tanggal ASC)
        WHERE id_jadwal IS NULL  -- Hanya untuk entry yang belum terpakai
        WITH (
            PAD_INDEX = OFF, 
            FILLFACTOR = 100, 
            SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, 
            STATISTICS_NORECOMPUTE = OFF, 
            ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, 
            ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
    
    PRINT 'Unique constraint UQ_JKR_ruangan_tanggal created successfully.';
END
ELSE
BEGIN
    PRINT 'Unique constraint UQ_JKR_ruangan_tanggal already exists.';
END;
GO

/* ==========================================================
   4. VIEW HELPER (OPSIONAL)
   ========================================================== */

-- View untuk memudahkan query jadwal kosong ruangan dengan detail
IF OBJECT_ID('dbo.vw_Jadwal_Kosong_Ruangan_Detail', 'V') IS NOT NULL
BEGIN
    DROP VIEW dbo.vw_Jadwal_Kosong_Ruangan_Detail;
END;
GO

PRINT 'Creating view vw_Jadwal_Kosong_Ruangan_Detail...';
GO

CREATE VIEW dbo.vw_Jadwal_Kosong_Ruangan_Detail
AS
SELECT 
    jkr.id_jadwal_kosong_ruangan,
    jkr.id_ruangan,
    r.nama_ruangan,
    jkr.hari_tanggal,
    DATENAME(WEEKDAY, jkr.hari_tanggal) AS hari,
    jkr.id_jadwal,
    jkr.keterangan,
    jkrs.sesi_jam,
    CASE 
        WHEN jkr.id_jadwal IS NULL THEN N'Tersedia'
        ELSE N'Terpakai'
    END AS status_ketersediaan,
    jkr.dibuat_pada
FROM dbo.Jadwal_Kosong_Ruangan jkr
INNER JOIN dbo.Ruangan r ON r.id_ruangan = jkr.id_ruangan
LEFT JOIN dbo.Jadwal_Kosong_Ruangan_Sesi jkrs 
    ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan;
GO

PRINT 'View vw_Jadwal_Kosong_Ruangan_Detail created successfully.';
GO

/* ==========================================================
   5. STORED PROCEDURE HELPER (OPSIONAL)
   ========================================================== */

-- Procedure untuk mendapatkan ruangan kosong pada tanggal dan sesi tertentu
IF OBJECT_ID('dbo.sp_GetRuanganKosong', 'P') IS NOT NULL
BEGIN
    DROP PROCEDURE dbo.sp_GetRuanganKosong;
END;
GO

PRINT 'Creating stored procedure sp_GetRuanganKosong...';
GO

CREATE PROCEDURE dbo.sp_GetRuanganKosong
    @tanggal DATE,
    @sesi_jam NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    
    -- Jika sesi_jam diberikan, cari ruangan dengan sesi spesifik
    IF @sesi_jam IS NOT NULL
    BEGIN
        SELECT 
            jkr.id_jadwal_kosong_ruangan,
            jkr.id_ruangan,
            r.nama_ruangan,
            jkr.hari_tanggal,
            jkrs.sesi_jam,
            jkr.keterangan
        FROM dbo.Jadwal_Kosong_Ruangan jkr
        INNER JOIN dbo.Ruangan r ON r.id_ruangan = jkr.id_ruangan
        INNER JOIN dbo.Jadwal_Kosong_Ruangan_Sesi jkrs 
            ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan
        WHERE jkr.hari_tanggal = @tanggal
          AND jkrs.sesi_jam = @sesi_jam
          AND jkr.id_jadwal IS NULL  -- Hanya ruangan yang belum terpakai
        ORDER BY r.id_ruangan ASC;
    END
    ELSE
    BEGIN
        -- Jika sesi_jam tidak diberikan, cari semua ruangan kosong di tanggal tersebut
        SELECT 
            jkr.id_jadwal_kosong_ruangan,
            jkr.id_ruangan,
            r.nama_ruangan,
            jkr.hari_tanggal,
            jkrs.sesi_jam,
            jkr.keterangan
        FROM dbo.Jadwal_Kosong_Ruangan jkr
        INNER JOIN dbo.Ruangan r ON r.id_ruangan = jkr.id_ruangan
        LEFT JOIN dbo.Jadwal_Kosong_Ruangan_Sesi jkrs 
            ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan
        WHERE jkr.hari_tanggal = @tanggal
          AND jkr.id_jadwal IS NULL  -- Hanya ruangan yang belum terpakai
        ORDER BY r.id_ruangan ASC, jkrs.sesi_jam ASC;
    END
END;
GO

PRINT 'Stored procedure sp_GetRuanganKosong created successfully.';
GO

/* ==========================================================
   6. SAMPLE DATA (OPSIONAL - UNTUK TESTING)
   ========================================================== */

-- Uncomment untuk insert sample data
/*
PRINT 'Inserting sample data...';

DECLARE @id_ruangan_1 INT, @id_ruangan_2 INT;
DECLARE @id_jkr_1 INT, @id_jkr_2 INT;

-- Pastikan ada ruangan di database
SELECT TOP 1 @id_ruangan_1 = id_ruangan FROM dbo.Ruangan ORDER BY id_ruangan;
SELECT @id_ruangan_2 = id_ruangan FROM dbo.Ruangan 
WHERE id_ruangan > @id_ruangan_1 
ORDER BY id_ruangan 
OFFSET 0 ROWS FETCH NEXT 1 ROWS ONLY;

IF @id_ruangan_1 IS NOT NULL
BEGIN
    -- Insert jadwal kosong untuk ruangan 1 pada tanggal tertentu
    INSERT INTO dbo.Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
    VALUES (@id_ruangan_1, '2026-12-14', N'Ruangan tersedia untuk sidang');
    
    SET @id_jkr_1 = SCOPE_IDENTITY();
    
    -- Insert sesi-sesi yang tersedia
    INSERT INTO dbo.Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
    VALUES 
        (@id_jkr_1, N'Sesi 1'),
        (@id_jkr_1, N'Sesi 2'),
        (@id_jkr_1, N'Sesi 3'),
        (@id_jkr_1, N'Sesi 4');
    
    PRINT 'Sample data inserted for ruangan 1.';
END;

IF @id_ruangan_2 IS NOT NULL
BEGIN
    -- Insert jadwal kosong untuk ruangan 2 pada tanggal tertentu
    INSERT INTO dbo.Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
    VALUES (@id_ruangan_2, '2026-12-14', N'Ruangan tersedia siang hari saja');
    
    SET @id_jkr_2 = SCOPE_IDENTITY();
    
    -- Insert sesi-sesi yang tersedia (hanya siang)
    INSERT INTO dbo.Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
    VALUES 
        (@id_jkr_2, N'Sesi 6'),
        (@id_jkr_2, N'Sesi 7'),
        (@id_jkr_2, N'Sesi 8'),
        (@id_jkr_2, N'Sesi 9');
    
    PRINT 'Sample data inserted for ruangan 2.';
END;

PRINT 'Sample data insertion completed.';
*/

/* ==========================================================
   7. VERIFICATION
   ========================================================== */

PRINT '';
PRINT '==========================================================';
PRINT 'VERIFICATION - Checking created objects...';
PRINT '==========================================================';

-- Check tables
IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan', 'U') IS NOT NULL
    PRINT '✓ Table Jadwal_Kosong_Ruangan exists';
ELSE
    PRINT '✗ Table Jadwal_Kosong_Ruangan NOT found';

IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi', 'U') IS NOT NULL
    PRINT '✓ Table Jadwal_Kosong_Ruangan_Sesi exists';
ELSE
    PRINT '✗ Table Jadwal_Kosong_Ruangan_Sesi NOT found';

-- Check view
IF OBJECT_ID('dbo.vw_Jadwal_Kosong_Ruangan_Detail', 'V') IS NOT NULL
    PRINT '✓ View vw_Jadwal_Kosong_Ruangan_Detail exists';
ELSE
    PRINT '✗ View vw_Jadwal_Kosong_Ruangan_Detail NOT found';

-- Check stored procedure
IF OBJECT_ID('dbo.sp_GetRuanganKosong', 'P') IS NOT NULL
    PRINT '✓ Stored Procedure sp_GetRuanganKosong exists';
ELSE
    PRINT '✗ Stored Procedure sp_GetRuanganKosong NOT found';

-- Check foreign keys
SELECT 
    fk.name AS foreign_key_name,
    OBJECT_NAME(fk.parent_object_id) AS table_name,
    OBJECT_NAME(fk.referenced_object_id) AS referenced_table
FROM sys.foreign_keys fk
WHERE OBJECT_NAME(fk.parent_object_id) IN ('Jadwal_Kosong_Ruangan', 'Jadwal_Kosong_Ruangan_Sesi')
ORDER BY table_name, foreign_key_name;

PRINT '';
PRINT '==========================================================';
PRINT 'Migration completed successfully!';
PRINT '==========================================================';
GO
