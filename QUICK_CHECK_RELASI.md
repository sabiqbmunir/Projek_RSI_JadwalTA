# Quick Check - Relasi Tabel Ruangan dan Jadwal

## 🔍 Query Cepat untuk Verifikasi Relasi

Jalankan query ini di SQL Server Management Studio untuk memeriksa apakah relasi sudah benar:

### 1. Cek Semua Foreign Keys yang Berhubungan dengan Ruangan & Jadwal

```sql
USE [Penjadwalan Tugas Akhir];
GO

-- Query untuk melihat semua foreign key dan relasinya
SELECT 
    fk.name AS [Nama Foreign Key],
    OBJECT_NAME(fk.parent_object_id) AS [Tabel Sumber],
    COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS [Kolom Sumber],
    OBJECT_NAME(fk.referenced_object_id) AS [Tabel Tujuan],
    COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS [Kolom Tujuan],
    fk.delete_referential_action_desc AS [ON DELETE Action],
    fk.update_referential_action_desc AS [ON UPDATE Action]
FROM sys.foreign_keys fk
INNER JOIN sys.foreign_key_columns fkc 
    ON fk.object_id = fkc.constraint_object_id
WHERE OBJECT_NAME(fk.parent_object_id) IN ('Jadwal', 'Jadwal_Kosong_Ruangan', 'Jadwal_Kosong_Ruangan_Sesi')
   OR OBJECT_NAME(fk.referenced_object_id) IN ('Ruangan', 'Jadwal')
ORDER BY [Tabel Sumber], [Nama Foreign Key];
```

### 2. Hasil yang Diharapkan

Jika relasi sudah benar, Anda akan melihat output seperti ini:

| Nama Foreign Key | Tabel Sumber | Kolom Sumber | Tabel Tujuan | Kolom Tujuan | ON DELETE Action | ON UPDATE Action |
|-----------------|--------------|--------------|--------------|--------------|------------------|------------------|
| FK_Jadwal_Mahasiswa | Jadwal | nim | Mahasiswa | nim | CASCADE | NO_ACTION |
| FK_Jadwal_Ruangan | Jadwal | id_ruangan | Ruangan | id_ruangan | NO_ACTION | NO_ACTION |
| FK_JKR_Jadwal | Jadwal_Kosong_Ruangan | id_jadwal | Jadwal | id_jadwal | SET_NULL | NO_ACTION |
| FK_JKR_Ruangan | Jadwal_Kosong_Ruangan | id_ruangan | Ruangan | id_ruangan | CASCADE | NO_ACTION |
| FK_JKRS_JKR | Jadwal_Kosong_Ruangan_Sesi | id_jadwal_kosong_ruangan | Jadwal_Kosong_Ruangan | id_jadwal_kosong_ruangan | CASCADE | NO_ACTION |

### 3. Cek Apakah Tabel Jadwal_Kosong_Ruangan Sudah Ada

```sql
-- Cek tabel
SELECT 
    t.name AS [Nama Tabel],
    t.type_desc AS [Jenis],
    t.create_date AS [Tanggal Dibuat]
FROM sys.tables t
WHERE t.name IN ('Jadwal_Kosong_Ruangan', 'Jadwal_Kosong_Ruangan_Sesi')
ORDER BY t.name;
```

**Output yang Diharapkan:**

| Nama Tabel | Jenis | Tanggal Dibuat |
|------------|-------|----------------|
| Jadwal_Kosong_Ruangan | USER_TABLE | 2026-12-09 ... |
| Jadwal_Kosong_Ruangan_Sesi | USER_TABLE | 2026-12-09 ... |

### 4. Cek Kolom-Kolom di Tabel

```sql
-- Cek struktur Jadwal_Kosong_Ruangan
SELECT 
    c.name AS [Nama Kolom],
    t.name AS [Tipe Data],
    c.max_length AS [Panjang Max],
    c.is_nullable AS [Nullable],
    c.is_identity AS [Identity]
FROM sys.columns c
INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
WHERE c.object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan')
ORDER BY c.column_id;

-- Cek struktur Jadwal_Kosong_Ruangan_Sesi
SELECT 
    c.name AS [Nama Kolom],
    t.name AS [Tipe Data],
    c.max_length AS [Panjang Max],
    c.is_nullable AS [Nullable],
    c.is_identity AS [Identity]
FROM sys.columns c
INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
WHERE c.object_id = OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi')
ORDER BY c.column_id;
```

---

## ✅ Checklist Verifikasi Manual

Setelah menjalankan query di atas, cek hal-hal berikut:

### Tabel Jadwal_Kosong_Ruangan

- [ ] Tabel sudah dibuat
- [ ] Kolom `id_jadwal_kosong_ruangan` (INT, PK, IDENTITY) ada
- [ ] Kolom `id_ruangan` (INT, FK) ada
- [ ] Kolom `hari_tanggal` (DATE) ada
- [ ] Kolom `id_jadwal` (INT, FK, NULLABLE) ada
- [ ] Kolom `keterangan` (NVARCHAR(200), NULLABLE) ada
- [ ] Kolom `dibuat_pada` (DATETIME2) ada
- [ ] FK ke `Ruangan` dengan ON DELETE CASCADE ada
- [ ] FK ke `Jadwal` dengan ON DELETE SET NULL ada

### Tabel Jadwal_Kosong_Ruangan_Sesi

- [ ] Tabel sudah dibuat
- [ ] Kolom `id_jadwal_kosong_ruangan` (INT, PK, FK) ada
- [ ] Kolom `sesi_jam` (NVARCHAR(30), PK) ada
- [ ] FK ke `Jadwal_Kosong_Ruangan` dengan ON DELETE CASCADE ada
- [ ] Composite primary key (id_jadwal_kosong_ruangan, sesi_jam) ada

### Relasi dengan Tabel Lain

- [ ] Tabel `Jadwal` → FK ke `Ruangan` sudah ada (dari schema lama)
- [ ] Tabel `Jadwal_Kosong_Ruangan` → FK ke `Ruangan` (baru)
- [ ] Tabel `Jadwal_Kosong_Ruangan` → FK ke `Jadwal` (baru, optional)

---

## ⚠️ Jika Ada Masalah

### Tabel Jadwal_Kosong_Ruangan BELUM ada

**Solusi:** Jalankan script migration:
```sql
-- Buka file: database/09_tambah_jadwal_kosong_ruangan.sql
-- Jalankan di SSMS
```

### Foreign Key Error

**Jika error seperti:**
```
The ALTER TABLE statement conflicted with the FOREIGN KEY constraint...
```

**Penyebab:** Ada data di tabel yang violate constraint

**Solusi:**
```sql
-- Cek data yang bermasalah
SELECT j.id_jadwal, j.id_ruangan, j.tanggal
FROM Jadwal j
LEFT JOIN Ruangan r ON r.id_ruangan = j.id_ruangan
WHERE r.id_ruangan IS NULL;

-- Jika ada data orphan, perbaiki dulu
-- Opsi 1: Hapus data orphan
DELETE FROM Jadwal WHERE id_ruangan NOT IN (SELECT id_ruangan FROM Ruangan);

-- Opsi 2: Update ke ruangan yang valid
UPDATE Jadwal 
SET id_ruangan = (SELECT TOP 1 id_ruangan FROM Ruangan)
WHERE id_ruangan NOT IN (SELECT id_ruangan FROM Ruangan);
```

### Tabel Sudah Ada Tapi Strukturnya Berbeda

**Solusi:** Drop dan create ulang (BACKUP DULU!)

```sql
-- BACKUP DULU!
BACKUP DATABASE [Penjadwalan Tugas Akhir]
TO DISK = 'C:\Backup\PenjadwalanTA_Before_Fix.bak';

-- Drop tabel (urutan penting!)
IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan_Sesi', 'U') IS NOT NULL
    DROP TABLE dbo.Jadwal_Kosong_Ruangan_Sesi;

IF OBJECT_ID('dbo.Jadwal_Kosong_Ruangan', 'U') IS NOT NULL
    DROP TABLE dbo.Jadwal_Kosong_Ruangan;

-- Jalankan ulang migration script
-- File: database/09_tambah_jadwal_kosong_ruangan.sql
```

---

## 🎯 Test Insert Data

Setelah verifikasi relasi OK, test dengan insert sample data:

```sql
USE [Penjadwalan Tugas Akhir];
GO

BEGIN TRANSACTION;

-- Step 1: Pastikan ada ruangan
DECLARE @id_ruangan INT;
SELECT TOP 1 @id_ruangan = id_ruangan FROM dbo.Ruangan ORDER BY id_ruangan;

IF @id_ruangan IS NULL
BEGIN
    -- Insert ruangan sample jika belum ada
    INSERT INTO dbo.Ruangan (nama_ruangan) 
    VALUES (N'Ruang Sidang Test');
    SET @id_ruangan = SCOPE_IDENTITY();
END;

-- Step 2: Insert jadwal kosong ruangan
DECLARE @id_jkr INT;
INSERT INTO dbo.Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
VALUES (@id_ruangan, CAST(GETDATE() AS DATE), N'Test insert jadwal kosong');

SET @id_jkr = SCOPE_IDENTITY();

-- Step 3: Insert sesi-sesi
INSERT INTO dbo.Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
VALUES 
    (@id_jkr, N'Sesi 1'),
    (@id_jkr, N'Sesi 2'),
    (@id_jkr, N'Sesi 3');

-- Step 4: Verifikasi
SELECT 
    jkr.id_jadwal_kosong_ruangan,
    r.nama_ruangan,
    jkr.hari_tanggal,
    jkr.keterangan,
    jkrs.sesi_jam
FROM dbo.Jadwal_Kosong_Ruangan jkr
INNER JOIN dbo.Ruangan r ON r.id_ruangan = jkr.id_ruangan
LEFT JOIN dbo.Jadwal_Kosong_Ruangan_Sesi jkrs 
    ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan
WHERE jkr.id_jadwal_kosong_ruangan = @id_jkr;

-- Jika OK, commit. Jika tidak, rollback
-- COMMIT;
ROLLBACK; -- Gunakan ini untuk test, data tidak disimpan
```

---

## 📊 Visual Check - Expected Result

Jika semua berjalan lancar, struktur relasi Anda akan seperti ini:

```
Ruangan (1) ───┬───> (N) Jadwal
               │
               └───> (N) Jadwal_Kosong_Ruangan
                          │
                          ├───> (N) Jadwal_Kosong_Ruangan_Sesi
                          │
                          └───< (0..1) Jadwal (backlink)
```

**Penjelasan:**
- 1 Ruangan bisa punya banyak Jadwal (sidang yang terjadwal)
- 1 Ruangan bisa punya banyak Jadwal_Kosong_Ruangan (constraint ketersediaan)
- 1 Jadwal_Kosong_Ruangan punya banyak Sesi
- 1 Jadwal_Kosong_Ruangan BISA link ke 1 Jadwal (jika sudah terpakai)

---

## 🚀 Next Steps

Setelah relasi terverifikasi benar:

1. ✅ **Backup database**
2. ✅ **Run migration script** (`09_tambah_jadwal_kosong_ruangan.sql`)
3. ✅ **Verifikasi dengan query di atas**
4. ✅ **Test insert sample data**
5. ✅ **Buat backend API** untuk CRUD Jadwal_Kosong_Ruangan (mirip dengan constraint dosen)
6. ✅ **Buat frontend UI** untuk input jadwal kosong ruangan

---

**File Terkait:**
- Migration Script: `database/09_tambah_jadwal_kosong_ruangan.sql`
- Dokumentasi Detail: `RELASI_TABEL_RUANGAN_JADWAL.md`
- Contoh Constraint Dosen: `INTEGRASI_CONSTRAINT_JADWAL_DOSEN.md`
