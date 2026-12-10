-- =============================================
-- Migration: Menambahkan kolom tanggal_status_update
-- untuk tracking kapan terakhir status dokumen diupdate
-- Tujuan: Mencegah approve/reject berulang kali sampai mahasiswa upload ulang
-- =============================================

USE [RSI_PENJADWALAN_TA];
GO

-- Check if columns exist before adding them
-- Kolom untuk Dokumen_Pendaftaran_Sempro
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Dokumen_Pendaftaran_Sempro') 
    AND name = 'tanggal_status_update'
)
BEGIN
    ALTER TABLE dbo.Dokumen_Pendaftaran_Sempro
    ADD tanggal_status_update DATETIME NULL;
    
    PRINT 'Column tanggal_status_update added to Dokumen_Pendaftaran_Sempro';
END
ELSE
BEGIN
    PRINT 'Column tanggal_status_update already exists in Dokumen_Pendaftaran_Sempro';
END
GO

-- Kolom untuk Dokumen_Pendaftaran_SidangTA
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Dokumen_Pendaftaran_SidangTA') 
    AND name = 'tanggal_status_update'
)
BEGIN
    ALTER TABLE dbo.Dokumen_Pendaftaran_SidangTA
    ADD tanggal_status_update DATETIME NULL;
    
    PRINT 'Column tanggal_status_update added to Dokumen_Pendaftaran_SidangTA';
END
ELSE
BEGIN
    PRINT 'Column tanggal_status_update already exists in Dokumen_Pendaftaran_SidangTA';
END
GO

-- Kolom untuk Rekognisi
IF NOT EXISTS (
    SELECT 1 FROM sys.columns 
    WHERE object_id = OBJECT_ID('dbo.Rekognisi') 
    AND name = 'tanggal_status_update'
)
BEGIN
    ALTER TABLE dbo.Rekognisi
    ADD tanggal_status_update DATETIME NULL;
    
    PRINT 'Column tanggal_status_update added to Rekognisi';
END
ELSE
BEGIN
    PRINT 'Column tanggal_status_update already exists in Rekognisi';
END
GO

-- Initialize tanggal_status_update for existing approved/rejected documents
-- Set to tanggal_upload for consistency
UPDATE dbo.Dokumen_Pendaftaran_Sempro
SET tanggal_status_update = tanggal_upload
WHERE [status] IN ('approve', 'reject') 
  AND tanggal_status_update IS NULL;

UPDATE dbo.Dokumen_Pendaftaran_SidangTA
SET tanggal_status_update = tanggal_upload
WHERE [status] IN ('approve', 'reject') 
  AND tanggal_status_update IS NULL;

UPDATE dbo.Rekognisi
SET tanggal_status_update = tanggal_upload
WHERE [status] IN ('approve', 'reject') 
  AND tanggal_status_update IS NULL;

PRINT 'Migration completed: tanggal_status_update columns added to all document tables';
GO
