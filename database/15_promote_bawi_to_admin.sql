/* =====================================================================
   15_PROMOTE_BAWI_TO_ADMIN.SQL
   
   Menjadikan Dr.bawi (NIP: 90992102999, email: bawi@gmail.com) 
   sebagai SuperAdmin dengan membuat akun admin yang terhubung.
   
   Strategi:
   - Dosen tetap ada (bawi@gmail.com sebagai dosen)
   - Buat akun admin baru dengan email berbeda (admin.bawi@gmail.com)
   - Hubungkan admin dengan dosen via tabel Menjabat
   - Dr.bawi bisa login sebagai Dosen atau Admin (2 akun berbeda)
   
   Password default untuk akun admin: password123
   
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

PRINT '========================================';
PRINT 'PROMOTE DR.BAWI TO SUPER ADMIN';
PRINT 'Started at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
PRINT '';

BEGIN TRANSACTION PromoteBawiToAdmin;
GO

DECLARE @pw_hash NVARCHAR(255) = N'$2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm'; -- password123
DECLARE @nip VARCHAR(25) = '90992102999';
DECLARE @email_admin NVARCHAR(100) = N'admin.bawi@gmail.com';  -- Email baru untuk login sebagai admin
DECLARE @id_admin INT;

/* ---------------------------------------------------------------------
   STEP 1: Verifikasi dosen exists
   --------------------------------------------------------------------- */
PRINT '[1/4] Verifying dosen exists...';

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = @nip)
BEGIN
    PRINT '   ❌ Dosen dengan NIP 90992102999 tidak ditemukan';
    ROLLBACK TRANSACTION PromoteBawiToAdmin;
    RETURN;
END;

SELECT 
    nip,
    nama,
    email,
    role
FROM dbo.Dosen 
WHERE nip = @nip;

PRINT '   ✓ Dosen ditemukan';

/* ---------------------------------------------------------------------
   STEP 2: Cek apakah sudah punya akun admin
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[2/4] Checking if already has admin account...';

IF EXISTS (
    SELECT 1 
    FROM dbo.Admin_Dosen_TA a
    JOIN dbo.Menjabat m ON m.id_admin = a.id_admin
    WHERE m.nip = @nip
)
BEGIN
    PRINT '   ⚠️ Dr.bawi sudah memiliki akun admin';
    
    SELECT 
        a.id_admin,
        a.nama,
        a.email,
        a.role,
        m.nip,
        d.nama AS nama_dosen
    FROM dbo.Admin_Dosen_TA a
    JOIN dbo.Menjabat m ON m.id_admin = a.id_admin
    JOIN dbo.Dosen d ON d.nip = m.nip
    WHERE m.nip = @nip;
    
    ROLLBACK TRANSACTION PromoteBawiToAdmin;
    PRINT '';
    PRINT '❌ Script dihentikan: Akun admin sudah ada';
    RETURN;
END;

PRINT '   ✓ Belum punya akun admin, akan dibuat';

/* ---------------------------------------------------------------------
   STEP 3: Buat akun Admin_Dosen_TA
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[3/4] Creating admin account...';

-- Cek email admin belum dipakai
IF EXISTS (
    SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @email_admin
    UNION ALL
    SELECT 1 FROM dbo.Dosen WHERE email = @email_admin
    UNION ALL
    SELECT 1 FROM dbo.Mahasiswa WHERE email = @email_admin
)
BEGIN
    PRINT '   ⚠️ Email admin.bawi@gmail.com sudah digunakan';
    PRINT '   💡 Gunakan email lain atau hapus akun yang ada dulu';
    ROLLBACK TRANSACTION PromoteBawiToAdmin;
    RETURN;
END;

-- Insert admin
INSERT INTO dbo.Admin_Dosen_TA (nama, email, [password], [role])
VALUES (
    N'Dr.bawi (Admin)',          -- Nama admin
    @email_admin,                -- Email: admin.bawi@gmail.com
    @pw_hash,                    -- Password: password123
    N'Admin'                     -- Role: Admin
);

SET @id_admin = SCOPE_IDENTITY();
PRINT '   ✓ Akun admin berhasil dibuat dengan id_admin = ' + CAST(@id_admin AS VARCHAR);

-- Hubungkan admin dengan dosen
INSERT INTO dbo.Menjabat (id_admin, nip)
VALUES (@id_admin, @nip);

PRINT '   ✓ Admin berhasil dihubungkan dengan dosen (NIP: ' + @nip + ')';

/* ---------------------------------------------------------------------
   STEP 4: Log audit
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
    'ADMIN_PROMOTED',
    'Admin_Dosen_TA',
    CAST(@id_admin AS NVARCHAR(50)),
    NULL,
    (SELECT @id_admin AS id_admin, N'Dr.bawi (Admin)' AS nama, @email_admin AS email, @nip AS nip FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
    '127.0.0.1'
);

PRINT '   ✓ Audit log berhasil dicatat';

/* ---------------------------------------------------------------------
   VERIFICATION
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[4/4] Verification...';
PRINT '';

SELECT 
    a.id_admin AS [ID Admin],
    a.nama AS [Nama Admin],
    a.email AS [Email Admin],
    a.role AS [Role],
    m.nip AS [NIP],
    d.nama AS [Nama Dosen],
    d.email AS [Email Dosen],
    'SuperAdmin' AS [Normalized Role],
    '✅ BERHASIL' AS [Status]
FROM dbo.Admin_Dosen_TA a
JOIN dbo.Menjabat m ON m.id_admin = a.id_admin
JOIN dbo.Dosen d ON d.nip = m.nip
WHERE a.id_admin = @id_admin;

PRINT '';
PRINT '========================================';
PRINT '✅ SUCCESS! DR.BAWI PROMOTED TO ADMIN';
PRINT '========================================';
PRINT '';
PRINT '📋 INFORMASI AKUN:';
PRINT '';
PRINT '🎓 AKUN DOSEN (sudah ada):';
PRINT '   Email    : bawi@gmail.com';
PRINT '   Password : (password lama dosen)';
PRINT '   Role     : Dosen (Admin)';
PRINT '   NIP      : 90992102999';
PRINT '';
PRINT '👑 AKUN SUPER ADMIN (baru dibuat):';
PRINT '   Email    : admin.bawi@gmail.com';
PRINT '   Password : password123';
PRINT '   Role     : SuperAdmin';
PRINT '   ID Admin : ' + CAST(@id_admin AS VARCHAR);
PRINT '   NIP      : 90992102999 (terhubung via Menjabat)';
PRINT '';
PRINT '🔐 CARA LOGIN:';
PRINT '';
PRINT '   Login sebagai DOSEN:';
PRINT '   • Email: bawi@gmail.com';
PRINT '   • Password: (password lama)';
PRINT '   → Akses: Dashboard Dosen, Input Nilai Mahasiswa Bimbingan, dll';
PRINT '';
PRINT '   Login sebagai SUPER ADMIN:';
PRINT '   • Email: admin.bawi@gmail.com';
PRINT '   • Password: password123';
PRINT '   → Akses: Semua Fitur (Generate Jadwal, Kelola User, dll)';
PRINT '';
PRINT '⚠️ PENTING:';
PRINT '   - Dr.bawi sekarang punya 2 akun dengan 2 email berbeda';
PRINT '   - Segera ganti password akun admin setelah login pertama kali';
PRINT '   - Akun admin terhubung ke NIP dosen, bisa akses data dosen';
PRINT '';

COMMIT TRANSACTION PromoteBawiToAdmin;
GO

PRINT '========================================';
PRINT 'Finished at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
GO
