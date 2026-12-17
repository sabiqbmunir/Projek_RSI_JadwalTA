/* =====================================================================
   15_ADD_SUPER_ADMIN_BAWI.SQL
   
   Menambahkan bawi@gmail.com sebagai SuperAdmin di tabel Admin_Dosen_TA.
   
   Langkah:
   1. Cek apakah email sudah ada di sistem
   2. Insert ke tabel Admin_Dosen_TA
   3. Verifikasi hasil
   
   Password default: password123
   Hash bcrypt: $2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm
   
   Cara menjalankan:
     node backend/scripts/run-sql-file.js database/15_add_super_admin_bawi.sql
   
   Atau di SSMS/DBeaver:
     - Buka file ini
     - Pastikan database [Penjadwalan Tugas Akhir] sudah dipilih
     - Execute
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

PRINT '========================================';
PRINT 'ADD SUPER ADMIN: bawi@gmail.com';
PRINT 'Started at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
PRINT '';

BEGIN TRANSACTION AddSuperAdminBawi;
GO

DECLARE @pw_hash NVARCHAR(255) = N'$2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm'; -- password123
DECLARE @email NVARCHAR(100) = N'bawi@gmail.com';
DECLARE @id_admin INT;

/* ---------------------------------------------------------------------
   STEP 1: Cek apakah email sudah terdaftar di sistem
   --------------------------------------------------------------------- */
PRINT '[1/3] Checking if email already exists...';

IF EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @email)
BEGIN
    PRINT '   ⚠️ Email bawi@gmail.com sudah terdaftar di Admin_Dosen_TA';
    SELECT 
        id_admin,
        nama,
        email,
        role,
        'ALREADY_EXISTS' AS [Status]
    FROM dbo.Admin_Dosen_TA 
    WHERE email = @email;
    
    ROLLBACK TRANSACTION AddSuperAdminBawi;
    PRINT '';
    PRINT '❌ Script dihentikan: Email sudah ada';
    RETURN;
END;

IF EXISTS (SELECT 1 FROM dbo.Dosen WHERE email = @email)
BEGIN
    PRINT '   ⚠️ Email bawi@gmail.com sudah terdaftar sebagai Dosen';
    SELECT 
        nip,
        nama,
        email,
        role,
        'ALREADY_EXISTS_AS_DOSEN' AS [Status]
    FROM dbo.Dosen 
    WHERE email = @email;
    
    ROLLBACK TRANSACTION AddSuperAdminBawi;
    PRINT '';
    PRINT '❌ Script dihentikan: Email sudah digunakan oleh Dosen';
    RETURN;
END;

IF EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE email = @email)
BEGIN
    PRINT '   ⚠️ Email bawi@gmail.com sudah terdaftar sebagai Mahasiswa';
    SELECT 
        nim,
        nama,
        email,
        role,
        'ALREADY_EXISTS_AS_MAHASISWA' AS [Status]
    FROM dbo.Mahasiswa 
    WHERE email = @email;
    
    ROLLBACK TRANSACTION AddSuperAdminBawi;
    PRINT '';
    PRINT '❌ Script dihentikan: Email sudah digunakan oleh Mahasiswa';
    RETURN;
END;

PRINT '   ✓ Email bawi@gmail.com belum terdaftar, aman untuk digunakan';

/* ---------------------------------------------------------------------
   STEP 2: Insert ke tabel Admin_Dosen_TA
   --------------------------------------------------------------------- */
PRINT '[2/3] Inserting to Admin_Dosen_TA...';

INSERT INTO dbo.Admin_Dosen_TA (nama, email, [password], [role])
VALUES (
    N'Bawi',                     -- Nama admin
    @email,                      -- Email: bawi@gmail.com
    @pw_hash,                    -- Password: password123
    N'Admin'                     -- Role: Admin (akan jadi SuperAdmin saat login)
);

SET @id_admin = SCOPE_IDENTITY();

PRINT '   ✓ Super Admin berhasil dibuat dengan id_admin = ' + CAST(@id_admin AS VARCHAR);

/* ---------------------------------------------------------------------
   STEP 3: Log audit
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
    'ADMIN_CREATED',
    'Admin_Dosen_TA',
    CAST(@id_admin AS NVARCHAR(50)),
    NULL,
    (SELECT @id_admin AS id_admin, N'Bawi' AS nama, @email AS email, N'Admin' AS role FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
    '127.0.0.1'
);

PRINT '   ✓ Audit log berhasil dicatat';

/* ---------------------------------------------------------------------
   VERIFICATION
   --------------------------------------------------------------------- */
PRINT '';
PRINT '[3/3] Verification...';
PRINT '';

SELECT 
    id_admin AS [ID Admin],
    nama AS [Nama],
    email AS [Email],
    role AS [Role],
    'SuperAdmin' AS [Normalized Role],
    '✅ BERHASIL DIBUAT' AS [Status]
FROM dbo.Admin_Dosen_TA
WHERE id_admin = @id_admin;

PRINT '';
PRINT '========================================';
PRINT '✅ SUCCESS!';
PRINT '========================================';
PRINT '';
PRINT '📋 INFORMASI AKUN:';
PRINT '   Email    : bawi@gmail.com';
PRINT '   Password : password123';
PRINT '   Role     : SuperAdmin';
PRINT '   ID Admin : ' + CAST(@id_admin AS VARCHAR);
PRINT '';
PRINT '🔐 CARA LOGIN:';
PRINT '   1. Buka halaman login aplikasi';
PRINT '   2. Masukkan email: bawi@gmail.com';
PRINT '   3. Masukkan password: password123';
PRINT '   4. Klik Login';
PRINT '';
PRINT '⚠️ PENTING:';
PRINT '   - Segera ganti password setelah login pertama kali';
PRINT '   - Password saat ini: password123 (hash bcrypt cost 12)';
PRINT '   - Role: SuperAdmin memiliki akses penuh ke seluruh fitur';
PRINT '';
PRINT '📝 CATATAN:';
PRINT '   - Akun ini TIDAK terhubung ke NIP dosen (tidak ada di tabel Menjabat)';
PRINT '   - Jika ingin menghubungkan ke dosen tertentu, jalankan:';
PRINT '     INSERT INTO Menjabat (id_admin, nip) VALUES (' + CAST(@id_admin AS VARCHAR) + ', ''<NIP_DOSEN>'');';
PRINT '';

COMMIT TRANSACTION AddSuperAdminBawi;
GO

PRINT '========================================';
PRINT 'Finished at: ' + CONVERT(VARCHAR, GETDATE(), 120);
PRINT '========================================';
GO
