# Test Plan: Perbaikan Bug Kepakaran Skripsi

## Informasi Testing
- **Bug ID**: Kepakaran Skripsi - Mahasiswa Tidak Sesuai
- **Tanggal Fix**: 10 Desember 2026
- **File yang Diubah**: `backend/src/repositories/topikSkripsi.repository.js`

---

## Skenario Test 1: Dosen - Hanya Lihat Mahasiswa Bimbingan Aktif

### Langkah-langkah:
1. Login sebagai **Dosen** (role: 'dosen')
2. Navigasi ke menu **"Kepakaran Skripsi"**
3. Lihat daftar mahasiswa yang ditampilkan

### Expected Result:
- ✅ Hanya menampilkan mahasiswa yang ada di **Tabel 1 (Daftar Bimbingan Aktif)**
- ✅ Mahasiswa yang ditampilkan memiliki status **"Disetujui"** di tabel `Pembimbing`
- ✅ Mahasiswa yang ditampilkan adalah mahasiswa dengan `nip` pembimbing = NIP dosen yang login
- ❌ **TIDAK** menampilkan mahasiswa dari Tabel 2 (status "Menunggu")
- ❌ **TIDAK** menampilkan mahasiswa yang dibimbing dosen lain
- ❌ **TIDAK** menampilkan mahasiswa yang tidak memiliki pembimbing

### Cara Verifikasi:
1. Buka halaman **"Mahasiswa Bimbingan"** terlebih dahulu
2. Catat semua NIM mahasiswa yang ada di **Tabel 1 - Daftar Mahasiswa Bimbingan Aktif**
3. Buka halaman **"Kepakaran Skripsi"**
4. Cocokkan: Mahasiswa di halaman Kepakaran Skripsi **HARUS** sama dengan mahasiswa di Tabel 1

### Test Data:
Contoh dari screenshot bug sebelumnya:
- **NIM di Tabel 1**: (Pastikan kosong atau ada mahasiswa tertentu)
- **NIM yang muncul di Kepakaran Skripsi sebelum fix**: L0542343, L0509090912, L200200001, dll
- **NIM yang seharusnya muncul setelah fix**: Hanya yang ada di Tabel 1

---

## Skenario Test 2: Admin/Staff - Lihat Semua Mahasiswa

### Langkah-langkah:
1. Login sebagai **Admin** atau **Staff** (role: 'admin' atau 'staff')
2. Navigasi ke menu **"Kepakaran Skripsi"**
3. Lihat daftar mahasiswa yang ditampilkan

### Expected Result:
- ✅ Menampilkan **SEMUA mahasiswa** tanpa filter pembimbing
- ✅ Tidak ada filtering berdasarkan NIP dosen
- ✅ Pagination bekerja dengan baik

---

## Skenario Test 3: Fitur Search

### Langkah-langkah:
1. Login sebagai **Dosen**
2. Navigasi ke menu **"Kepakaran Skripsi"**
3. Gunakan fitur **search** (cari berdasarkan nama atau NIM)

### Expected Result:
- ✅ Search hanya mencari di mahasiswa yang sudah difilter (mahasiswa bimbingan aktif)
- ✅ Tidak menampilkan mahasiswa di luar bimbingan aktif meskipun nama/NIM cocok dengan pencarian

### Test Cases:
| Search Query | Expected Behavior |
|--------------|-------------------|
| Nama mahasiswa di Tabel 1 | Muncul dalam hasil |
| NIM mahasiswa di Tabel 1 | Muncul dalam hasil |
| Nama mahasiswa BUKAN di Tabel 1 | **TIDAK** muncul |
| NIM mahasiswa BUKAN di Tabel 1 | **TIDAK** muncul |

---

## Skenario Test 4: Edge Cases

### Test Case 4.1: Dosen Tanpa Mahasiswa Bimbingan
**Setup**: Dosen baru atau dosen yang belum ada mahasiswa di Tabel 1
**Expected**: Halaman Kepakaran Skripsi menampilkan "Belum ada data yang tersedia"

### Test Case 4.2: Mahasiswa Pindah dari Tabel 2 ke Tabel 1
**Setup**: 
1. Dosen setujui mahasiswa dari Tabel 2 (Menunggu) → Tabel 1 (Disetujui)
2. Refresh halaman Kepakaran Skripsi

**Expected**: Mahasiswa yang baru disetujui **langsung muncul** di halaman Kepakaran Skripsi

### Test Case 4.3: Dosen Batalkan Mahasiswa dari Tabel 1
**Setup**:
1. Dosen batalkan mahasiswa dari Tabel 1
2. Refresh halaman Kepakaran Skripsi

**Expected**: Mahasiswa yang dibatalkan **hilang** dari halaman Kepakaran Skripsi

### Test Case 4.4: Mahasiswa dengan Status NULL
**Setup**: Data mahasiswa di tabel Pembimbing dengan status = NULL
**Expected**: Mahasiswa dengan status NULL **TIDAK** muncul di halaman Kepakaran Skripsi

---

## Skenario Test 5: Update Topik Kepakaran

### Langkah-langkah:
1. Login sebagai **Dosen**
2. Buka halaman **"Kepakaran Skripsi"**
3. Pilih mahasiswa dari daftar (harus mahasiswa di Tabel 1)
4. Klik tombol untuk update kepakaran
5. Pilih kepakaran dari dropdown (contoh: "Machine Learning")
6. Simpan perubahan

### Expected Result:
- ✅ Topik kepakaran berhasil disimpan
- ✅ Perubahan langsung terlihat di tabel
- ✅ **HANYA** bisa update mahasiswa yang ada di Tabel 1 bimbingan aktif

---

## Verifikasi Database

Untuk memverifikasi secara teknis, jalankan query SQL berikut:

### Query 1: Cek Mahasiswa yang Seharusnya Muncul untuk Dosen
```sql
-- Ganti 'NIP_DOSEN' dengan NIP dosen yang digunakan untuk testing
SELECT 
    m.nim,
    m.nama,
    m.judul,
    p.status AS status_pembimbing,
    p.nip AS nip_pembimbing,
    ts.topik AS kepakaran
FROM Mahasiswa m
INNER JOIN Pembimbing p ON m.nim = p.nim
LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
WHERE p.nip = 'NIP_DOSEN'
  AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
ORDER BY m.nim ASC;
```

### Query 2: Verifikasi Status di Tabel Pembimbing
```sql
-- Cek semua status untuk memastikan tidak ada anomali
SELECT 
    nip,
    nim,
    status,
    tanggal_pengajuan
FROM Pembimbing
WHERE nip = 'NIP_DOSEN'
ORDER BY status, tanggal_pengajuan;
```

---

## Checklist Testing

Gunakan checklist ini saat melakukan testing:

### Pre-Testing
- [ ] Backup database sebelum testing
- [ ] Pastikan server backend sudah running
- [ ] Pastikan frontend sudah running
- [ ] Siapkan user testing (dosen, admin, mahasiswa)

### Testing Dosen
- [ ] Test 1: Lihat halaman Kepakaran Skripsi
- [ ] Test 2: Verifikasi mahasiswa yang muncul sesuai Tabel 1
- [ ] Test 3: Coba fitur search
- [ ] Test 4: Update topik kepakaran mahasiswa
- [ ] Test 5: Coba dengan dosen yang tidak punya mahasiswa bimbingan

### Testing Admin/Staff
- [ ] Test 6: Lihat halaman Kepakaran Skripsi (harus muncul semua mahasiswa)
- [ ] Test 7: Verifikasi pagination
- [ ] Test 8: Coba fitur search

### Edge Cases
- [ ] Test 9: Mahasiswa pindah dari Tabel 2 ke Tabel 1
- [ ] Test 10: Mahasiswa dibatalkan dari Tabel 1
- [ ] Test 11: Status mahasiswa NULL atau invalid

### Verifikasi Database
- [ ] Jalankan Query 1 dan cocokkan dengan UI
- [ ] Jalankan Query 2 untuk melihat semua status pembimbing

---

## Kriteria Sukses

Testing dinyatakan **SUKSES** jika:
1. ✅ Dosen hanya melihat mahasiswa di Tabel 1 (Bimbingan Aktif, status "Disetujui")
2. ✅ Admin/Staff melihat semua mahasiswa
3. ✅ Fitur search bekerja dengan benar sesuai filter
4. ✅ Update topik kepakaran hanya bisa dilakukan untuk mahasiswa di Tabel 1
5. ✅ Semua edge cases ditangani dengan baik
6. ✅ Tidak ada error di console browser
7. ✅ Tidak ada error di log server backend

---

## Reporting Bug (Jika Masih Ada Masalah)

Jika setelah fix masih ada bug, laporkan dengan format:

**Deskripsi**:
[Jelaskan bug yang masih terjadi]

**Langkah Reproduksi**:
1. ...
2. ...
3. ...

**Expected**:
[Apa yang seharusnya terjadi]

**Actual**:
[Apa yang benar-benar terjadi]

**Screenshot**:
[Lampirkan screenshot]

**Data User Testing**:
- Role: ...
- NIP/Username: ...
- Browser: ...

**Server Logs**:
```
[Paste error logs dari backend]
```

**Browser Console**:
```
[Paste error logs dari browser]
```
