/* =====================================================================
   VERIFY_BAWI_ACCOUNTS.SQL
   
   Memverifikasi 2 akun Dr.bawi:
   1. Akun Dosen (bawi@gmail.com)
   2. Akun SuperAdmin (admin.bawi@gmail.com)
   
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO

PRINT '========================================';
PRINT 'VERIFIKASI AKUN DR.BAWI';
PRINT '========================================';
PRINT '';

/* ---------------------------------------------------------------------
   AKUN 1: DOSEN (bawi@gmail.com)
   --------------------------------------------------------------------- */
PRINT '📌 AKUN 1: DOSEN';
PRINT '================';

SELECT 
    'AKUN DOSEN' AS [Tipe Akun],
    nip AS [ID],
    nama AS [Nama],
    email AS [Email Login],
    role AS [Role],
    'Dashboard Dosen' AS [Dashboard],
    'Menu: Jadwal TA, Mahasiswa Bimbingan, Input Nilai (terbatas)' AS [Akses]
FROM Dosen 
WHERE email = 'bawi@gmail.com';

PRINT '';

/* ---------------------------------------------------------------------
   AKUN 2: SUPER ADMIN (admin.bawi@gmail.com)
   --------------------------------------------------------------------- */
PRINT '👑 AKUN 2: SUPER ADMIN';
PRINT '======================';

SELECT 
    'AKUN SUPER ADMIN' AS [Tipe Akun],
    CAST(a.id_admin AS VARCHAR) AS [ID],
    a.nama AS [Nama],
    a.email AS [Email Login],
    a.role AS [Role],
    'Dashboard SuperAdmin' AS [Dashboard],
    'Menu: Generate Jadwal, Kelola User, Semua Fitur' AS [Akses],
    m.nip AS [NIP Terhubung]
FROM Admin_Dosen_TA a
LEFT JOIN Menjabat m ON m.id_admin = a.id_admin
WHERE a.email = 'admin.bawi@gmail.com';

PRINT '';
PRINT '========================================';
PRINT 'KESIMPULAN';
PRINT '========================================';
PRINT '';
PRINT '✅ Dr.bawi memiliki 2 akun berbeda:';
PRINT '';
PRINT '1️⃣  AKUN DOSEN:';
PRINT '   Email    : bawi@gmail.com';
PRINT '   Password : (password lama)';
PRINT '   Role     : Dosen Pembimbing (Admin)';
PRINT '   Menu     : Terbatas (hanya mahasiswa bimbingan)';
PRINT '';
PRINT '2️⃣  AKUN SUPER ADMIN:';
PRINT '   Email    : admin.bawi@gmail.com';
PRINT '   Password : password123';
PRINT '   Role     : SuperAdmin';
PRINT '   Menu     : Akses Penuh (Generate Jadwal, dll)';
PRINT '';
PRINT '⚠️  CARA MENGGUNAKAN:';
PRINT '';
PRINT '   Untuk akses fitur SuperAdmin:';
PRINT '   1. LOGOUT dari akun bawi@gmail.com';
PRINT '   2. LOGIN dengan admin.bawi@gmail.com';
PRINT '   3. Password: password123';
PRINT '';
GO
