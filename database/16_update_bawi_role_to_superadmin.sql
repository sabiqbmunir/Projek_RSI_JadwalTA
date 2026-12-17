/* =====================================================================
   16_UPDATE_BAWI_ROLE_TO_SUPERADMIN.SQL
   
   Mengubah role Dr.bawi dari 'Admin' menjadi 'SuperAdmin' di tabel Admin_Dosen_TA.
   
   Alasan:
   - Meskipun backend otomatis mengkonversi role menjadi 'SuperAdmin' saat login,
   - Lebih jelas jika di database juga tertulis 'SuperAdmin'
   
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
GO

PRINT '========================================';
PRINT 'UPDATE BAWI ROLE TO SUPERADMIN';
PRINT 'Started at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
PRINT '';

BEGIN TRANSACTION UpdateBawiRole;

DECLARE @email NVARCHAR(100) = N'admin.bawi@gmail.com';
DECLARE @id_admin INT;

/* ---------------------------------------------------------------------
   STEP 1: Cek apakah akun ada
   --------------------------------------------------------------------- */
PRINT '[1/3] Checking if admin account exists...';

SELECT @id_admin = id_admin 
FROM dbo.Admin_Dosen_TA 
WHERE email = @email;

IF @id_admin IS NULL
BEGIN
    PRINT '   ❌ Akun admin dengan email admin.bawi@gmail.com tidak ditemukan';
    PRINT '';
    PRINT '💡 Pastikan sudah menjalankan script 15_promote_bawi_to_admin.sql terlebih dahulu';
    ROLLBACK TRANSACTION UpdateBawiRole;
    RETURN;
END;

PRINT '   ✓ Akun ditemukan dengan id_admin = ' + CAST(@id_admin AS VARCHAR);

/* ---------------------------------------------------------------------
   STEP 2: Lihat role saat ini
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[2/3] Current role:';

SELECT 
    id_admin,
    nama,
    email,
    [role] AS [Current Role]
FROM dbo.Admin_Dosen_TA
WHERE id_admin = @id_admin;

/* ---------------------------------------------------------------------
   STEP 3: Update role menjadi SuperAdmin
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[3/3] Updating role to SuperAdmin...';

UPDATE dbo.Admin_Dosen_TA
SET [role] = N'SuperAdmin'
WHERE id_admin = @id_admin;

PRINT '   ✓ Role berhasil diupdate';

/* ---------------------------------------------------------------------
   LOG AUDIT
   --------------------------------------------------------------------- */
INSERT INTO dbo.Log_audit (
    user_email, 
    jenis_aksi, 
    tabel_target, 
    id_target, 
    old_values, 
    new_values, 
    alamat_ip
)
VALUES (
    'system',
    'ROLE_CHANGED',
    'Admin_Dosen_TA',
    CAST(@id_admin AS NVARCHAR(50)),
    '{"role": "Admin"}',
    '{"role": "SuperAdmin"}',
    '127.0.0.1'
);

/* ---------------------------------------------------------------------
   VERIFICATION
   --------------------------------------------------------------------- */
PRINT '';
PRINT 'Verification - New Role:';

SELECT 
    id_admin AS [ID Admin],
    nama AS [Nama],
    email AS [Email],
    [role] AS [New Role],
    '✅ UPDATED' AS [Status]
FROM dbo.Admin_Dosen_TA
WHERE id_admin = @id_admin;

PRINT '';
PRINT '========================================';
PRINT '✅ SUCCESS! ROLE UPDATED TO SUPERADMIN';
PRINT '========================================';
PRINT '';
PRINT '📋 INFORMASI:';
PRINT '   Email    : admin.bawi@gmail.com';
PRINT '   Password : password123';
PRINT '   Role     : SuperAdmin (Updated!)';
PRINT '   ID Admin : ' + CAST(@id_admin AS VARCHAR);
PRINT '';
PRINT '📝 CATATAN:';
PRINT '   - Role di database sekarang: SuperAdmin';
PRINT '   - Login tetap menggunakan normalized_role dari backend';
PRINT '   - Tidak ada perubahan fungsional, hanya label di database';
PRINT '';

COMMIT TRANSACTION UpdateBawiRole;
GO

PRINT '========================================';
PRINT 'Finished at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
GO
