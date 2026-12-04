/* =====================================================================
   SETUP LENGKAP DATABASE [Penjadwalan Tugas Akhir] 
   ---------------------------------------------------------------------
   Perbaikan & kelengkapan terhadap skrip DDL sebelumnya:
     1. Otomatis membuat database [Penjadwalan Tugas Akhir] jika belum ada.
     2. Memperbaiki seluruh nama database tanpa kurung siku pada
        CREATE NONCLUSTERED INDEX menjadi [Penjadwalan Tugas Akhir].dbo....
     3. Memperbaiki spasi berlebih pada filegroup [PRIMARY ] -> [PRIMARY].
     4. Menghilangkan COLLATE eksplisit agar selaras dengan collation SQL
        Server lokal (mencegah error collation conflict saat query).
     5. Memperbaiki kolom Status_Sidang.[status] (NVARCHAR(50) & default
        N'Belum Mengikuti Sidang' agar konsisten dengan CK_Status_Sidang_Status).
     6. Menambahkan tabel dbo.Topik_Skripsi (dipakai oleh jadwal.repository.js).
     7. Menambahkan view dbo.vw_Dosen_JumlahBimbingan (dipakai oleh
        auth.repository.js & user.repository.js).
     8. Menambahkan Triggers Audit (Log_audit append-only) & Stored
        Procedures (sp_registrasi_mahasiswa, sp_registrasi_dosen,
        sp_catat_login_audit).
     9. Menambahkan Seed Data akun awal (Admin, Dosen, Mahasiswa) yang
        sudah disesuaikan dengan skema baru (termasuk tabel Menjabat &
        nilai CK_DosenKepakaran).

   Password default seluruh akun demo pada skrip ini:
     password123
   Hash Bcrypt (Cost 12):
     $2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm
   ===================================================================== */

IF DB_ID(N'Penjadwalan Tugas Akhir') IS NULL
BEGIN
    CREATE DATABASE [Penjadwalan Tugas Akhir];
END;
GO

USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;
GO

/* ==========================================================
   1. TABEL UTAMA (21 TABEL)
   ========================================================== */

-- 1.1 Admin_Dosen_TA
IF OBJECT_ID('dbo.Admin_Dosen_TA', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Admin_Dosen_TA (
        id_admin int IDENTITY(1, 1) NOT NULL,
        nama     nvarchar(100) NOT NULL,
        email    nvarchar(100) NOT NULL,
        password nvarchar(255) NOT NULL,
        [role]   nvarchar(30)  NOT NULL CONSTRAINT DF_Admin_Dosen_TA_role DEFAULT N'Admin',
        CONSTRAINT PK_Admin_Dosen_TA PRIMARY KEY (id_admin),
        CONSTRAINT UQ_Admin_email UNIQUE (email)
    );
END;
GO

-- 1.2 Dosen
IF OBJECT_ID('dbo.Dosen', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Dosen (
        nip      varchar(25)   NOT NULL,
        nama     nvarchar(100) NOT NULL,
        email    nvarchar(100) NOT NULL,
        password nvarchar(255) NOT NULL,
        [role]   nvarchar(30)  NOT NULL CONSTRAINT DF_Dosen_role DEFAULT N'Dosen',
        CONSTRAINT PK_Dosen PRIMARY KEY (nip),
        CONSTRAINT UQ_Dosen_email UNIQUE (email)
    );
END;
GO

-- 1.3 Log_audit
IF OBJECT_ID('dbo.Log_audit', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Log_audit (
        log_id       uniqueidentifier NOT NULL CONSTRAINT DF_Log_audit_id DEFAULT NEWID(),
        user_email   nvarchar(150)    NOT NULL,
        jenis_aksi   nvarchar(50)     NOT NULL,
        tabel_target nvarchar(50)     NULL,
        id_target    nvarchar(50)     NULL,
        old_values   nvarchar(MAX)    NULL,
        new_values   nvarchar(MAX)    NULL,
        alamat_ip    nvarchar(45)     NOT NULL,
        waktu_dibuat datetime2        NOT NULL CONSTRAINT DF_Log_audit_waktu DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Log_audit PRIMARY KEY (log_id)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_email' AND object_id = OBJECT_ID('dbo.Log_audit'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Log_audit_email
        ON [Penjadwalan Tugas Akhir].dbo.Log_audit (user_email ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_waktu' AND object_id = OBJECT_ID('dbo.Log_audit'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Log_audit_waktu
        ON [Penjadwalan Tugas Akhir].dbo.Log_audit (waktu_dibuat DESC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.4 Mahasiswa
IF OBJECT_ID('dbo.Mahasiswa', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Mahasiswa (
        nim         varchar(15)   NOT NULL,
        nama        nvarchar(100) NOT NULL,
        email       nvarchar(100) NOT NULL,
        password    nvarchar(255) NOT NULL,
        prodi       nvarchar(100) NOT NULL,
        tahun_masuk smallint      NOT NULL,
        judul       nvarchar(300) NULL,
        [role]      nvarchar(30)  NOT NULL CONSTRAINT DF_Mahasiswa_role DEFAULT N'Mahasiswa',
        CONSTRAINT PK_Mahasiswa PRIMARY KEY (nim),
        CONSTRAINT UQ_Mahasiswa_email UNIQUE (email)
    );
END;
GO

IF OBJECT_ID('dbo.CK_Mahasiswa_tahun', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Mahasiswa WITH NOCHECK
        ADD CONSTRAINT CK_Mahasiswa_tahun CHECK ([tahun_masuk] >= 2000 AND [tahun_masuk] <= 2100);
END;
GO

-- 1.5 Password_Reset_Tokens
IF OBJECT_ID('dbo.Password_Reset_Tokens', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Password_Reset_Tokens (
        id           int IDENTITY(1, 1) NOT NULL,
        email        nvarchar(100)      NOT NULL,
        token        nvarchar(128)      NOT NULL,
        confirmed    bit                NOT NULL CONSTRAINT DF_PRT_confirmed DEFAULT 0,
        used         bit                NOT NULL CONSTRAINT DF_PRT_used DEFAULT 0,
        expires_at   datetime2          NOT NULL,
        confirmed_at datetime2          NULL,
        used_at      datetime2          NULL,
        created_at   datetime2          NOT NULL CONSTRAINT DF_PRT_created DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_Password_Reset_Tokens PRIMARY KEY (id),
        CONSTRAINT UQ_Password_Reset_Tokens_token UNIQUE (token)
    );
END;
GO

-- 1.6 Ruangan
IF OBJECT_ID('dbo.Ruangan', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Ruangan (
        id_ruangan   int IDENTITY(1, 1) NOT NULL,
        nama_ruangan nvarchar(100)      NOT NULL,
        hari         nvarchar(10)       NULL,
        jam          time(0)            NULL,
        CONSTRAINT PK_Ruangan PRIMARY KEY (id_ruangan)
    );
END;
GO

IF OBJECT_ID('dbo.CK_Ruangan_hari', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Ruangan WITH NOCHECK
        ADD CONSTRAINT CK_Ruangan_hari CHECK (
            [hari] IS NULL OR [hari] IN (N'Senin', N'Selasa', N'Rabu', N'Kamis', N'Jumat', N'Sabtu', N'Minggu')
        );
END;
GO

-- 1.7 Berkas_Pendaftaran
IF OBJECT_ID('dbo.Berkas_Pendaftaran', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Berkas_Pendaftaran (
        id_berkas    int IDENTITY(1, 1) NOT NULL,
        nim          varchar(15)        NOT NULL,
        jenis_sidang nvarchar(20)       NOT NULL,
        [status]     varchar(10)        NULL,
        CONSTRAINT PK_Berkas_Pendaftaran PRIMARY KEY (id_berkas),
        CONSTRAINT FK_Berkas_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID('dbo.CK_Berkas_status', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Berkas_Pendaftaran WITH NOCHECK
        ADD CONSTRAINT CK_Berkas_status CHECK ([status] = 'reject' OR [status] = 'approve');
END;
GO

IF OBJECT_ID('dbo.CK_Berkas_jenis', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Berkas_Pendaftaran WITH NOCHECK
        ADD CONSTRAINT CK_Berkas_jenis CHECK ([jenis_sidang] = N'Sidang TA' OR [jenis_sidang] = N'Sempro');
END;
GO

-- 1.8 Dokumen_Pendaftaran
IF OBJECT_ID('dbo.Dokumen_Pendaftaran', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Dokumen_Pendaftaran (
        id_dokumen     int IDENTITY(1, 1) NOT NULL,
        id_berkas      int                NOT NULL,
        jenis_dokumen  nvarchar(50)       NOT NULL,
        nama_file      nvarchar(255)      NOT NULL,
        lokasi_file    nvarchar(500)      NOT NULL,
        ekstensi_file  varchar(10)        NOT NULL,
        ukuran_file    bigint             NOT NULL,
        tanggal_upload datetime2(0)       NOT NULL CONSTRAINT DF_Dokumen_tanggal DEFAULT SYSDATETIME(),
        [status]       nvarchar(30)       NOT NULL CONSTRAINT DF_Dokumen_status DEFAULT N'Diproses',
        CONSTRAINT PK_Dokumen_Pendaftaran PRIMARY KEY (id_dokumen),
        CONSTRAINT FK_Dokumen_Berkas FOREIGN KEY (id_berkas)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Berkas_Pendaftaran(id_berkas) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Dokumen_id_berkas' AND object_id = OBJECT_ID('dbo.Dokumen_Pendaftaran'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Dokumen_id_berkas
        ON [Penjadwalan Tugas Akhir].dbo.Dokumen_Pendaftaran (id_berkas ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.9 Dosen_Kepakaran
IF OBJECT_ID('dbo.Dosen_Kepakaran', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Dosen_Kepakaran (
        nip       varchar(25)  NOT NULL,
        kepakaran nvarchar(50) NOT NULL,
        CONSTRAINT PK_Dosen_Kepakaran PRIMARY KEY (nip, kepakaran),
        CONSTRAINT FK_DosenKepakaran_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID('dbo.CK_DosenKepakaran', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Dosen_Kepakaran WITH NOCHECK
        ADD CONSTRAINT CK_DosenKepakaran CHECK (
            [kepakaran] IN (N'Enterprise Architecture', N'Cyber Security', N'DIKE', N'CSE', N'ISHC')
        );
END;
GO

-- 1.10 Jadwal
IF OBJECT_ID('dbo.Jadwal', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal (
        id_jadwal    int IDENTITY(1, 1) NOT NULL,
        nim          varchar(15)        NOT NULL,
        id_ruangan   int                NOT NULL,
        jenis_sidang nvarchar(20)       NOT NULL,
        tanggal      date               NOT NULL,
        jam_mulai    time(0)            NOT NULL,
        jam_selesai  time(0)            NOT NULL,
        CONSTRAINT PK_Jadwal PRIMARY KEY (id_jadwal),
        CONSTRAINT FK_Jadwal_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE,
        CONSTRAINT FK_Jadwal_Ruangan FOREIGN KEY (id_ruangan)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Ruangan(id_ruangan)
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Jadwal_nim' AND object_id = OBJECT_ID('dbo.Jadwal'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Jadwal_nim
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal (nim ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Jadwal_ruangan_tgl' AND object_id = OBJECT_ID('dbo.Jadwal'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Jadwal_ruangan_tgl
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal (id_ruangan ASC, tanggal ASC, jam_mulai ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF OBJECT_ID('dbo.CK_Jadwal_jenis', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal WITH NOCHECK
        ADD CONSTRAINT CK_Jadwal_jenis CHECK ([jenis_sidang] = N'Sidang TA' OR [jenis_sidang] = N'Sempro');
END;
GO

IF OBJECT_ID('dbo.CK_Jadwal_jam', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal WITH NOCHECK
        ADD CONSTRAINT CK_Jadwal_jam CHECK ([jam_selesai] > [jam_mulai]);
END;
GO

-- 1.11 Jadwal_Kosong_Dosen
IF OBJECT_ID('dbo.Jadwal_Kosong_Dosen', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Dosen (
        id_jadwal_kosong int IDENTITY(1, 1) NOT NULL,
        nip              varchar(25)        NOT NULL,
        hari_tanggal     date               NOT NULL,
        id_jadwal        int                NULL,
        CONSTRAINT PK_Jadwal_Kosong_Dosen PRIMARY KEY (id_jadwal_kosong),
        CONSTRAINT FK_JKD_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip) ON DELETE CASCADE,
        CONSTRAINT FK_JKD_Jadwal FOREIGN KEY (id_jadwal)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal(id_jadwal) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_JKD_nip' AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Dosen'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_JKD_nip
        ON [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Dosen (nip ASC, hari_tanggal ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.12 Jadwal_Kosong_Sesi
IF OBJECT_ID('dbo.Jadwal_Kosong_Sesi', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Sesi (
        id_jadwal_kosong int          NOT NULL,
        sesi_jam         nvarchar(30) NOT NULL,
        CONSTRAINT PK_Jadwal_Kosong_Sesi PRIMARY KEY (id_jadwal_kosong, sesi_jam),
        CONSTRAINT FK_JKS_JKD FOREIGN KEY (id_jadwal_kosong)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal_Kosong_Dosen(id_jadwal_kosong) ON DELETE CASCADE
    );
END;
GO

-- 1.13 Menguji
IF OBJECT_ID('dbo.Menguji', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Menguji (
        id_jadwal int         NOT NULL,
        nip       varchar(25) NOT NULL,
        CONSTRAINT PK_Menguji PRIMARY KEY (id_jadwal, nip),
        CONSTRAINT FK_Menguji_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip),
        CONSTRAINT FK_Menguji_Jadwal FOREIGN KEY (id_jadwal)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal(id_jadwal) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Menguji_nip' AND object_id = OBJECT_ID('dbo.Menguji'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Menguji_nip
        ON [Penjadwalan Tugas Akhir].dbo.Menguji (nip ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.14 Menjabat
IF OBJECT_ID('dbo.Menjabat', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Menjabat (
        id_admin int         NOT NULL,
        nip      varchar(25) NOT NULL,
        CONSTRAINT PK_Menjabat PRIMARY KEY (id_admin, nip),
        CONSTRAINT FK_Menjabat_Admin FOREIGN KEY (id_admin)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Admin_Dosen_TA(id_admin) ON DELETE CASCADE,
        CONSTRAINT FK_Menjabat_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip) ON DELETE CASCADE
    );
END;
GO

-- 1.15 Nilai
IF OBJECT_ID('dbo.Nilai', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Nilai (
        id_nilai int IDENTITY(1, 1) NOT NULL,
        nim      varchar(15)        NOT NULL,
        id_admin int                NOT NULL,
        CONSTRAINT PK_Nilai PRIMARY KEY (id_nilai),
        CONSTRAINT UQ_Nilai_nim UNIQUE (nim),
        CONSTRAINT FK_Nilai_Admin FOREIGN KEY (id_admin)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Admin_Dosen_TA(id_admin),
        CONSTRAINT FK_Nilai_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Nilai_id_admin' AND object_id = OBJECT_ID('dbo.Nilai'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Nilai_id_admin
        ON [Penjadwalan Tugas Akhir].dbo.Nilai (id_admin ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.16 Pembimbing
IF OBJECT_ID('dbo.Pembimbing', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Pembimbing (
        nim               varchar(15)  NOT NULL,
        nip               varchar(25)  NOT NULL,
        [status]          nvarchar(20) NOT NULL CONSTRAINT DF_Pembimbing_status DEFAULT N'Menunggu',
        tanggal_pengajuan date         NOT NULL CONSTRAINT DF_Pembimbing_tgl DEFAULT CONVERT(date, GETDATE()),
        CONSTRAINT PK_Pembimbing PRIMARY KEY (nim, nip),
        CONSTRAINT FK_Pembimbing_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip),
        CONSTRAINT FK_Pembimbing_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pembimbing_nip' AND object_id = OBJECT_ID('dbo.Pembimbing'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Pembimbing_nip
        ON [Penjadwalan Tugas Akhir].dbo.Pembimbing (nip ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF OBJECT_ID('dbo.CK_Pembimbing_status', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Pembimbing WITH NOCHECK
        ADD CONSTRAINT CK_Pembimbing_status CHECK ([status] IN (N'Ditolak', N'Disetujui', N'Menunggu'));
END;
GO

-- 1.17 Pesan
IF OBJECT_ID('dbo.Pesan', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Pesan (
        id_pesan      int IDENTITY(1, 1) NOT NULL,
        id_admin      int                NULL,
        nim           varchar(15)        NULL,
        nip           varchar(25)        NULL,
        header        nvarchar(150)      NOT NULL,
        isi_pesan     nvarchar(MAX)      NOT NULL,
        tanggal_kirim datetime2(0)       NOT NULL CONSTRAINT DF_Pesan_tgl DEFAULT SYSDATETIME(),
        pengirim_role varchar(20)        NULL,
        pengirim_id   varchar(30)        NULL,
        penerima_role varchar(20)        NULL,
        penerima_id   varchar(30)        NULL,
        status_dibaca bit                NOT NULL CONSTRAINT DF_Pesan_dibaca DEFAULT 0,
        CONSTRAINT PK_Pesan PRIMARY KEY (id_pesan),
        CONSTRAINT FK_Pesan_Admin FOREIGN KEY (id_admin)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Admin_Dosen_TA(id_admin),
        CONSTRAINT FK_Pesan_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip) ON DELETE CASCADE,
        CONSTRAINT FK_Pesan_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pesan_nim' AND object_id = OBJECT_ID('dbo.Pesan'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Pesan_nim
        ON [Penjadwalan Tugas Akhir].dbo.Pesan (nim ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Pesan_nip' AND object_id = OBJECT_ID('dbo.Pesan'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Pesan_nip
        ON [Penjadwalan Tugas Akhir].dbo.Pesan (nip ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF OBJECT_ID('dbo.CK_Pesan_penerima', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Pesan WITH NOCHECK
        ADD CONSTRAINT CK_Pesan_penerima CHECK (
            [nim] IS NOT NULL
            OR [nip] IS NOT NULL
            OR ([penerima_role] IS NOT NULL AND [penerima_id] IS NOT NULL)
        );
END;
GO

-- 1.18 Rekognisi
IF OBJECT_ID('dbo.Rekognisi', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Rekognisi (
        id_rekognisi   int IDENTITY(1, 1) NOT NULL,
        nim            varchar(15)        NOT NULL,
        nama_file      nvarchar(255)      NOT NULL,
        lokasi_file    nvarchar(500)      NOT NULL,
        ekstensi_file  varchar(10)        NOT NULL,
        ukuran_file    bigint             NOT NULL,
        tanggal_upload datetime2(0)       NOT NULL CONSTRAINT DF_Rekognisi_tgl DEFAULT SYSDATETIME(),
        [status]       varchar(10)        NULL,
        CONSTRAINT PK_Rekognisi PRIMARY KEY (id_rekognisi),
        CONSTRAINT FK_Rekognisi_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID('dbo.CK_Rekognisi_status', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Rekognisi WITH NOCHECK
        ADD CONSTRAINT CK_Rekognisi_status CHECK ([status] = 'reject' OR [status] = 'approve');
END;
GO

-- 1.19 Reschedule
IF OBJECT_ID('dbo.Reschedule', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Reschedule (
        id_reschedule int IDENTITY(1, 1) NOT NULL,
        nip           varchar(25)        NOT NULL,
        id_jadwal     int                NOT NULL,
        alasan        nvarchar(500)      NOT NULL,
        tanggal       date               NOT NULL,
        jam           time(0)            NOT NULL,
        CONSTRAINT PK_Reschedule PRIMARY KEY (id_reschedule),
        CONSTRAINT FK_Reschedule_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip),
        CONSTRAINT FK_Reschedule_Jadwal FOREIGN KEY (id_jadwal)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Jadwal(id_jadwal) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Reschedule_jadwal' AND object_id = OBJECT_ID('dbo.Reschedule'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Reschedule_jadwal
        ON [Penjadwalan Tugas Akhir].dbo.Reschedule (id_jadwal ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Reschedule_nip' AND object_id = OBJECT_ID('dbo.Reschedule'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Reschedule_nip
        ON [Penjadwalan Tugas Akhir].dbo.Reschedule (nip ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

-- 1.20 Status_Sidang (disesuaikan dengan 05_update_status_sidang_constraint.sql)
IF OBJECT_ID('dbo.Status_Sidang', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Status_Sidang (
        nim                varchar(15)  NOT NULL,
        jenis_sidang       nvarchar(20) NOT NULL,
        [status]           nvarchar(50) NOT NULL CONSTRAINT DF_Status_Sidang_Status DEFAULT (N'Belum Mengikuti Sidang'),
        tanggal_diperbarui datetime2(0) NOT NULL CONSTRAINT DF_Status_Sidang_tgl DEFAULT SYSDATETIME(),
        CONSTRAINT PK_Status_Sidang PRIMARY KEY (nim, jenis_sidang),
        CONSTRAINT FK_Status_Sidang_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

IF OBJECT_ID('dbo.CK_Status_Sidang_Jenis', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Status_Sidang WITH NOCHECK
        ADD CONSTRAINT CK_Status_Sidang_Jenis CHECK ([jenis_sidang] = N'Sidang TA' OR [jenis_sidang] = N'Sempro');
END;
GO

IF OBJECT_ID('dbo.CK_Status_Sidang_Status', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Status_Sidang WITH NOCHECK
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
END;
GO

-- 1.21 Detail_Nilai
IF OBJECT_ID('dbo.Detail_Nilai', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Detail_Nilai (
        id_nilai    int           NOT NULL,
        nip         varchar(25)   NOT NULL,
        nilai       decimal(5, 2) NOT NULL,
        jenis_nilai nvarchar(20)  NOT NULL,
        CONSTRAINT PK_Detail_Nilai PRIMARY KEY (id_nilai, nip, jenis_nilai),
        CONSTRAINT FK_Detail_Nilai_Dosen FOREIGN KEY (nip)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Dosen(nip),
        CONSTRAINT FK_Detail_Nilai_Nilai FOREIGN KEY (id_nilai)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Nilai(id_nilai) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Detail_Nilai_nip' AND object_id = OBJECT_ID('dbo.Detail_Nilai'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Detail_Nilai_nip
        ON [Penjadwalan Tugas Akhir].dbo.Detail_Nilai (nip ASC)
        WITH (
            PAD_INDEX = OFF, FILLFACTOR = 100, SORT_IN_TEMPDB = OFF,
            IGNORE_DUP_KEY = OFF, STATISTICS_NORECOMPUTE = OFF, ONLINE = OFF,
            ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON
        ) ON [PRIMARY];
END;
GO

IF OBJECT_ID('dbo.CK_Detail_Nilai_Rentang', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Detail_Nilai WITH NOCHECK
        ADD CONSTRAINT CK_Detail_Nilai_Rentang CHECK ([nilai] >= 0 AND [nilai] <= 100);
END;
GO

IF OBJECT_ID('dbo.CK_Detail_Nilai_Jenis', 'C') IS NULL
BEGIN
    ALTER TABLE [Penjadwalan Tugas Akhir].dbo.Detail_Nilai WITH NOCHECK
        ADD CONSTRAINT CK_Detail_Nilai_Jenis CHECK ([jenis_nilai] IN (N'Sidang Akhir', N'Semhas', N'Sempro'));
END;
GO

-- 1.22 Topik_Skripsi (tambahan yang dibutuhkan jadwal.repository.js)
IF OBJECT_ID('dbo.Topik_Skripsi', 'U') IS NULL
BEGIN
    CREATE TABLE [Penjadwalan Tugas Akhir].dbo.Topik_Skripsi (
        id_topik int IDENTITY(1, 1) NOT NULL,
        nim      varchar(15)        NOT NULL,
        topik    nvarchar(100)      NOT NULL,
        CONSTRAINT PK_Topik_Skripsi PRIMARY KEY (id_topik),
        CONSTRAINT UQ_Topik_Skripsi_nim UNIQUE (nim),
        CONSTRAINT FK_Topik_Skripsi_Mahasiswa FOREIGN KEY (nim)
            REFERENCES [Penjadwalan Tugas Akhir].dbo.Mahasiswa(nim) ON DELETE CASCADE
    );
END;
GO

/* ==========================================================
   2. VIEW: vw_Dosen_JumlahBimbingan
   Dipakai oleh auth.repository.js & user.repository.js
   ========================================================== */
CREATE OR ALTER VIEW dbo.vw_Dosen_JumlahBimbingan
AS
SELECT
    d.nip,
    COUNT(p.nim) AS jumlah_bimbingan
FROM dbo.Dosen d
LEFT JOIN dbo.Pembimbing p
    ON d.nip = p.nip
   AND LOWER(LTRIM(RTRIM(ISNULL(p.[status], N'')))) = 'disetujui'
GROUP BY d.nip;
GO

/* ==========================================================
   3. TRIGGERS AUDIT (APPEND-ONLY LOG_AUDIT)
   ========================================================== */
CREATE OR ALTER TRIGGER dbo.trg_audit_log_append_only
ON dbo.Log_audit
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 50001, 'Tabel Log_audit bersifat append-only. Baris data tidak boleh diubah atau dihapus.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_mahasiswa
ON dbo.Mahasiswa
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'USER_CREATED',
            'Mahasiswa',
            i.nim,
            NULL,
            (SELECT i.nim, i.nama, i.email, i.prodi, i.tahun_masuk, i.judul, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'USER_UPDATED' END,
            'Mahasiswa',
            i.nim,
            (SELECT d.nim, d.nama, d.email, d.prodi, d.tahun_masuk, d.judul, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.nim, i.nama, i.email, i.prodi, i.tahun_masuk, i.judul, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.nim = d.nim;
    END;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            d.email,
            'USER_DELETED',
            'Mahasiswa',
            d.nim,
            (SELECT d.nim, d.nama, d.email, d.prodi, d.tahun_masuk, d.judul, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            NULL,
            '127.0.0.1'
        FROM deleted d;
    END;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_dosen
ON dbo.Dosen
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'DOSEN_CREATED',
            'Dosen',
            i.nip,
            NULL,
            (SELECT i.nip, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'DOSEN_UPDATED' END,
            'Dosen',
            i.nip,
            (SELECT d.nip, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.nip, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.nip = d.nip;
    END;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            d.email,
            'DOSEN_DELETED',
            'Dosen',
            d.nip,
            (SELECT d.nip, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            NULL,
            '127.0.0.1'
        FROM deleted d;
    END;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_admin
ON dbo.Admin_Dosen_TA
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            'ADMIN_CREATED',
            'Admin_Dosen_TA',
            CAST(i.id_admin AS NVARCHAR(50)),
            NULL,
            (SELECT i.id_admin, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i;
    END;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        SELECT
            i.email,
            CASE WHEN d.[role] <> i.[role] THEN 'ROLE_CHANGED' ELSE 'ADMIN_UPDATED' END,
            'Admin_Dosen_TA',
            CAST(i.id_admin AS NVARCHAR(50)),
            (SELECT d.id_admin, d.nama, d.email, d.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            (SELECT i.id_admin, i.nama, i.email, i.[role] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            '127.0.0.1'
        FROM inserted i
        JOIN deleted d ON i.id_admin = d.id_admin;
    END;
END;
GO

/* ==========================================================
   4. STORED PROCEDURES AUTENTIKASI & REGISTRASI
   ========================================================== */
CREATE OR ALTER PROCEDURE dbo.sp_registrasi_mahasiswa
    @p_nim         VARCHAR(20),
    @p_nama        NVARCHAR(100),
    @p_email       NVARCHAR(100),
    @p_password    NVARCHAR(255),
    @p_prodi       NVARCHAR(100),
    @p_tahun_masuk INT,
    @p_judul       NVARCHAR(300) = NULL,
    @p_alamat_ip   NVARCHAR(45)  = '127.0.0.1',
    @p_result      NVARCHAR(30)  OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Dosen WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @p_email)
        BEGIN
            SET @p_result = 'EMAIL_EXISTS';
            RETURN;
        END;

        IF EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = LEFT(@p_nim, 15))
        BEGIN
            SET @p_result = 'NIM_EXISTS';
            RETURN;
        END;

        BEGIN TRANSACTION;

        INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
        VALUES (LEFT(@p_nim, 15), @p_nama, @p_email, @p_password, @p_prodi, CAST(@p_tahun_masuk AS SMALLINT), @p_judul, N'Mahasiswa');

        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        VALUES (
            @p_email,
            'REGISTER_SUCCESS',
            'Mahasiswa',
            LEFT(@p_nim, 15),
            NULL,
            (SELECT LEFT(@p_nim, 15) AS nim, @p_nama AS nama, @p_email AS email, @p_prodi AS prodi, @p_tahun_masuk AS tahun_masuk FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            @p_alamat_ip
        );

        COMMIT TRANSACTION;
        SET @p_result = 'SUCCESS';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @p_result = 'ERROR';
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_registrasi_dosen
    @p_nip         VARCHAR(30),
    @p_nama        NVARCHAR(100),
    @p_email       NVARCHAR(100),
    @p_password    NVARCHAR(255),
    @p_kepakaran   NVARCHAR(255) = NULL,
    @p_alamat_ip   NVARCHAR(45)  = '127.0.0.1',
    @p_result      NVARCHAR(30)  OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Dosen WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE email = @p_email)
           OR EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @p_email)
        BEGIN
            SET @p_result = 'EMAIL_EXISTS';
            RETURN;
        END;

        IF EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = LEFT(@p_nip, 25))
        BEGIN
            SET @p_result = 'NIP_EXISTS';
            RETURN;
        END;

        BEGIN TRANSACTION;

        INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
        VALUES (LEFT(@p_nip, 25), @p_nama, @p_email, @p_password, N'Dosen');

        IF @p_kepakaran IS NOT NULL AND LEN(TRIM(@p_kepakaran)) > 0
        BEGIN
            INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran)
            SELECT DISTINCT LEFT(@p_nip, 25), LEFT(TRIM(value), 50)
            FROM STRING_SPLIT(@p_kepakaran, ',')
            WHERE LEN(TRIM(value)) > 0;
        END;

        INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
        VALUES (
            @p_email,
            'REGISTER_SUCCESS',
            'Dosen',
            LEFT(@p_nip, 25),
            NULL,
            (SELECT LEFT(@p_nip, 25) AS nip, @p_nama AS nama, @p_email AS email, @p_kepakaran AS kepakaran FOR JSON PATH, WITHOUT_ARRAY_WRAPPER),
            @p_alamat_ip
        );

        COMMIT TRANSACTION;
        SET @p_result = 'SUCCESS';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SET @p_result = 'ERROR';
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_catat_login_audit
    @p_email      NVARCHAR(150),
    @p_jenis_aksi NVARCHAR(50),
    @p_alamat_ip  NVARCHAR(45),
    @p_info       NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
    VALUES (@p_email, @p_jenis_aksi, 'Pengguna', @p_email, NULL, @p_info, @p_alamat_ip);
END;
GO

/* ==========================================================
   5. SEED DATA AKUN DEMO & MASTER AWAL (SKEMA BARU)
   Semua akun di bawah menggunakan password: password123
   ========================================================== */
DECLARE @pw_hash NVARCHAR(255) = N'$2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm';

-- 5.1 Dosen & Kepakaran (menggunakan nilai valid CK_DosenKepakaran)
IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = '198005152005011002')
BEGIN
    INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
    VALUES (
        '198005152005011002',
        N'Dr. Budi Santoso, M.Kom.',
        N'budi.santoso@staff.uns.ac.id',
        @pw_hash,
        N'Dosen'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198005152005011002' AND kepakaran = N'Enterprise Architecture')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198005152005011002', N'Enterprise Architecture');
IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198005152005011002' AND kepakaran = N'DIKE')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198005152005011002', N'DIKE');

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = '197501012000011001')
BEGIN
    INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
    VALUES (
        '197501012000011001',
        N'Bambang Widoyono, M.T.',
        N'bambang.widoyono@staff.uns.ac.id',
        @pw_hash,
        N'Dosen'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '197501012000011001' AND kepakaran = N'Cyber Security')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('197501012000011001', N'Cyber Security');
IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '197501012000011001' AND kepakaran = N'CSE')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('197501012000011001', N'CSE');

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = '198503122010121003')
BEGIN
    INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
    VALUES (
        '198503122010121003',
        N'Dr. Siti Aminah, S.Kom., M.Cs.',
        N'siti.aminah@staff.uns.ac.id',
        @pw_hash,
        N'Dosen'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198503122010121003' AND kepakaran = N'ISHC')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198503122010121003', N'ISHC');
IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198503122010121003' AND kepakaran = N'DIKE')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198503122010121003', N'DIKE');

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = '198807202014041004')
BEGIN
    INSERT INTO dbo.Dosen (nip, nama, email, [password], [role])
    VALUES (
        '198807202014041004',
        N'Hendra Wijaya, M.Kom.',
        N'hendra.wijaya@staff.uns.ac.id',
        @pw_hash,
        N'Dosen'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198807202014041004' AND kepakaran = N'CSE')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198807202014041004', N'CSE');
IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = '198807202014041004' AND kepakaran = N'Cyber Security')
    INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES ('198807202014041004', N'Cyber Security');

-- 5.2 Admin_Dosen_TA (SuperAdmin) + Relasi Menjabat
IF NOT EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = N'admin.ta@uns.ac.id')
BEGIN
    INSERT INTO dbo.Admin_Dosen_TA (nama, email, [password], [role])
    VALUES (
        N'Admin Divisi TA, M.Kom.',
        N'admin.ta@uns.ac.id',
        @pw_hash,
        N'SuperAdmin'
    );
END;

DECLARE @admin_id INT = (SELECT TOP 1 id_admin FROM dbo.Admin_Dosen_TA WHERE email = N'admin.ta@uns.ac.id');
IF @admin_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Menjabat WHERE id_admin = @admin_id AND nip = '197501012000011001')
BEGIN
    INSERT INTO dbo.Menjabat (id_admin, nip) VALUES (@admin_id, '197501012000011001');
END;

-- 5.3 Mahasiswa + Topik_Skripsi + Status_Sidang awal
IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = 'M0521088')
BEGIN
    INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
    VALUES (
        'M0521088',
        N'Rafa Khrisna Daneshwara',
        N'rafa@student.uns.ac.id',
        @pw_hash,
        N'S1 Informatika',
        2021,
        N'Rancang Bangun Sistem Informasi Penjadwalan Tugas Akhir Berbasis Clean Architecture',
        N'Mahasiswa'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = 'L0225036')
BEGIN
    INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
    VALUES (
        'L0225036',
        N'M. Sabiq Badrul Munir',
        N'sabiq@student.uns.ac.id',
        @pw_hash,
        N'S1 Informatika',
        2025,
        N'Otomasi Penjadwalan Sidang Tugas Akhir Menggunakan Algoritma Penjadwalan dan Trigger Database',
        N'Mahasiswa'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'M0521088')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('M0521088', N'Enterprise Architecture');

IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'L0225036')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('L0225036', N'DIKE');

INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
SELECT m.nim, js.jenis_sidang, N'Belum Mengikuti Sidang'
FROM dbo.Mahasiswa m
CROSS JOIN (VALUES (N'Sempro'), (N'Sidang TA')) AS js(jenis_sidang)
WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.Status_Sidang ss
    WHERE ss.nim = m.nim AND ss.jenis_sidang = js.jenis_sidang
);

-- 5.4 Ruangan contoh
IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 1')
    INSERT INTO dbo.Ruangan (nama_ruangan, hari, jam) VALUES (N'Ruang Sidang 1', N'Senin', CAST('08:00:00' AS TIME(0)));

IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 2')
    INSERT INTO dbo.Ruangan (nama_ruangan, hari, jam) VALUES (N'Ruang Sidang 2', N'Selasa', CAST('08:00:00' AS TIME(0)));
GO
