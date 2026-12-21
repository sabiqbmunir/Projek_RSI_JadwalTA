/* =====================================================================
   23_sidang_ta_rekognisi.sql
   Integrasi Sidang TA Rekognisi ke alur penjadwalan & dukungan Sidang TA 2 jam.

   Perubahan database:
     1. Pastikan kolom tanggal_status_update ada pada seluruh tabel Dokumen_Pendaftaran_*.
     2. Hapus tabel dbo.Jadwal_Rekognisi dan dbo.Rekognisi.
     3. Buat tabel baru:
          - dbo.Berkas_Pendaftaran_SidangTA_Rekognisi  (struktur & relasi = Berkas_Pendaftaran_Sempro)
          - dbo.Dokumen_Pendaftaran_SidangTA_Rekognisi (struktur & relasi = Dokumen_Pendaftaran_Sempro + tanggal_status_update)
     4. Perbarui CHECK constraint agar mendukung jenis_sidang N'SidangTA_Rekognisi'
        pada dbo.Jadwal, dbo.Status_Sidang, dan dbo.Detail_Nilai, serta status baru:
          - N'Sedang Mengikuti Sidang Akhir Rekognisi'
          - N'Lulus Sidang Akhir Rekognisi'
          - N'Tidak Lulus Sidang Akhir Rekognisi'
     5. Tambahkan dbo.Jadwal.id_sesi_selesai (FK ke dbo.Sesi) untuk mendukung
        Sidang TA (Reguler & Rekognisi) berdurasi 2 jam (2 sesi berurutan),
        serta perbarui view, trigger anti-bentrok slot, sp_TambahJadwal, dan
        trigger validasi nilai dosen.
     6. Lengkapi baris Status_Sidang awal untuk tahap N'SidangTA_Rekognisi'.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/23_sidang_ta_rekognisi.sql
   Skrip bersifat idempoten dan aman dijalankan ulang.
   ===================================================================== */
USE [Penjadwalan Tugas Akhir];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET LOCK_TIMEOUT 15000;
GO
BEGIN TRANSACTION;
GO

/* ---------------------------------------------------------------------
   1. Pastikan kolom tanggal_status_update tersedia di tabel dokumen lama
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.Dokumen_Pendaftaran_Sempro', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.Dokumen_Pendaftaran_Sempro', 'tanggal_status_update') IS NULL
BEGIN
    ALTER TABLE dbo.Dokumen_Pendaftaran_Sempro ADD tanggal_status_update DATETIME NULL;
    EXEC(N'UPDATE dbo.Dokumen_Pendaftaran_Sempro SET tanggal_status_update = tanggal_upload WHERE [status] IN (N''approve'', N''reject'') AND tanggal_status_update IS NULL;');
END;
GO

IF OBJECT_ID('dbo.Dokumen_Pendaftaran_SidangTA', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.Dokumen_Pendaftaran_SidangTA', 'tanggal_status_update') IS NULL
BEGIN
    ALTER TABLE dbo.Dokumen_Pendaftaran_SidangTA ADD tanggal_status_update DATETIME NULL;
    EXEC(N'UPDATE dbo.Dokumen_Pendaftaran_SidangTA SET tanggal_status_update = tanggal_upload WHERE [status] IN (N''approve'', N''reject'') AND tanggal_status_update IS NULL;');
END;
GO

IF OBJECT_ID('dbo.Dokumen_Pendaftaran_Semhas', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.Dokumen_Pendaftaran_Semhas', 'tanggal_status_update') IS NULL
BEGIN
    ALTER TABLE dbo.Dokumen_Pendaftaran_Semhas ADD tanggal_status_update DATETIME NULL;
    EXEC(N'UPDATE dbo.Dokumen_Pendaftaran_Semhas SET tanggal_status_update = tanggal_upload WHERE [status] IN (N''approve'', N''reject'') AND tanggal_status_update IS NULL;');
END;
GO

/* ---------------------------------------------------------------------
   2. Hapus tabel Jadwal_Rekognisi dan Rekognisi
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.Jadwal_Rekognisi', 'U') IS NOT NULL
    DROP TABLE dbo.Jadwal_Rekognisi;
GO

IF OBJECT_ID('dbo.Rekognisi', 'U') IS NOT NULL
    DROP TABLE dbo.Rekognisi;
GO

/* ---------------------------------------------------------------------
   3. Buat tabel Berkas_Pendaftaran_SidangTA_Rekognisi &
      Dokumen_Pendaftaran_SidangTA_Rekognisi
      (struktur dan relasi sama dengan Berkas_Pendaftaran_Sempro &
       Dokumen_Pendaftaran_Sempro)
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.Berkas_Pendaftaran_SidangTA_Rekognisi', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Berkas_Pendaftaran_SidangTA_Rekognisi (
        id_berkas INT IDENTITY(1, 1) NOT NULL,
        nim       VARCHAR(15)        NOT NULL,
        [status]  VARCHAR(10)        NULL,
        CONSTRAINT PK_Berkas_SidangTA_Rekognisi PRIMARY KEY (id_berkas),
        CONSTRAINT FK_BerkasSidangTARekognisi_Mahasiswa FOREIGN KEY (nim)
            REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE,
        CONSTRAINT CK_BerkasSidangTARekognisi_status CHECK ([status] = 'reject' OR [status] = 'approve')
    );
END;
GO

IF OBJECT_ID('dbo.Dokumen_Pendaftaran_SidangTA_Rekognisi', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Dokumen_Pendaftaran_SidangTA_Rekognisi (
        id_dokumen            INT IDENTITY(1, 1) NOT NULL,
        id_berkas             INT                NOT NULL,
        jenis_dokumen         NVARCHAR(50)       NOT NULL,
        nama_file             NVARCHAR(255)      NOT NULL,
        lokasi_file           NVARCHAR(500)      NOT NULL,
        ekstensi_file         VARCHAR(10)        NOT NULL,
        ukuran_file           BIGINT             NOT NULL,
        tanggal_upload        DATETIME2(0)       NOT NULL CONSTRAINT DF_DokSidangTARekognisi_tanggal DEFAULT SYSDATETIME(),
        [status]              NVARCHAR(30)       NOT NULL CONSTRAINT DF_DokSidangTARekognisi_status DEFAULT N'Diproses',
        tanggal_status_update DATETIME           NULL,
        CONSTRAINT PK_Dokumen_SidangTA_Rekognisi PRIMARY KEY (id_dokumen),
        CONSTRAINT FK_DokSidangTARekognisi_Berkas FOREIGN KEY (id_berkas)
            REFERENCES dbo.Berkas_Pendaftaran_SidangTA_Rekognisi(id_berkas) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_DokSidangTARekognisi_id_berkas
        ON dbo.Dokumen_Pendaftaran_SidangTA_Rekognisi (id_berkas ASC);
END;
GO

/* ---------------------------------------------------------------------
   4. Perbarui CHECK constraints: Jadwal.jenis_sidang,
      Status_Sidang.jenis_sidang, Status_Sidang.[status], Detail_Nilai.jenis_nilai
   --------------------------------------------------------------------- */
DECLARE @dropSql NVARCHAR(MAX) = N'';

SELECT @dropSql += N'ALTER TABLE dbo.Jadwal DROP CONSTRAINT ' + QUOTENAME(name) + N';' + CHAR(10)
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.Jadwal')
  AND [definition] LIKE N'%jenis_sidang%';

SELECT @dropSql += N'ALTER TABLE dbo.Status_Sidang DROP CONSTRAINT ' + QUOTENAME(name) + N';' + CHAR(10)
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.Status_Sidang')
  AND ([definition] LIKE N'%jenis_sidang%' OR [definition] LIKE N'%status%');

SELECT @dropSql += N'ALTER TABLE dbo.Detail_Nilai DROP CONSTRAINT ' + QUOTENAME(name) + N';' + CHAR(10)
FROM sys.check_constraints
WHERE parent_object_id = OBJECT_ID('dbo.Detail_Nilai')
  AND [definition] LIKE N'%jenis_nilai%';

IF LEN(@dropSql) > 0
    EXEC sp_executesql @dropSql;
GO

ALTER TABLE dbo.Jadwal ADD CONSTRAINT CK_Jadwal_jenis
    CHECK ([jenis_sidang] IN (N'Sempro', N'Semhas', N'Sidang TA', N'SidangTA_Rekognisi'));

ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Jenis
    CHECK ([jenis_sidang] IN (N'Sempro', N'Semhas', N'Sidang TA', N'SidangTA_Rekognisi'));

ALTER TABLE dbo.Status_Sidang ADD CONSTRAINT CK_Status_Sidang_Status
    CHECK ([status] IN (
        N'Belum Mengikuti Sidang',
        N'Sedang Mengikuti Sempro',
        N'Lulus Sidang Sempro',
        N'Tidak Lulus Sidang Sempro',
        N'Sedang Mengikuti Semhas',
        N'Lulus Semhas',
        N'Tidak Lulus Semhas',
        N'Sedang Mengikuti Sidang Akhir',
        N'Lulus Sidang Akhir',
        N'Tidak Lulus Sidang Akhir',
        N'Sedang Mengikuti Sidang Akhir Rekognisi',
        N'Lulus Sidang Akhir Rekognisi',
        N'Tidak Lulus Sidang Akhir Rekognisi'
    ));

ALTER TABLE dbo.Detail_Nilai ADD CONSTRAINT CK_Detail_Nilai_Jenis
    CHECK ([jenis_nilai] IN (N'Sidang Akhir', N'SidangTA_Rekognisi', N'Semhas', N'Sempro'));
GO

/* ---------------------------------------------------------------------
   5. Dukungan Sidang TA 2 jam: dbo.Jadwal.id_sesi_selesai (2 sesi berurutan)
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Jadwal', 'id_sesi_selesai') IS NULL
    ALTER TABLE dbo.Jadwal ADD id_sesi_selesai TINYINT NULL;
GO

UPDATE dbo.Jadwal
SET id_sesi_selesai = id_sesi
WHERE id_sesi_selesai IS NULL;
GO

IF EXISTS (
    SELECT 1 FROM sys.columns
    WHERE object_id = OBJECT_ID('dbo.Jadwal') AND name = 'id_sesi_selesai' AND is_nullable = 1
)
    ALTER TABLE dbo.Jadwal ALTER COLUMN id_sesi_selesai TINYINT NOT NULL;
GO

IF OBJECT_ID('dbo.FK_Jadwal_SesiSelesai', 'F') IS NULL
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT FK_Jadwal_SesiSelesai
        FOREIGN KEY (id_sesi_selesai) REFERENCES dbo.Sesi(id_sesi);
GO

IF OBJECT_ID('dbo.CK_Jadwal_sesi_rentang', 'C') IS NULL
    ALTER TABLE dbo.Jadwal ADD CONSTRAINT CK_Jadwal_sesi_rentang
        CHECK (id_sesi_selesai >= id_sesi);
GO

-- Penjaga level DB agar rentang [id_sesi, id_sesi_selesai] tidak beririsan di ruangan & tanggal sama
CREATE OR ALTER TRIGGER dbo.trg_Jadwal_CekBentrokSlot
ON dbo.Jadwal
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.Jadwal j2
          ON j2.id_jadwal <> i.id_jadwal
         AND j2.id_ruangan = i.id_ruangan
         AND j2.tanggal = i.tanggal
         AND j2.diarsipkan = 0
         AND i.id_sesi <= j2.id_sesi_selesai
         AND i.id_sesi_selesai >= j2.id_sesi
        WHERE i.diarsipkan = 0
    )
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50003, N'Ruangan sudah dipakai pada tanggal dan rentang sesi tersebut.', 1;
    END;
END;
GO

/* ---------------------------------------------------------------------
   6. Perbarui View, Stored Procedure, & Trigger Validasi Nilai
   --------------------------------------------------------------------- */
CREATE OR ALTER VIEW dbo.vw_Jadwal_Lengkap
AS
SELECT  j.id_jadwal,
        j.jenis_sidang,
        j.tanggal,
        s.jam_mulai,
        s2.jam_selesai,
        mhs.nim,
        mhs.nama     AS nama_mahasiswa,
        r.nama_ruangan,
        STRING_AGG(d.nama, N', ') AS dosen_penguji
FROM    dbo.Jadwal j
JOIN    dbo.Sesi      s   ON s.id_sesi = j.id_sesi
JOIN    dbo.Sesi      s2  ON s2.id_sesi = j.id_sesi_selesai
JOIN    dbo.Mahasiswa mhs ON mhs.nim = j.nim
JOIN    dbo.Ruangan   r   ON r.id_ruangan = j.id_ruangan
LEFT JOIN dbo.Menguji m   ON m.id_jadwal = j.id_jadwal
LEFT JOIN dbo.Dosen   d   ON d.nip = m.nip
WHERE   j.diarsipkan = 0
GROUP BY j.id_jadwal, j.jenis_sidang, j.tanggal, s.jam_mulai, s2.jam_selesai,
         mhs.nim, mhs.nama, r.nama_ruangan;
GO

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
    j.id_sesi_selesai,
    CASE
        WHEN j.id_sesi_selesai = j.id_sesi THEN s.nama_sesi
        ELSE CONCAT(s.nama_sesi, N' - ', s2.nama_sesi)
    END AS nama_sesi,
    s.jam_mulai,
    s2.jam_selesai,
    j.id_ruangan,
    r.nama_ruangan
FROM dbo.Jadwal j
JOIN dbo.Status_Sidang ss ON ss.nim = j.nim AND ss.jenis_sidang = j.jenis_sidang
JOIN dbo.Mahasiswa m      ON m.nim = j.nim
JOIN dbo.Sesi s           ON s.id_sesi = j.id_sesi
JOIN dbo.Sesi s2          ON s2.id_sesi = j.id_sesi_selesai
JOIN dbo.Ruangan r        ON r.id_ruangan = j.id_ruangan
WHERE j.diarsipkan = 0;
GO

CREATE OR ALTER PROCEDURE dbo.sp_TambahJadwal
    @nim             VARCHAR(15),
    @id_ruangan      INT,
    @jenis_sidang    NVARCHAR(20),
    @tanggal         DATE,
    @id_sesi         TINYINT,
    @nip_penguji1    VARCHAR(25),
    @nip_penguji2    VARCHAR(25) = NULL,
    @id_jadwal_baru  INT = NULL OUTPUT,
    @id_sesi_selesai TINYINT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @sesi_akhir TINYINT = ISNULL(@id_sesi_selesai, @id_sesi);

    IF NOT EXISTS (SELECT 1 FROM dbo.Sesi WHERE id_sesi = @id_sesi)
       OR NOT EXISTS (SELECT 1 FROM dbo.Sesi WHERE id_sesi = @sesi_akhir)
       OR @sesi_akhir < @id_sesi
        THROW 50001, N'Sesi tidak ditemukan atau rentang sesi tidak valid.', 1;

    IF @nip_penguji2 IS NOT NULL AND @nip_penguji2 = @nip_penguji1
        THROW 50002, N'Dosen penguji 1 dan 2 tidak boleh sama.', 1;

    BEGIN TRAN;
    IF EXISTS (SELECT 1 FROM dbo.Jadwal WITH (UPDLOCK, HOLDLOCK)
               WHERE id_ruangan = @id_ruangan AND tanggal = @tanggal AND diarsipkan = 0
                 AND id_sesi <= @sesi_akhir AND id_sesi_selesai >= @id_sesi)
    BEGIN
        ROLLBACK TRAN;
        THROW 50003, N'Ruangan sudah dipakai pada tanggal dan rentang sesi tersebut.', 1;
    END;

    IF EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = @nim AND jenis_sidang = @jenis_sidang AND diarsipkan = 0)
    BEGIN
        ROLLBACK TRAN;
        THROW 50004, N'Mahasiswa sudah memiliki jadwal untuk jenis sidang ini.', 1;
    END;

    IF EXISTS (SELECT 1
               FROM dbo.Menguji m
               JOIN dbo.Jadwal  j ON j.id_jadwal = m.id_jadwal
               WHERE m.nip IN (@nip_penguji1, @nip_penguji2)
                 AND j.tanggal = @tanggal AND j.diarsipkan = 0
                 AND j.id_sesi <= @sesi_akhir AND j.id_sesi_selesai >= @id_sesi)
    BEGIN
        ROLLBACK TRAN;
        THROW 50005, N'Salah satu dosen penguji sudah menguji pada tanggal dan rentang sesi tersebut.', 1;
    END;

    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi, id_sesi_selesai)
    VALUES (@nim, @id_ruangan, @jenis_sidang, @tanggal, @id_sesi, @sesi_akhir);
    SET @id_jadwal_baru = SCOPE_IDENTITY();

    -- urutan 1-2 = pembimbing, 3-4 = penguji
    INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji1, N'Penguji', 3);
    IF @nip_penguji2 IS NOT NULL
        INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id_jadwal_baru, @nip_penguji2, N'Penguji', 4);
    COMMIT TRAN;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_Detail_Nilai_ValidasiDosen
ON dbo.Detail_Nilai
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM   inserted i
        JOIN   dbo.Nilai n ON n.id_nilai = i.id_nilai
        WHERE  -- bukan pembimbing yang disetujui
               NOT EXISTS (SELECT 1
                           FROM dbo.Pembimbing p
                           WHERE p.nim = n.nim
                             AND p.nip = i.nip
                             AND p.[status] = N'Disetujui')
          AND  -- dan bukan penguji pada jadwal aktif yang sesuai tahapnya
               NOT EXISTS (SELECT 1
                           FROM dbo.Menguji m
                           JOIN dbo.Jadwal  j ON j.id_jadwal = m.id_jadwal
                           WHERE j.nim = n.nim
                             AND m.nip = i.nip
                             AND j.diarsipkan = 0
                             AND (   i.jenis_nilai = N'Semhas'
                                  OR (i.jenis_nilai = N'Sempro'             AND j.jenis_sidang = N'Sempro')
                                  OR (i.jenis_nilai = N'Sidang Akhir'       AND j.jenis_sidang = N'Sidang TA')
                                  OR (i.jenis_nilai = N'SidangTA_Rekognisi' AND j.jenis_sidang = N'SidangTA_Rekognisi')))
    )
    BEGIN
        ROLLBACK TRANSACTION;
        THROW 50040, N'Dosen bukan pembimbing (Disetujui) atau penguji mahasiswa ini untuk tahap tersebut, sehingga tidak boleh memberi nilai.', 1;
    END;
END;
GO

/* ---------------------------------------------------------------------
   7. Lengkapi baris Status_Sidang awal untuk tahap SidangTA_Rekognisi
   --------------------------------------------------------------------- */
INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
SELECT m.nim, N'SidangTA_Rekognisi',
       CASE
           WHEN EXISTS (
               SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA_Rekognisi b
               WHERE b.nim = m.nim AND LOWER(ISNULL(b.[status], '')) = 'approve'
           ) THEN N'Sedang Mengikuti Sidang Akhir Rekognisi'
           ELSE N'Belum Mengikuti Sidang'
       END
FROM dbo.Mahasiswa m
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Status_Sidang ss
    WHERE ss.nim = m.nim AND ss.jenis_sidang = N'SidangTA_Rekognisi'
);
GO

IF @@TRANCOUNT = 0
    THROW 52300, N'Transaksi migrasi hilang sebelum COMMIT; tidak ada yang disimpan.', 1;
COMMIT TRANSACTION;
GO
PRINT 'Migrasi 23_sidang_ta_rekognisi selesai.';
GO
