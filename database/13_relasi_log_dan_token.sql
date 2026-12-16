/* =====================================================================
   13_relasi_log_dan_token.sql
   Menghubungkan Log_audit dan Password_Reset_Tokens ke tabel akun
   (revisi dosen: tidak boleh ada tabel utama yang berdiri sendiri).

   Enam relasi BINER 1:N (bukan ternary):
     Mahasiswa      (1) -- (N) Log_audit              lewat nim
     Dosen          (1) -- (N) Log_audit              lewat nip
     Admin_Dosen_TA (1) -- (N) Log_audit              lewat id_admin
     Mahasiswa      (1) -- (N) Password_Reset_Tokens  lewat nim
     Dosen          (1) -- (N) Password_Reset_Tokens  lewat nip
     Admin_Dosen_TA (1) -- (N) Password_Reset_Tokens  lewat id_admin

   Aturan:
     - Satu baris terhubung ke PALING BANYAK satu akun (CHECK).
     - Ketiga kolom boleh kosong: log bisa berasal dari email yang tidak
       terdaftar, 'system', atau akun yang sudah dihapus.
     - Akun dihapus: log tetap ada (FK menjadi NULL), token ikut terhapus.
     - Kolom email lama tidak diubah.

   Cara menjalankan (satu transaksi; gagal = tidak ada yang berubah):
     node backend/scripts/run-sql-file.js database/13_relasi_log_dan_token.sql
   Skrip aman dijalankan ulang dan tidak bergantung pada migrasi 12.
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
   1. KOLOM FK (tipe sama dengan kunci utama tabel akun)
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.Log_audit', 'nim') IS NULL
    ALTER TABLE dbo.Log_audit ADD nim VARCHAR(15) NULL;
IF COL_LENGTH('dbo.Log_audit', 'nip') IS NULL
    ALTER TABLE dbo.Log_audit ADD nip VARCHAR(25) NULL;
IF COL_LENGTH('dbo.Log_audit', 'id_admin') IS NULL
    ALTER TABLE dbo.Log_audit ADD id_admin INT NULL;

IF COL_LENGTH('dbo.Password_Reset_Tokens', 'nim') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD nim VARCHAR(15) NULL;
IF COL_LENGTH('dbo.Password_Reset_Tokens', 'nip') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD nip VARCHAR(25) NULL;
IF COL_LENGTH('dbo.Password_Reset_Tokens', 'id_admin') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD id_admin INT NULL;
GO

/* ---------------------------------------------------------------------
   2. ISI DATA LAMA
      Log perubahan akun (tabel_target = tabel akun) dicocokkan lewat
      id_target. Log lain dan token dicocokkan lewat email dengan urutan
      Admin -> Dosen -> Mahasiswa, sama seperti findUserByEmail saat login.
   --------------------------------------------------------------------- */
DISABLE TRIGGER dbo.trg_audit_log_append_only ON dbo.Log_audit;
GO
UPDATE l
SET nim      = COALESCE(tm.nim, CASE WHEN ea.id_admin IS NULL AND ed.nip IS NULL THEN em.nim END),
    nip      = COALESCE(td.nip, CASE WHEN ea.id_admin IS NULL THEN ed.nip END),
    id_admin = COALESCE(ta.id_admin, ea.id_admin)
FROM dbo.Log_audit l
LEFT JOIN dbo.Mahasiswa tm      ON l.tabel_target = N'Mahasiswa' AND tm.nim = l.id_target
LEFT JOIN dbo.Dosen td          ON l.tabel_target = N'Dosen' AND td.nip = l.id_target
LEFT JOIN dbo.Admin_Dosen_TA ta ON l.tabel_target = N'Admin_Dosen_TA' AND ta.id_admin = TRY_CAST(l.id_target AS INT)
LEFT JOIN dbo.Admin_Dosen_TA ea ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND ea.email = l.user_email
LEFT JOIN dbo.Dosen ed          ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND ed.email = l.user_email
LEFT JOIN dbo.Mahasiswa em      ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND em.email = l.user_email
WHERE l.nim IS NULL AND l.nip IS NULL AND l.id_admin IS NULL;
GO
ENABLE TRIGGER dbo.trg_audit_log_append_only ON dbo.Log_audit;
GO

UPDATE t
SET nim      = CASE WHEN a.id_admin IS NULL AND d.nip IS NULL THEN m.nim END,
    nip      = CASE WHEN a.id_admin IS NULL THEN d.nip END,
    id_admin = a.id_admin
FROM dbo.Password_Reset_Tokens t
LEFT JOIN dbo.Admin_Dosen_TA a ON a.email = t.email
LEFT JOIN dbo.Dosen d          ON d.email = t.email
LEFT JOIN dbo.Mahasiswa m      ON m.email = t.email
WHERE t.nim IS NULL AND t.nip IS NULL AND t.id_admin IS NULL;
GO

/* ---------------------------------------------------------------------
   3. FOREIGN KEY, CHECK, DAN INDEX
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.FK_Log_audit_Mahasiswa', 'F') IS NULL
    ALTER TABLE dbo.Log_audit ADD CONSTRAINT FK_Log_audit_Mahasiswa
        FOREIGN KEY (nim) REFERENCES dbo.Mahasiswa(nim) ON DELETE SET NULL;
IF OBJECT_ID('dbo.FK_Log_audit_Dosen', 'F') IS NULL
    ALTER TABLE dbo.Log_audit ADD CONSTRAINT FK_Log_audit_Dosen
        FOREIGN KEY (nip) REFERENCES dbo.Dosen(nip) ON DELETE SET NULL;
IF OBJECT_ID('dbo.FK_Log_audit_Admin', 'F') IS NULL
    ALTER TABLE dbo.Log_audit ADD CONSTRAINT FK_Log_audit_Admin
        FOREIGN KEY (id_admin) REFERENCES dbo.Admin_Dosen_TA(id_admin) ON DELETE SET NULL;

IF OBJECT_ID('dbo.FK_PRT_Mahasiswa', 'F') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD CONSTRAINT FK_PRT_Mahasiswa
        FOREIGN KEY (nim) REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE;
IF OBJECT_ID('dbo.FK_PRT_Dosen', 'F') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD CONSTRAINT FK_PRT_Dosen
        FOREIGN KEY (nip) REFERENCES dbo.Dosen(nip) ON DELETE CASCADE;
IF OBJECT_ID('dbo.FK_PRT_Admin', 'F') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD CONSTRAINT FK_PRT_Admin
        FOREIGN KEY (id_admin) REFERENCES dbo.Admin_Dosen_TA(id_admin) ON DELETE CASCADE;

IF OBJECT_ID('dbo.CK_Log_audit_satu_akun', 'C') IS NULL
    ALTER TABLE dbo.Log_audit ADD CONSTRAINT CK_Log_audit_satu_akun CHECK (
        (CASE WHEN nim IS NULL THEN 0 ELSE 1 END
       + CASE WHEN nip IS NULL THEN 0 ELSE 1 END
       + CASE WHEN id_admin IS NULL THEN 0 ELSE 1 END) <= 1);
IF OBJECT_ID('dbo.CK_PRT_satu_akun', 'C') IS NULL
    ALTER TABLE dbo.Password_Reset_Tokens ADD CONSTRAINT CK_PRT_satu_akun CHECK (
        (CASE WHEN nim IS NULL THEN 0 ELSE 1 END
       + CASE WHEN nip IS NULL THEN 0 ELSE 1 END
       + CASE WHEN id_admin IS NULL THEN 0 ELSE 1 END) <= 1);

-- Log_audit terus bertambah; index mencegah pemindaian seluruh tabel saat akun dihapus.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_nim' AND object_id = OBJECT_ID('dbo.Log_audit'))
    CREATE INDEX IX_Log_audit_nim ON dbo.Log_audit(nim);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_nip' AND object_id = OBJECT_ID('dbo.Log_audit'))
    CREATE INDEX IX_Log_audit_nip ON dbo.Log_audit(nip);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Log_audit_id_admin' AND object_id = OBJECT_ID('dbo.Log_audit'))
    CREATE INDEX IX_Log_audit_id_admin ON dbo.Log_audit(id_admin);
GO

/* ---------------------------------------------------------------------
   4. TRIGGER: FK log baru terisi otomatis
      Semua penulis log (trigger audit, stored procedure, seed) tidak perlu
      diubah. Aturan pencocokan sama dengan bagian 2; nilai nim/nip/id_admin
      yang dikirim langsung pada INSERT diabaikan dan selalu dihitung di sini.
   --------------------------------------------------------------------- */
CREATE OR ALTER TRIGGER dbo.trg_log_audit_isi_akun
ON dbo.Log_audit
INSTEAD OF INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.Log_audit
        (log_id, user_email, jenis_aksi, tabel_target, id_target, old_values, new_values,
         alamat_ip, waktu_dibuat, nim, nip, id_admin)
    SELECT
        ISNULL(l.log_id, NEWID()), l.user_email, l.jenis_aksi, l.tabel_target, l.id_target,
        l.old_values, l.new_values, l.alamat_ip, ISNULL(l.waktu_dibuat, SYSUTCDATETIME()),
        COALESCE(tm.nim, CASE WHEN ea.id_admin IS NULL AND ed.nip IS NULL THEN em.nim END),
        COALESCE(td.nip, CASE WHEN ea.id_admin IS NULL THEN ed.nip END),
        COALESCE(ta.id_admin, ea.id_admin)
    FROM inserted l
    LEFT JOIN dbo.Mahasiswa tm      ON l.tabel_target = N'Mahasiswa' AND tm.nim = l.id_target
    LEFT JOIN dbo.Dosen td          ON l.tabel_target = N'Dosen' AND td.nip = l.id_target
    LEFT JOIN dbo.Admin_Dosen_TA ta ON l.tabel_target = N'Admin_Dosen_TA' AND ta.id_admin = TRY_CAST(l.id_target AS INT)
    LEFT JOIN dbo.Admin_Dosen_TA ea ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND ea.email = l.user_email
    LEFT JOIN dbo.Dosen ed          ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND ed.email = l.user_email
    LEFT JOIN dbo.Mahasiswa em      ON ISNULL(l.tabel_target, N'') NOT IN (N'Mahasiswa', N'Dosen', N'Admin_Dosen_TA') AND em.email = l.user_email;
END;
GO

/* ---------------------------------------------------------------------
   5. TRIGGER APPEND-ONLY: tetap menolak UPDATE dan DELETE
      Satu pengecualian: FK dikosongkan karena akunnya memang sudah dihapus
      (ON DELETE SET NULL).
   --------------------------------------------------------------------- */
CREATE OR ALTER TRIGGER dbo.trg_audit_log_append_only
ON dbo.Log_audit
AFTER UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF (EXISTS (SELECT 1 FROM deleted) AND NOT EXISTS (SELECT 1 FROM inserted))
       OR UPDATE(log_id) OR UPDATE(user_email) OR UPDATE(jenis_aksi)
       OR UPDATE(tabel_target) OR UPDATE(id_target) OR UPDATE(old_values)
       OR UPDATE(new_values) OR UPDATE(alamat_ip) OR UPDATE(waktu_dibuat)
       OR EXISTS (
            SELECT 1
            FROM inserted i
            JOIN deleted d ON d.log_id = i.log_id
            WHERE (i.nim IS NOT NULL AND (d.nim IS NULL OR d.nim <> i.nim))
               OR (i.nip IS NOT NULL AND (d.nip IS NULL OR d.nip <> i.nip))
               OR (i.id_admin IS NOT NULL AND (d.id_admin IS NULL OR d.id_admin <> i.id_admin))
               OR (i.nim IS NULL AND EXISTS (SELECT 1 FROM dbo.Mahasiswa m WHERE m.nim = d.nim))
               OR (i.nip IS NULL AND EXISTS (SELECT 1 FROM dbo.Dosen ds WHERE ds.nip = d.nip))
               OR (i.id_admin IS NULL AND EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA a WHERE a.id_admin = d.id_admin))
       )
        THROW 50001, 'Tabel Log_audit bersifat append-only. Baris data tidak boleh diubah atau dihapus.', 1;
END;
GO

COMMIT TRANSACTION;
GO
PRINT 'Migrasi 13_relasi_log_dan_token selesai.';
GO
