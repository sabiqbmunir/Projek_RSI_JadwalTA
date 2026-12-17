/* =====================================================================
   12_rapikan_penjadwalan.sql
   Merapikan alur & relasi tabel penjadwalan (revisi dosen).

   Masalah sebelum migrasi:
     a. Waktu "Sesi" tidak punya sumber tunggal. Constraint dosen menyimpan teks
        bebas 'Sesi 3', generate memakai jam mulai + durasi yang diketik admin,
        dan ruangan dari Google Sheets memakai jam kuliah. Sesi 3 milik dosen
        bisa berbeda jam dengan Sesi 3 saat generate.
     b. Jadwal menyimpan jam_mulai/jam_selesai bebas -> bentrok ruangan hanya
        dicegah aplikasi, tidak ada kunci unik di database.
     c. Jadwal tidak terhubung ke tahap sidang mahasiswa (Status_Sidang).
     d. Menguji tidak mencatat peran dosen (pembimbing / penguji).
     e. Kolom/tabel sisa yang tidak pernah dipakai: Jadwal_Kosong_Dosen.id_jadwal,
        Jadwal_Kosong_Ruangan.id_jadwal, Ruangan.hari/jam, *_old hasil migrasi 08.
     f. Ketersediaan ruangan dari Sheets berupa pola MINGGUAN (hari + jam), tetapi
        disimpan sebagai "tanggal minggu depan" + label teks 'Sesi n (hh:mm-hh:mm)'.

   Hasil setelah migrasi:
     Sesi (master)               : id_sesi, nama_sesi, jam_mulai, jam_selesai
     Jadwal                      : (nim, jenis_sidang) -> Status_Sidang,
                                   id_ruangan -> Ruangan, id_sesi -> Sesi,
                                   UNIQUE (nim, jenis_sidang), UNIQUE (id_ruangan, tanggal, id_sesi)
     Menguji                     : (id_jadwal, nip, peran, urutan) peran = Pembimbing/Penguji, urutan 1-4
     Jadwal_Kosong_Dosen         : UNIQUE (nip, hari_tanggal)
     Jadwal_Kosong_Sesi          : (id_jadwal_kosong, id_sesi -> Sesi)
     Jadwal_Kosong_Ruangan       : pola mingguan (id_ruangan, hari, jam_mulai, jam_selesai)
     Reschedule                  : jam -> id_sesi (+ id_ruangan opsional)

   Cara menjalankan (seluruh skrip dalam SATU transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/12_rapikan_penjadwalan.sql
   atau di SSMS / sqlcmd -b (BEGIN/COMMIT TRANSACTION sudah ada di skrip).
   Skrip aman dijalankan ulang.
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

/* ---------------------------------------------------------------------
   1. MASTER SESI (satu-satunya sumber jam sesi untuk dosen, ruangan, jadwal)
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.Sesi', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Sesi (
        id_sesi     TINYINT      NOT NULL,
        nama_sesi   NVARCHAR(20) NOT NULL,
        jam_mulai   TIME(0)      NOT NULL,
        jam_selesai TIME(0)      NOT NULL,
        CONSTRAINT PK_Sesi PRIMARY KEY (id_sesi),
        CONSTRAINT UQ_Sesi_nama UNIQUE (nama_sesi),
        CONSTRAINT UQ_Sesi_jam_mulai UNIQUE (jam_mulai),
        CONSTRAINT CK_Sesi_jam CHECK (jam_selesai > jam_mulai)
    );
END;
GO

MERGE dbo.Sesi AS t
USING (VALUES
    (1, N'Sesi 1', '08:00', '09:00'),
    (2, N'Sesi 2', '09:00', '10:00'),
    (3, N'Sesi 3', '10:00', '11:00'),
    (4, N'Sesi 4', '11:00', '12:00'),
    (5, N'Sesi 5', '12:00', '13:00'),
    (6, N'Sesi 6', '13:00', '14:00'),
    (7, N'Sesi 7', '14:00', '15:00'),
    (8, N'Sesi 8', '15:00', '16:00'),
    (9, N'Sesi 9', '16:00', '17:00')
) AS s (id_sesi, nama_sesi, jam_mulai, jam_selesai)
ON t.id_sesi = s.id_sesi
WHEN NOT MATCHED BY TARGET THEN
    INSERT (id_sesi, nama_sesi, jam_mulai, jam_selesai)
    VALUES (s.id_sesi, s.nama_sesi, CAST(s.jam_mulai AS TIME(0)), CAST(s.jam_selesai AS TIME(0)));
GO

/* ---------------------------------------------------------------------
   2. PRA-CEK: hentikan migrasi bila ada data yang tidak bisa dipetakan
   --------------------------------------------------------------------- */
-- Jadwal yang mulai di tengah sesi (mis. 10:30) digeser ke awal sesi itu (10:00), hanya bila ruangan
-- dan semua dosennya tidak punya jadwal lain di sesi tersebut. Sisanya dihentikan oleh pra-cek di bawah.
IF COL_LENGTH('dbo.Jadwal', 'jam_mulai') IS NOT NULL
    EXEC(N'
    UPDATE j SET j.jam_mulai = s.jam_mulai, j.jam_selesai = s.jam_selesai
    OUTPUT INSERTED.id_jadwal, DELETED.jam_mulai AS jam_lama, INSERTED.jam_mulai AS jam_baru
    FROM dbo.Jadwal j
    JOIN dbo.Sesi s ON j.jam_mulai > s.jam_mulai AND j.jam_mulai < s.jam_selesai
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.Jadwal x
        WHERE x.id_jadwal <> j.id_jadwal AND x.tanggal = j.tanggal
          AND x.jam_mulai < s.jam_selesai AND x.jam_selesai > s.jam_mulai
          AND (x.id_ruangan = j.id_ruangan
               OR EXISTS (SELECT 1 FROM dbo.Menguji a JOIN dbo.Menguji b ON b.nip = a.nip
                          WHERE a.id_jadwal = j.id_jadwal AND b.id_jadwal = x.id_jadwal)));');
GO

IF COL_LENGTH('dbo.Jadwal', 'jam_mulai') IS NOT NULL
    EXEC(N'
    IF EXISTS (SELECT 1 FROM dbo.Jadwal j WHERE NOT EXISTS (SELECT 1 FROM dbo.Sesi s WHERE s.jam_mulai = j.jam_mulai))
    BEGIN
        SELECT j.id_jadwal, j.nim, j.jenis_sidang, j.tanggal, j.jam_mulai
        FROM dbo.Jadwal j
        WHERE NOT EXISTS (SELECT 1 FROM dbo.Sesi s WHERE s.jam_mulai = j.jam_mulai);
        THROW 51201, N''Ada Jadwal dengan jam_mulai yang tidak sama dengan jam mulai sesi mana pun (lihat daftar). Sesuaikan jam atau tambah sesi, lalu jalankan ulang.'', 1;
    END');
GO

IF COL_LENGTH('dbo.Jadwal', 'jam_mulai') IS NOT NULL
    EXEC(N'
    IF EXISTS (
        SELECT 1 FROM dbo.Jadwal
        GROUP BY id_ruangan, tanggal, jam_mulai HAVING COUNT(*) > 1)
    BEGIN
        SELECT id_ruangan, tanggal, jam_mulai, COUNT(*) AS jumlah
        FROM dbo.Jadwal GROUP BY id_ruangan, tanggal, jam_mulai HAVING COUNT(*) > 1;
        THROW 51202, N''Ada dua jadwal di ruangan, tanggal, dan sesi yang sama (lihat daftar). Bersihkan dulu, lalu jalankan ulang.'', 1;
    END');
GO

IF EXISTS (SELECT 1 FROM dbo.Menguji GROUP BY id_jadwal HAVING COUNT(*) > 4)
BEGIN
    SELECT id_jadwal, COUNT(*) AS jumlah_dosen FROM dbo.Menguji GROUP BY id_jadwal HAVING COUNT(*) > 4;
    THROW 51203, N'Ada jadwal dengan lebih dari 4 dosen di Menguji (lihat daftar). Bersihkan dulu, lalu jalankan ulang.', 1;
END;
GO

/* ---------------------------------------------------------------------
   3. JADWAL: id_sesi, relasi ke Status_Sidang, kunci unik slot ruangan
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Jadwal', 'id_sesi') IS NULL
    ALTER TABLE dbo.Jadwal ADD id_sesi TINYINT NULL;
GO

IF COL_LENGTH('dbo.Jadwal', 'jam_mulai') IS NOT NULL
    EXEC(N'UPDATE j SET j.id_sesi = s.id_sesi
           FROM dbo.Jadwal j JOIN dbo.Sesi s ON s.jam_mulai = j.jam_mulai
           WHERE j.id_sesi IS NULL;');
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Jadwal') AND name = 'id_sesi' AND is_nullable = 1)
    ALTER TABLE dbo.Jadwal ALTER COLUMN id_sesi TINYINT NOT NULL;
GO

IF OBJECT_ID('dbo.FK_Jadwal_Sesi', 'F') IS NULL
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT FK_Jadwal_Sesi
        FOREIGN KEY (id_sesi) REFERENCES dbo.Sesi(id_sesi);
GO

-- Kolom jam lama (sekarang diambil dari Sesi)
IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Jadwal_ruangan_tgl' AND object_id = OBJECT_ID('dbo.Jadwal'))
    DROP INDEX IX_Jadwal_ruangan_tgl ON dbo.Jadwal;
IF OBJECT_ID('dbo.CK_Jadwal_jam', 'C') IS NOT NULL
    ALTER TABLE dbo.Jadwal DROP CONSTRAINT CK_Jadwal_jam;
IF COL_LENGTH('dbo.Jadwal', 'jam_mulai') IS NOT NULL
    ALTER TABLE dbo.Jadwal DROP COLUMN jam_mulai;
IF COL_LENGTH('dbo.Jadwal', 'jam_selesai') IS NOT NULL
    ALTER TABLE dbo.Jadwal DROP COLUMN jam_selesai;
GO

-- Satu ruangan hanya dipakai satu sidang per tanggal & sesi
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Jadwal_ruangan_slot' AND object_id = OBJECT_ID('dbo.Jadwal'))
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT UQ_Jadwal_ruangan_slot UNIQUE (id_ruangan, tanggal, id_sesi);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Jadwal_tanggal_sesi' AND object_id = OBJECT_ID('dbo.Jadwal'))
    CREATE NONCLUSTERED INDEX IX_Jadwal_tanggal_sesi ON dbo.Jadwal (tanggal, id_sesi);
GO

-- Setiap jadwal milik satu tahap sidang mahasiswa: lengkapi baris Status_Sidang yang belum ada
INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
SELECT DISTINCT j.nim, j.jenis_sidang,
       CASE j.jenis_sidang
           WHEN N'Sempro' THEN N'Sedang Mengikuti Sempro'
           WHEN N'Semhas' THEN N'Sedang Mengikuti Semhas'
           ELSE N'Sedang Mengikuti Sidang Akhir'
       END
FROM dbo.Jadwal j
WHERE NOT EXISTS (SELECT 1 FROM dbo.Status_Sidang ss WHERE ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang);
GO

-- Jadwal -> Status_Sidang menggantikan Jadwal -> Mahasiswa (Status_Sidang sendiri -> Mahasiswa)
IF OBJECT_ID('dbo.FK_Jadwal_StatusSidang', 'F') IS NULL
BEGIN
    IF OBJECT_ID('dbo.FK_Jadwal_Mahasiswa', 'F') IS NOT NULL
        ALTER TABLE dbo.Jadwal DROP CONSTRAINT FK_Jadwal_Mahasiswa;
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT FK_Jadwal_StatusSidang
        FOREIGN KEY (nim, jenis_sidang) REFERENCES dbo.Status_Sidang (nim, jenis_sidang) ON DELETE CASCADE;
END;
GO

/* ---------------------------------------------------------------------
   4. MENGUJI: peran dosen (Pembimbing / Penguji) dan urutan 1-4 pada jadwal
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Menguji', 'peran') IS NULL
    ALTER TABLE dbo.Menguji ADD peran NVARCHAR(20) NULL, urutan TINYINT NULL;
GO

-- Pembimbing (disetujui) diurutkan lebih dulu sesuai tanggal pengajuan, lalu penguji
WITH urut AS (
    SELECT mg.id_jadwal, mg.nip,
           CASE WHEN pb.nip IS NULL THEN N'Penguji' ELSE N'Pembimbing' END AS peran,
           ROW_NUMBER() OVER (
               PARTITION BY mg.id_jadwal
               ORDER BY CASE WHEN pb.nip IS NULL THEN 1 ELSE 0 END, pb.tanggal_pengajuan, mg.nip) AS urutan
    FROM dbo.Menguji mg
    JOIN dbo.Jadwal j ON j.id_jadwal = mg.id_jadwal
    LEFT JOIN dbo.Pembimbing pb ON pb.nim = j.nim AND pb.nip = mg.nip AND pb.[status] = N'Disetujui'
    WHERE mg.peran IS NULL OR mg.urutan IS NULL
)
UPDATE mg SET mg.peran = u.peran, mg.urutan = u.urutan
FROM dbo.Menguji mg
JOIN urut u ON u.id_jadwal = mg.id_jadwal AND u.nip = mg.nip;
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Menguji') AND name = 'peran' AND is_nullable = 1)
    ALTER TABLE dbo.Menguji ALTER COLUMN peran NVARCHAR(20) NOT NULL;
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Menguji') AND name = 'urutan' AND is_nullable = 1)
    ALTER TABLE dbo.Menguji ALTER COLUMN urutan TINYINT NOT NULL;
GO

IF OBJECT_ID('dbo.CK_Menguji_peran', 'C') IS NULL
    ALTER TABLE dbo.Menguji ADD CONSTRAINT CK_Menguji_peran CHECK (peran IN (N'Pembimbing', N'Penguji'));
IF OBJECT_ID('dbo.CK_Menguji_urutan', 'C') IS NULL
    ALTER TABLE dbo.Menguji ADD CONSTRAINT CK_Menguji_urutan CHECK (urutan BETWEEN 1 AND 4);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Menguji_jadwal_urutan' AND object_id = OBJECT_ID('dbo.Menguji'))
    ALTER TABLE dbo.Menguji ADD CONSTRAINT UQ_Menguji_jadwal_urutan UNIQUE (id_jadwal, urutan);
GO

/* ---------------------------------------------------------------------
   5. KETERSEDIAAN DOSEN: sesi memakai id_sesi, satu baris per dosen per tanggal
   --------------------------------------------------------------------- */
-- 5a. Gabungkan baris ganda (nip, hari_tanggal) ke id terkecil
IF EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Dosen GROUP BY nip, hari_tanggal HAVING COUNT(*) > 1)
BEGIN
    IF COL_LENGTH('dbo.Jadwal_Kosong_Sesi', 'sesi_jam') IS NOT NULL
        EXEC(N'
        ;WITH dup AS (
            SELECT id_jadwal_kosong,
                   MIN(id_jadwal_kosong) OVER (PARTITION BY nip, hari_tanggal) AS id_utama
            FROM dbo.Jadwal_Kosong_Dosen)
        INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, sesi_jam)
        SELECT DISTINCT d.id_utama, s.sesi_jam
        FROM dup d JOIN dbo.Jadwal_Kosong_Sesi s ON s.id_jadwal_kosong = d.id_jadwal_kosong
        WHERE d.id_jadwal_kosong <> d.id_utama
          AND NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Sesi x
                          WHERE x.id_jadwal_kosong = d.id_utama AND x.sesi_jam = s.sesi_jam);');
    ELSE
        EXEC(N'
        ;WITH dup AS (
            SELECT id_jadwal_kosong,
                   MIN(id_jadwal_kosong) OVER (PARTITION BY nip, hari_tanggal) AS id_utama
            FROM dbo.Jadwal_Kosong_Dosen)
        INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi)
        SELECT DISTINCT d.id_utama, s.id_sesi
        FROM dup d JOIN dbo.Jadwal_Kosong_Sesi s ON s.id_jadwal_kosong = d.id_jadwal_kosong
        WHERE d.id_jadwal_kosong <> d.id_utama
          AND NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Sesi x
                          WHERE x.id_jadwal_kosong = d.id_utama AND x.id_sesi = s.id_sesi);');

    ;WITH dup AS (
        SELECT id_jadwal_kosong,
               MIN(id_jadwal_kosong) OVER (PARTITION BY nip, hari_tanggal) AS id_utama
        FROM dbo.Jadwal_Kosong_Dosen)
    DELETE jkd FROM dbo.Jadwal_Kosong_Dosen jkd
    JOIN dup d ON d.id_jadwal_kosong = jkd.id_jadwal_kosong
    WHERE d.id_jadwal_kosong <> d.id_utama;
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_JKD_nip_tanggal' AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Dosen'))
    ALTER TABLE dbo.Jadwal_Kosong_Dosen ADD CONSTRAINT UQ_JKD_nip_tanggal UNIQUE (nip, hari_tanggal);
GO

-- 5b. Kolom id_jadwal tidak pernah diisi: hapus
IF OBJECT_ID('dbo.FK_JKD_Jadwal', 'F') IS NOT NULL
    ALTER TABLE dbo.Jadwal_Kosong_Dosen DROP CONSTRAINT FK_JKD_Jadwal;
IF COL_LENGTH('dbo.Jadwal_Kosong_Dosen', 'id_jadwal') IS NOT NULL
    ALTER TABLE dbo.Jadwal_Kosong_Dosen DROP COLUMN id_jadwal;
GO

-- 5c. Jadwal_Kosong_Sesi.sesi_jam (teks) -> id_sesi (FK Sesi)
IF COL_LENGTH('dbo.Jadwal_Kosong_Sesi', 'id_sesi') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Sesi ADD id_sesi TINYINT NULL;
GO

IF COL_LENGTH('dbo.Jadwal_Kosong_Sesi', 'sesi_jam') IS NOT NULL
BEGIN
    -- 'Sesi 3'               -> id_sesi 3
    -- 'Sesi 2 (10:00-11:30)' -> sesi yang seluruh jamnya berada di dalam 10:00-11:30 (nomor diabaikan,
    --                           karena label lama memakai jam yang berbeda dengan master Sesi)
    -- Label yang tidak cocok dengan sesi mana pun dibuang (tidak dipakai generate).
    CREATE TABLE #sesi_dosen (id_jadwal_kosong INT NOT NULL, id_sesi TINYINT NOT NULL);

    EXEC(N'
    INSERT INTO #sesi_dosen (id_jadwal_kosong, id_sesi)
    SELECT DISTINCT k.id_jadwal_kosong, m.id_sesi
    FROM dbo.Jadwal_Kosong_Sesi k
    CROSS APPLY (SELECT CHARINDEX(''('', k.sesi_jam) AS buka) c
    CROSS APPLY (SELECT
        CASE WHEN c.buka > 0 THEN TRY_CAST(REPLACE(SUBSTRING(k.sesi_jam, c.buka + 1, 5), ''.'', '':'') AS TIME(0)) END AS mulai,
        CASE WHEN c.buka > 0 THEN TRY_CAST(REPLACE(SUBSTRING(k.sesi_jam, c.buka + 7, 5), ''.'', '':'') AS TIME(0)) END AS selesai,
        TRY_CAST(SUBSTRING(k.sesi_jam, PATINDEX(''%[0-9]%'', k.sesi_jam),
                 PATINDEX(''%[^0-9]%'', SUBSTRING(k.sesi_jam, PATINDEX(''%[0-9]%'', k.sesi_jam), 10) + ''x'') - 1) AS TINYINT) AS nomor) p
    JOIN dbo.Sesi m
      ON (p.mulai < p.selesai AND m.jam_mulai >= p.mulai AND m.jam_selesai <= p.selesai)
      OR ((p.mulai IS NULL OR p.selesai IS NULL) AND m.id_sesi = p.nomor);

    DELETE FROM dbo.Jadwal_Kosong_Sesi;');

    IF OBJECT_ID('dbo.PK_Jadwal_Kosong_Sesi', 'PK') IS NOT NULL
        ALTER TABLE dbo.Jadwal_Kosong_Sesi DROP CONSTRAINT PK_Jadwal_Kosong_Sesi;
    ALTER TABLE dbo.Jadwal_Kosong_Sesi DROP COLUMN sesi_jam;

    EXEC(N'INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi)
           SELECT id_jadwal_kosong, id_sesi FROM #sesi_dosen;');
    DROP TABLE #sesi_dosen;
END;
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Jadwal_Kosong_Sesi') AND name = 'id_sesi' AND is_nullable = 1)
    ALTER TABLE dbo.Jadwal_Kosong_Sesi ALTER COLUMN id_sesi TINYINT NOT NULL;
GO

IF OBJECT_ID('dbo.PK_Jadwal_Kosong_Sesi', 'PK') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Sesi ADD CONSTRAINT PK_Jadwal_Kosong_Sesi PRIMARY KEY (id_jadwal_kosong, id_sesi);
IF OBJECT_ID('dbo.FK_JKS_Sesi', 'F') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Sesi ADD CONSTRAINT FK_JKS_Sesi
        FOREIGN KEY (id_sesi) REFERENCES dbo.Sesi(id_sesi);
GO

/* ---------------------------------------------------------------------
   6. KETERSEDIAAN RUANGAN: pola mingguan (hari + jam), bukan tanggal tebakan
   --------------------------------------------------------------------- */
-- View & prosedur lama dari skrip 09 membaca kolom yang dihapus dan tidak dipakai aplikasi
IF OBJECT_ID('dbo.vw_Jadwal_Kosong_Ruangan_Detail', 'V') IS NOT NULL
    DROP VIEW dbo.vw_Jadwal_Kosong_Ruangan_Detail;
IF OBJECT_ID('dbo.sp_GetRuanganKosong', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_GetRuanganKosong;
GO

IF COL_LENGTH('dbo.Jadwal_Kosong_Ruangan', 'hari_tanggal') IS NOT NULL
BEGIN
    CREATE TABLE dbo.Jadwal_Kosong_Ruangan_Baru (
        id_jadwal_kosong_ruangan INT IDENTITY(1, 1) NOT NULL,
        id_ruangan               INT                NOT NULL,
        hari                     NVARCHAR(10)       NOT NULL,
        jam_mulai                TIME(0)            NOT NULL,
        jam_selesai              TIME(0)            NOT NULL,
        keterangan               NVARCHAR(200)      NULL,
        dibuat_pada              DATETIME2(0)       NOT NULL CONSTRAINT DF_JKR_dibuat_pada DEFAULT SYSUTCDATETIME()
    );

    -- hari dari tanggal (0 = Senin, tidak bergantung SET DATEFIRST); jam dari label 'Sesi n (hh:mm-hh:mm)'
    EXEC(N'
    INSERT INTO dbo.Jadwal_Kosong_Ruangan_Baru (id_ruangan, hari, jam_mulai, jam_selesai, keterangan)
    SELECT DISTINCT kr.id_ruangan,
           CHOOSE(DATEDIFF(DAY, ''19000101'', kr.hari_tanggal) % 7 + 1,
                  N''Senin'', N''Selasa'', N''Rabu'', N''Kamis'', N''Jumat'', N''Sabtu'', N''Minggu''),
           TRY_CAST(REPLACE(SUBSTRING(s.sesi_jam, CHARINDEX(''('', s.sesi_jam) + 1,
                    CHARINDEX(''-'', s.sesi_jam, CHARINDEX(''('', s.sesi_jam)) - CHARINDEX(''('', s.sesi_jam) - 1), ''.'', '':'') AS TIME(0)),
           TRY_CAST(REPLACE(SUBSTRING(s.sesi_jam, CHARINDEX(''-'', s.sesi_jam, CHARINDEX(''('', s.sesi_jam)) + 1,
                    CHARINDEX('')'', s.sesi_jam) - CHARINDEX(''-'', s.sesi_jam, CHARINDEX(''('', s.sesi_jam)) - 1), ''.'', '':'') AS TIME(0)),
           N''Sync Google Sheets (dikonversi migrasi 12)''
    FROM dbo.Jadwal_Kosong_Ruangan kr
    JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
    WHERE CHARINDEX(''('', s.sesi_jam) > 0 AND CHARINDEX('')'', s.sesi_jam) > 0;

    DELETE FROM dbo.Jadwal_Kosong_Ruangan_Baru
    WHERE jam_mulai IS NULL OR jam_selesai IS NULL OR jam_selesai <= jam_mulai;');

    IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi', 'U') IS NOT NULL
        DROP TABLE dbo.Jadwal_Kosong_Ruangan_Sesi;
    DROP TABLE dbo.Jadwal_Kosong_Ruangan;
    EXEC sp_rename 'dbo.Jadwal_Kosong_Ruangan_Baru', 'Jadwal_Kosong_Ruangan';
END;
GO

IF OBJECT_ID('dbo.PK_Jadwal_Kosong_Ruangan', 'PK') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Ruangan ADD CONSTRAINT PK_Jadwal_Kosong_Ruangan PRIMARY KEY (id_jadwal_kosong_ruangan);
IF OBJECT_ID('dbo.FK_JKR_Ruangan', 'F') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Ruangan ADD CONSTRAINT FK_JKR_Ruangan
        FOREIGN KEY (id_ruangan) REFERENCES dbo.Ruangan(id_ruangan) ON DELETE CASCADE;
IF OBJECT_ID('dbo.CK_JKR_hari', 'C') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Ruangan ADD CONSTRAINT CK_JKR_hari
        CHECK (hari IN (N'Senin', N'Selasa', N'Rabu', N'Kamis', N'Jumat', N'Sabtu', N'Minggu'));
IF OBJECT_ID('dbo.CK_JKR_jam', 'C') IS NULL
    ALTER TABLE dbo.Jadwal_Kosong_Ruangan ADD CONSTRAINT CK_JKR_jam CHECK (jam_selesai > jam_mulai);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_JKR_ruangan_hari_jam' AND object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan'))
    ALTER TABLE dbo.Jadwal_Kosong_Ruangan ADD CONSTRAINT UQ_JKR_ruangan_hari_jam UNIQUE (id_ruangan, hari, jam_mulai);
GO

/* ---------------------------------------------------------------------
   7. RUANGAN: kolom hari/jam tidak dipakai (ketersediaan ada di Jadwal_Kosong_Ruangan)
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.CK_Ruangan_hari', 'C') IS NOT NULL
    ALTER TABLE dbo.Ruangan DROP CONSTRAINT CK_Ruangan_hari;
IF COL_LENGTH('dbo.Ruangan', 'hari') IS NOT NULL
    ALTER TABLE dbo.Ruangan DROP COLUMN hari;
IF COL_LENGTH('dbo.Ruangan', 'jam') IS NOT NULL
    ALTER TABLE dbo.Ruangan DROP COLUMN jam;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Ruangan_nama' AND object_id = OBJECT_ID('dbo.Ruangan'))
   AND NOT EXISTS (SELECT 1 FROM dbo.Ruangan GROUP BY nama_ruangan HAVING COUNT(*) > 1)
    ALTER TABLE dbo.Ruangan ADD CONSTRAINT UQ_Ruangan_nama UNIQUE (nama_ruangan);
GO

/* ---------------------------------------------------------------------
   8. RESCHEDULE: jam -> id_sesi, tambah ruangan tujuan (opsional)
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Reschedule', 'id_sesi') IS NULL
    ALTER TABLE dbo.Reschedule ADD id_sesi TINYINT NULL, id_ruangan INT NULL;
GO

IF COL_LENGTH('dbo.Reschedule', 'jam') IS NOT NULL
BEGIN
    EXEC(N'UPDATE r SET r.id_sesi = s.id_sesi
           FROM dbo.Reschedule r JOIN dbo.Sesi s ON s.jam_mulai = r.jam
           WHERE r.id_sesi IS NULL;');
    EXEC(N'IF EXISTS (SELECT 1 FROM dbo.Reschedule WHERE id_sesi IS NULL)
               THROW 51204, N''Ada Reschedule dengan jam yang tidak cocok dengan sesi mana pun.'', 1;');
    ALTER TABLE dbo.Reschedule DROP COLUMN jam;
END;
GO

IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Reschedule') AND name = 'id_sesi' AND is_nullable = 1)
    ALTER TABLE dbo.Reschedule ALTER COLUMN id_sesi TINYINT NOT NULL;
IF OBJECT_ID('dbo.FK_Reschedule_Sesi', 'F') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT FK_Reschedule_Sesi FOREIGN KEY (id_sesi) REFERENCES dbo.Sesi(id_sesi);
IF OBJECT_ID('dbo.FK_Reschedule_Ruangan', 'F') IS NULL
    ALTER TABLE dbo.Reschedule ADD CONSTRAINT FK_Reschedule_Ruangan FOREIGN KEY (id_ruangan) REFERENCES dbo.Ruangan(id_ruangan);
GO

/* ---------------------------------------------------------------------
   9. Sisa migrasi 08 (data sudah dipindah ke tabel per jenis sidang)
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.Dokumen_Pendaftaran_old', 'U') IS NOT NULL
    DROP TABLE dbo.Dokumen_Pendaftaran_old;
IF OBJECT_ID('dbo.Berkas_Pendaftaran_old', 'U') IS NOT NULL
    DROP TABLE dbo.Berkas_Pendaftaran_old;
GO

/* ---------------------------------------------------------------------
   10. VIEW jadwal lengkap (jam diambil dari Sesi)
   --------------------------------------------------------------------- */
CREATE OR ALTER VIEW dbo.vw_Jadwal_Sidang
AS
SELECT
    j.id_jadwal,
    j.nim,
    m.nama        AS nama_mahasiswa,
    j.jenis_sidang,
    ss.[status]   AS status_sidang,
    j.tanggal,
    j.id_sesi,
    s.nama_sesi,
    s.jam_mulai,
    s.jam_selesai,
    j.id_ruangan,
    r.nama_ruangan
FROM dbo.Jadwal j
JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
JOIN dbo.Mahasiswa m      ON m.nim = j.nim
JOIN dbo.Sesi s           ON s.id_sesi = j.id_sesi
JOIN dbo.Ruangan r        ON r.id_ruangan = j.id_ruangan;
GO

/* ---------------------------------------------------------------------
   11. VIEW & PROSEDUR LAMA yang membaca kolom yang dihapus
       (tidak dipakai backend; disesuaikan supaya tetap bisa dijalankan)
   --------------------------------------------------------------------- */
CREATE OR ALTER VIEW dbo.vw_Jadwal_Lengkap
AS
SELECT  j.id_jadwal,
        j.jenis_sidang,
        j.tanggal,
        s.jam_mulai,
        s.jam_selesai,
        mhs.nim,
        mhs.nama     AS nama_mahasiswa,
        r.nama_ruangan,
        STRING_AGG(d.nama, N', ') AS dosen_penguji
FROM    dbo.Jadwal j
JOIN    dbo.Sesi      s   ON s.id_sesi = j.id_sesi
JOIN    dbo.Mahasiswa mhs ON mhs.nim = j.nim
JOIN    dbo.Ruangan   r   ON r.id_ruangan = j.id_ruangan
LEFT JOIN dbo.Menguji m   ON m.id_jadwal = j.id_jadwal
LEFT JOIN dbo.Dosen   d   ON d.nip = m.nip
GROUP BY j.id_jadwal, j.jenis_sidang, j.tanggal, s.jam_mulai, s.jam_selesai,
         mhs.nim, mhs.nama, r.nama_ruangan;
GO

CREATE OR ALTER VIEW dbo.vw_Jadwal_Kosong_Ruangan
AS
SELECT  k.id_jadwal_kosong_ruangan,
        r.id_ruangan,
        r.nama_ruangan,
        k.hari,
        k.jam_mulai,
        k.jam_selesai,
        k.keterangan,
        k.dibuat_pada
FROM    dbo.Jadwal_Kosong_Ruangan k
JOIN    dbo.Ruangan r ON r.id_ruangan = k.id_ruangan;
GO

-- Bentrok ruangan & dosen kini dicek per sesi; jam mengikuti master Sesi
CREATE OR ALTER PROCEDURE dbo.sp_TambahJadwal
    @nim            VARCHAR(15),
    @id_ruangan     INT,
    @jenis_sidang   NVARCHAR(20),
    @tanggal        DATE,
    @id_sesi        TINYINT,
    @nip_penguji1   VARCHAR(25),
    @nip_penguji2   VARCHAR(25) = NULL,
    @id_jadwal_baru INT = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Sesi WHERE id_sesi = @id_sesi)
        THROW 50001, N'Sesi tidak ditemukan.', 1;

    IF @nip_penguji2 IS NOT NULL AND @nip_penguji2 = @nip_penguji1
        THROW 50002, N'Dosen penguji 1 dan 2 tidak boleh sama.', 1;

    BEGIN TRAN;

    IF EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
               WHERE id_ruangan = @id_ruangan AND tanggal = @tanggal AND id_sesi = @id_sesi)
    BEGIN
        ROLLBACK TRAN;
        THROW 50003, N'Ruangan sudah dipakai pada tanggal dan sesi tersebut.', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = @nim AND jenis_sidang = @jenis_sidang)
    BEGIN
        ROLLBACK TRAN;
        THROW 50004, N'Mahasiswa sudah memiliki jadwal untuk jenis sidang ini.', 1;
    END

    IF EXISTS (SELECT 1
               FROM dbo.Menguji m
               JOIN dbo.Jadwal  j ON j.id_jadwal = m.id_jadwal
               WHERE m.nip IN (@nip_penguji1, @nip_penguji2)
                 AND j.tanggal = @tanggal AND j.id_sesi = @id_sesi)
    BEGIN
        ROLLBACK TRAN;
        THROW 50005, N'Salah satu dosen penguji sudah menguji pada tanggal dan sesi tersebut.', 1;
    END

    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi)
    VALUES (@nim, @id_ruangan, @jenis_sidang, @tanggal, @id_sesi);

    SET @id_jadwal_baru = SCOPE_IDENTITY();

    -- urutan 1-2 = pembimbing, 3-4 = penguji
    INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji1, N'Penguji', 3);
    IF @nip_penguji2 IS NOT NULL
        INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji2, N'Penguji', 4);

    COMMIT TRAN;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_AjukanReschedule
    @nip        VARCHAR(25),
    @id_jadwal  INT,
    @alasan     NVARCHAR(500),
    @tanggal    DATE,
    @id_sesi    TINYINT
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @id_jadwal AND nip = @nip)
        THROW 50010, N'Dosen bukan penguji pada jadwal ini, tidak dapat mengajukan reschedule.', 1;

    IF @tanggal < CAST(GETDATE() AS DATE)
        THROW 50011, N'Tanggal usulan tidak boleh di masa lalu.', 1;

    INSERT INTO dbo.Reschedule (nip, id_jadwal, alasan, tanggal, id_sesi)
    VALUES (@nip, @id_jadwal, @alasan, @tanggal, @id_sesi);
END;
GO

-- Mengisi Jadwal_Kosong_Dosen.id_jadwal yang sudah dihapus (bagian 5b)
IF OBJECT_ID('dbo.sp_AmbilJadwalKosong', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_AmbilJadwalKosong;
GO

COMMIT TRANSACTION;
GO
PRINT 'Migrasi 12_rapikan_penjadwalan selesai.';
GO
