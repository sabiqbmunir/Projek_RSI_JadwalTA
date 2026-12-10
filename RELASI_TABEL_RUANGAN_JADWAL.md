# Dokumentasi Relasi Tabel Ruangan, Jadwal, dan Jadwal_Kosong_Ruangan

## 📊 Diagram Relasi (ERD)

```
┌─────────────────────┐
│      Ruangan        │
│─────────────────────│
│ PK id_ruangan       │◄─────────┐
│    nama_ruangan     │          │
│    hari (nullable)  │          │
│    jam (nullable)   │          │
└─────────────────────┘          │
                                 │
                                 │ FK (CASCADE DELETE)
                                 │
┌─────────────────────────────────┐
│   Jadwal_Kosong_Ruangan         │
│─────────────────────────────────│
│ PK id_jadwal_kosong_ruangan     │
│ FK id_ruangan                   │
│    hari_tanggal                 │
│ FK id_jadwal (nullable)         │◄────┐
│    keterangan                   │     │
│    dibuat_pada                  │     │
└─────────────────────────────────┘     │
         │                              │
         │ FK (CASCADE DELETE)          │
         ▼                              │
┌─────────────────────────────────┐     │
│ Jadwal_Kosong_Ruangan_Sesi      │     │
│─────────────────────────────────│     │
│ PK id_jadwal_kosong_ruangan     │     │
│ PK sesi_jam                     │     │
└─────────────────────────────────┘     │
                                        │
                                        │ FK (SET NULL)
                                        │
                    ┌───────────────────┘
                    │
┌─────────────────────────────────┐
│          Jadwal                 │
│─────────────────────────────────│
│ PK id_jadwal                    │
│ FK nim                          │
│ FK id_ruangan                   │
│    jenis_sidang                 │
│    tanggal                      │
│    jam_mulai                    │
│    jam_selesai                  │
└─────────────────────────────────┘
         │
         │ FK (CASCADE DELETE)
         ▼
┌─────────────────────────────────┐
│          Mahasiswa              │
│─────────────────────────────────│
│ PK nim                          │
│    nama                         │
│    ...                          │
└─────────────────────────────────┘
```

## 📋 Penjelasan Tabel

### 1. Tabel **Ruangan**

**Deskripsi:** Menyimpan data master ruangan yang tersedia untuk sidang.

**Kolom:**
- `id_ruangan` (INT, PK, IDENTITY) - Primary key
- `nama_ruangan` (NVARCHAR(100)) - Nama ruangan (contoh: "Ruang Sidang A")
- `hari` (NVARCHAR(10), NULLABLE) - Hari tersedia (legacy, bisa NULL)
- `jam` (TIME(0), NULLABLE) - Jam tersedia (legacy, bisa NULL)

**Relasi:**
- **1:N** dengan `Jadwal` (1 ruangan bisa dipakai di banyak jadwal)
- **1:N** dengan `Jadwal_Kosong_Ruangan` (1 ruangan bisa punya banyak jadwal kosong)

**Catatan:** 
- Kolom `hari` dan `jam` adalah legacy field yang mungkin tidak digunakan lagi
- Ketersediaan ruangan sekarang dikelola via `Jadwal_Kosong_Ruangan`

---

### 2. Tabel **Jadwal**

**Deskripsi:** Menyimpan jadwal sidang yang sudah final/terjadwal.

**Kolom:**
- `id_jadwal` (INT, PK, IDENTITY) - Primary key
- `nim` (VARCHAR(15), FK) - NIM mahasiswa yang sidang
- `id_ruangan` (INT, FK) - Ruangan yang digunakan
- `jenis_sidang` (NVARCHAR(20)) - "Sempro" atau "Sidang TA"
- `tanggal` (DATE) - Tanggal sidang
- `jam_mulai` (TIME(0)) - Jam mulai sidang
- `jam_selesai` (TIME(0)) - Jam selesai sidang

**Relasi:**
- **N:1** dengan `Mahasiswa` (FK: `nim`)
  - ON DELETE CASCADE (jika mahasiswa dihapus, jadwalnya ikut terhapus)
- **N:1** dengan `Ruangan` (FK: `id_ruangan`)
  - Tanpa CASCADE (jika ruangan dihapus, jadwal tetap ada tapi orphan - biasanya tidak diizinkan)
- **1:N** dengan `Menguji` (1 jadwal punya banyak dosen penguji)
- **0:N** dengan `Jadwal_Kosong_Ruangan` (optional backlink)

**Index:**
- `IX_Jadwal_nim` - Index pada nim untuk query cepat
- `IX_Jadwal_ruangan_tgl` - Composite index (id_ruangan, tanggal, jam_mulai)

**Constraint:**
- `CK_Jadwal_jenis` - Jenis sidang hanya "Sempro" atau "Sidang TA"
- `CK_Jadwal_jam` - jam_selesai harus > jam_mulai

---

### 3. Tabel **Jadwal_Kosong_Ruangan** ⭐ (BARU)

**Deskripsi:** Menyimpan ketersediaan/jadwal kosong ruangan per tanggal. Ini adalah constraint yang akan digunakan oleh scheduler untuk menentukan ruangan mana yang bisa dipakai.

**Kolom:**
- `id_jadwal_kosong_ruangan` (INT, PK, IDENTITY) - Primary key
- `id_ruangan` (INT, FK) - Ruangan yang dicatat ketersediaannya
- `hari_tanggal` (DATE) - Tanggal ketersediaan
- `id_jadwal` (INT, FK, NULLABLE) - Link ke jadwal jika ruangan sudah terpakai
- `keterangan` (NVARCHAR(200), NULLABLE) - Catatan (contoh: "Hanya tersedia siang hari")
- `dibuat_pada` (DATETIME2) - Timestamp pembuatan record

**Relasi:**
- **N:1** dengan `Ruangan` (FK: `id_ruangan`)
  - ON DELETE CASCADE (jika ruangan dihapus, jadwal kosongnya ikut terhapus)
- **N:1** dengan `Jadwal` (FK: `id_jadwal`, NULLABLE)
  - ON DELETE SET NULL (jika jadwal dihapus, field ini di-set NULL)
- **1:N** dengan `Jadwal_Kosong_Ruangan_Sesi` (1 jadwal kosong punya banyak sesi)

**Index:**
- `IX_JKR_ruangan_tanggal` - Composite index (id_ruangan, hari_tanggal)
- `IX_JKR_tanggal` - Index pada hari_tanggal dengan INCLUDE columns
- `UQ_JKR_ruangan_tanggal` - Unique constraint (mencegah duplikasi ruangan+tanggal)

**Use Case:**
```sql
-- Input: Ruang A tersedia pada 2026-12-14 untuk sesi 1-4
INSERT INTO Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
VALUES (1, '2026-12-14', 'Tersedia pagi hari');

-- id_jadwal = NULL berarti ruangan belum terpakai
-- Ketika sudah dijadwalkan, id_jadwal akan diisi
```

---

### 4. Tabel **Jadwal_Kosong_Ruangan_Sesi** ⭐ (BARU)

**Deskripsi:** Menyimpan detail sesi-sesi yang tersedia untuk setiap jadwal kosong ruangan. Ini adalah detail time slot yang bisa dipakai.

**Kolom:**
- `id_jadwal_kosong_ruangan` (INT, PK, FK) - Reference ke parent table
- `sesi_jam` (NVARCHAR(30), PK) - Label sesi (contoh: "Sesi 1", "Sesi 2")

**Relasi:**
- **N:1** dengan `Jadwal_Kosong_Ruangan` (FK: `id_jadwal_kosong_ruangan`)
  - ON DELETE CASCADE (jika jadwal kosong dihapus, sesinya ikut terhapus)

**Index:**
- `IX_JKRS_id_sesi` - Composite index (id_jadwal_kosong_ruangan, sesi_jam)

**Use Case:**
```sql
-- Input: Ruang A pada 2026-12-14 tersedia di sesi 1, 2, 3, 4
INSERT INTO Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
VALUES 
    (1, 'Sesi 1'),
    (1, 'Sesi 2'),
    (1, 'Sesi 3'),
    (1, 'Sesi 4');
```

---

## 🔄 Alur Kerja (Workflow)

### Scenario 1: Input Jadwal Kosong Ruangan

```sql
-- Step 1: Input jadwal kosong ruangan
INSERT INTO Jadwal_Kosong_Ruangan (id_ruangan, hari_tanggal, keterangan)
VALUES (1, '2026-12-14', 'Ruang sidang A tersedia');

DECLARE @id_jkr INT = SCOPE_IDENTITY();

-- Step 2: Input sesi-sesi yang tersedia
INSERT INTO Jadwal_Kosong_Ruangan_Sesi (id_jadwal_kosong_ruangan, sesi_jam)
VALUES 
    (@id_jkr, 'Sesi 1'),
    (@id_jkr, 'Sesi 2'),
    (@id_jkr, 'Sesi 3');
```

### Scenario 2: Scheduler Membaca Ruangan Kosong

```sql
-- Query untuk mendapatkan ruangan kosong pada tanggal dan sesi tertentu
SELECT 
    jkr.id_jadwal_kosong_ruangan,
    jkr.id_ruangan,
    r.nama_ruangan,
    jkr.hari_tanggal,
    jkrs.sesi_jam
FROM Jadwal_Kosong_Ruangan jkr
INNER JOIN Ruangan r ON r.id_ruangan = jkr.id_ruangan
INNER JOIN Jadwal_Kosong_Ruangan_Sesi jkrs 
    ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan
WHERE jkr.hari_tanggal = '2026-12-14'
  AND jkrs.sesi_jam = 'Sesi 1'
  AND jkr.id_jadwal IS NULL  -- Belum terpakai
ORDER BY r.id_ruangan ASC;
```

### Scenario 3: Generate Jadwal dan Update Ruangan Terpakai

```sql
-- Step 1: Generate jadwal baru
INSERT INTO Jadwal (nim, id_ruangan, jenis_sidang, tanggal, jam_mulai, jam_selesai)
VALUES ('M0521088', 1, 'Sempro', '2026-12-14', '08:00', '09:00');

DECLARE @id_jadwal INT = SCOPE_IDENTITY();

-- Step 2: Update jadwal kosong ruangan (mark as used)
UPDATE Jadwal_Kosong_Ruangan
SET id_jadwal = @id_jadwal
WHERE id_ruangan = 1
  AND hari_tanggal = '2026-12-14'
  AND id_jadwal IS NULL;
```

---

## ⚠️ Penting: Perbedaan dengan Pattern Jadwal_Kosong_Dosen

### Jadwal_Kosong_Dosen vs Jadwal_Kosong_Ruangan

| Aspek | Jadwal_Kosong_Dosen | Jadwal_Kosong_Ruangan |
|-------|---------------------|----------------------|
| **Parent Table** | `Jadwal_Kosong_Dosen` | `Jadwal_Kosong_Ruangan` |
| **Detail Table** | `Jadwal_Kosong_Sesi` | `Jadwal_Kosong_Ruangan_Sesi` |
| **FK ke Entity** | `nip` → Dosen | `id_ruangan` → Ruangan |
| **Purpose** | Ketersediaan dosen | Ketersediaan ruangan |
| **Sesi Format** | "Sesi 1", "Sesi 2" | "Sesi 1", "Sesi 2" (sama) |

**Consistency:** ✅ Pattern yang sama digunakan untuk menjaga konsistensi database design.

---

## 🔍 Query Helper

### 1. Lihat Semua Ruangan Kosong dengan Sesinya

```sql
SELECT * FROM vw_Jadwal_Kosong_Ruangan_Detail
ORDER BY hari_tanggal, id_ruangan, sesi_jam;
```

### 2. Cari Ruangan Kosong pada Tanggal Tertentu

```sql
EXEC sp_GetRuanganKosong @tanggal = '2026-12-14';
```

### 3. Cari Ruangan Kosong pada Tanggal dan Sesi Tertentu

```sql
EXEC sp_GetRuanganKosong 
    @tanggal = '2026-12-14', 
    @sesi_jam = 'Sesi 1';
```

### 4. Lihat Ruangan yang Sudah Terpakai

```sql
SELECT 
    jkr.id_jadwal_kosong_ruangan,
    r.nama_ruangan,
    jkr.hari_tanggal,
    j.id_jadwal,
    m.nama AS nama_mahasiswa
FROM Jadwal_Kosong_Ruangan jkr
INNER JOIN Ruangan r ON r.id_ruangan = jkr.id_ruangan
INNER JOIN Jadwal j ON j.id_jadwal = jkr.id_jadwal
INNER JOIN Mahasiswa m ON m.nim = j.nim
WHERE jkr.id_jadwal IS NOT NULL
ORDER BY jkr.hari_tanggal, r.nama_ruangan;
```

### 5. Hitung Jumlah Sesi Tersedia per Ruangan per Tanggal

```sql
SELECT 
    r.nama_ruangan,
    jkr.hari_tanggal,
    COUNT(jkrs.sesi_jam) AS jumlah_sesi_tersedia,
    CASE 
        WHEN jkr.id_jadwal IS NULL THEN 'Tersedia'
        ELSE 'Terpakai'
    END AS status
FROM Ruangan r
LEFT JOIN Jadwal_Kosong_Ruangan jkr ON jkr.id_ruangan = r.id_ruangan
LEFT JOIN Jadwal_Kosong_Ruangan_Sesi jkrs 
    ON jkrs.id_jadwal_kosong_ruangan = jkr.id_jadwal_kosong_ruangan
WHERE jkr.hari_tanggal BETWEEN '2026-12-01' AND '2026-12-31'
GROUP BY r.nama_ruangan, jkr.hari_tanggal, jkr.id_jadwal
ORDER BY jkr.hari_tanggal, r.nama_ruangan;
```

---

## ✅ Validasi Relasi (Checklist)

### Foreign Keys yang Benar

- ✅ `Jadwal_Kosong_Ruangan.id_ruangan` → `Ruangan.id_ruangan` 
  - ON DELETE CASCADE ✅
  
- ✅ `Jadwal_Kosong_Ruangan.id_jadwal` → `Jadwal.id_jadwal`
  - ON DELETE SET NULL ✅
  
- ✅ `Jadwal_Kosong_Ruangan_Sesi.id_jadwal_kosong_ruangan` → `Jadwal_Kosong_Ruangan.id_jadwal_kosong_ruangan`
  - ON DELETE CASCADE ✅
  
- ✅ `Jadwal.id_ruangan` → `Ruangan.id_ruangan`
  - Tanpa CASCADE (default behavior) ✅

### Indexes yang Dibutuhkan

- ✅ Primary Key pada setiap tabel
- ✅ Foreign Key indexes untuk performa JOIN
- ✅ Composite index (id_ruangan, hari_tanggal)
- ✅ Index pada hari_tanggal dengan INCLUDE
- ✅ Unique constraint untuk mencegah duplikasi

---

## 🚀 Cara Menjalankan Migration

### 1. Backup Database (WAJIB!)

```sql
BACKUP DATABASE [Penjadwalan Tugas Akhir]
TO DISK = 'C:\Backup\PenjadwalanTA_Before_JKR.bak'
WITH FORMAT, COMPRESSION;
```

### 2. Jalankan Script Migration

```sql
-- Buka SQL Server Management Studio (SSMS)
-- File → Open → File...
-- Pilih: 09_tambah_jadwal_kosong_ruangan.sql
-- Tekan F5 atau Execute
```

### 3. Verifikasi Hasil

```sql
-- Check tabel sudah dibuat
SELECT name, type_desc 
FROM sys.objects 
WHERE name LIKE '%Jadwal_Kosong_Ruangan%'
ORDER BY type_desc, name;

-- Check foreign keys
SELECT 
    fk.name AS foreign_key_name,
    OBJECT_NAME(fk.parent_object_id) AS table_name,
    OBJECT_NAME(fk.referenced_object_id) AS referenced_table,
    delete_referential_action_desc AS on_delete_action
FROM sys.foreign_keys fk
WHERE OBJECT_NAME(fk.parent_object_id) LIKE '%Jadwal_Kosong_Ruangan%'
ORDER BY table_name, foreign_key_name;

-- Check indexes
SELECT 
    i.name AS index_name,
    OBJECT_NAME(i.object_id) AS table_name,
    i.type_desc AS index_type,
    i.is_unique
FROM sys.indexes i
WHERE OBJECT_NAME(i.object_id) LIKE '%Jadwal_Kosong_Ruangan%'
  AND i.name IS NOT NULL
ORDER BY table_name, index_name;
```

---

## 🛠️ Troubleshooting

### Error: "Foreign key constraint failed"

**Penyebab:** Ada data di tabel Jadwal yang referensi ke Ruangan yang tidak ada

**Solusi:**
```sql
-- Cek data orphan
SELECT j.* 
FROM Jadwal j
LEFT JOIN Ruangan r ON r.id_ruangan = j.id_ruangan
WHERE r.id_ruangan IS NULL;

-- Fix: Update atau hapus data orphan
```

### Error: "Duplicate key violation"

**Penyebab:** Mencoba insert ruangan+tanggal yang sudah ada

**Solusi:**
```sql
-- Cek data existing
SELECT * FROM Jadwal_Kosong_Ruangan
WHERE id_ruangan = @id_ruangan
  AND hari_tanggal = @tanggal;

-- Gunakan UPDATE instead of INSERT
```

---

## 📚 Referensi

- Lihat juga: `INTEGRASI_CONSTRAINT_JADWAL_DOSEN.md` untuk pattern serupa pada dosen
- Database Schema: `database/06_setup_penjadwalan_tugas_akhir_lengkap.sql`
- Migration Script: `database/09_tambah_jadwal_kosong_ruangan.sql`

---

**Dibuat:** 9 Desember 2026  
**Status:** Ready for Review & Execution  
**Version:** 1.0.0
