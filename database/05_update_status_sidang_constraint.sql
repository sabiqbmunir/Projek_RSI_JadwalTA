USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;

IF OBJECT_ID('dbo.Status_Sidang', 'U') IS NOT NULL
BEGIN
    IF OBJECT_ID('dbo.CK_Status_Sidang_Status', 'C') IS NOT NULL
        ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT CK_Status_Sidang_Status;

    IF OBJECT_ID('dbo.DF_Status_Sidang_Status', 'D') IS NOT NULL
        ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT DF_Status_Sidang_Status;

    ALTER TABLE dbo.Status_Sidang
        ALTER COLUMN [status] NVARCHAR(50) NOT NULL;

    ALTER TABLE dbo.Status_Sidang
        ADD CONSTRAINT DF_Status_Sidang_Status DEFAULT (N'Belum Mengikuti Sidang') FOR [status];

    -- Pastikan setiap Mahasiswa memiliki baris Sempro dan Sidang TA di Status_Sidang
    INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
    SELECT m.nim, js.jenis_sidang, N'Belum Mengikuti Sidang'
    FROM dbo.Mahasiswa m
    CROSS JOIN (VALUES (N'Sempro'), (N'Sidang TA')) AS js(jenis_sidang)
    WHERE NOT EXISTS (
        SELECT 1
        FROM dbo.Status_Sidang ss
        WHERE ss.nim = m.nim AND ss.jenis_sidang = js.jenis_sidang
    );

    -- Migrasikan nilai status sesuai aturan Berkas_Pendaftaran dan pertahankan hasil Lulus/Tidak Lulus
    UPDATE ss
    SET
        ss.[status] = CASE
            WHEN ss.[status] IN (N'Lulus', N'Lulus Sidang Sempro', N'Lulus Sidang Akhir')
                THEN CASE WHEN ss.jenis_sidang = N'Sempro' THEN N'Lulus Sidang Sempro' ELSE N'Lulus Sidang Akhir' END
            WHEN ss.[status] IN (N'Tidak Lulus', N'Tidak Lulus Sidang Sempro', N'Tidak Lulus Sidang Akhir')
                THEN CASE WHEN ss.jenis_sidang = N'Sempro' THEN N'Tidak Lulus Sidang Sempro' ELSE N'Tidak Lulus Sidang Akhir' END
            ELSE
                CASE
                    WHEN EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran bp
                        WHERE bp.nim = ss.nim
                          AND bp.jenis_sidang = ss.jenis_sidang
                          AND LOWER(ISNULL(bp.[status], '')) = 'approve'
                    )
                    THEN CASE WHEN ss.jenis_sidang = N'Sempro' THEN N'Sedang Mengikuti Sempro' ELSE N'Sedang Mengikuti Sidang Akhir' END
                    ELSE N'Belum Mengikuti Sidang'
                END
        END,
        ss.tanggal_diperbarui = SYSDATETIME()
    FROM dbo.Status_Sidang ss;

    ALTER TABLE dbo.Status_Sidang
        ADD CONSTRAINT CK_Status_Sidang_Status CHECK (
            [status] IN (
                N'Belum Mengikuti Sidang',
                N'Sedang Mengikuti Sempro',
                N'Sedang Mengikuti Sidang Akhir',
                N'Lulus Sidang Sempro',
                N'Tidak Lulus Sidang Sempro',
                N'Lulus Sidang Akhir',
                N'Tidak Lulus Sidang Akhir'
            )
        );
END
GO
