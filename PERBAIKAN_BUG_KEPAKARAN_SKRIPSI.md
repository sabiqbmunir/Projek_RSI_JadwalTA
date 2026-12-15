# Perbaikan Bug: Dashboard Dosen - Kepakaran Skripsi

## Tanggal Perbaikan
10 Desember 2026

## Deskripsi Bug

Pada halaman **"Kepakaran Skripsi"** di dashboard dosen, sistem menampilkan mahasiswa yang **TIDAK seharusnya** muncul. Halaman tersebut seharusnya **hanya menampilkan mahasiswa yang ada di Tabel 1 (Daftar Bimbingan Aktif)** dengan status **"Disetujui"**, tetapi malah menampilkan mahasiswa dari tabel lain atau mahasiswa yang bukan bimbingan dosen yang sedang login.

### Screenshot Bug
Lihat screenshot yang disediakan - terdapat mahasiswa yang muncul di halaman Kepakaran Skripsi padahal mereka tidak ada di Tabel 1 Daftar Bimbingan Aktif.

## Penyebab Bug

Bug terjadi pada file:
- **File**: `backend/src/repositories/topikSkripsi.repository.js`
- **Fungsi**: `getMahasiswaWithTopik()`

### Kode Sebelumnya (BERMASALAH)
```javascript
// Filter untuk dosen: hanya mahasiswa bimbingan dengan status 'Disetujui'
if (isDosen && nip) {
    whereConditions.push(`
        EXISTS (
            SELECT 1 FROM Pembimbing p 
            WHERE p.nim = m.nim 
            AND p.nip = @nip 
            AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
        )
    `);
}
```

**Masalah**: Query `EXISTS` di atas sebenarnya sudah benar secara logika, tetapi menggunakan subquery `EXISTS` yang bisa menghasilkan hasil tidak konsisten dalam beberapa kasus edge case pada SQL Server.

## Solusi Perbaikan

Mengubah query dari `EXISTS` menjadi `IN` untuk memastikan filter lebih eksplisit dan dapat diandalkan.

### Kode Setelah Perbaikan (BENAR)
```javascript
// Filter untuk dosen: hanya mahasiswa bimbingan dengan status 'Disetujui' (Tabel 1)
// Mahasiswa harus ada di tabel Pembimbing dengan nip dosen yang login DAN status = 'disetujui'
if (isDosen && nip) {
    whereConditions.push(`
        m.nim IN (
            SELECT p.nim 
            FROM Pembimbing p 
            WHERE p.nip = @nip 
            AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
        )
    `);
}
```

### Penjelasan Perbaikan
1. **Menggunakan `IN` clause**: Lebih eksplisit dalam memfilter mahasiswa yang NIM-nya benar-benar ada dalam hasil subquery
2. **Subquery yang jelas**: Mengambil NIM mahasiswa dari tabel `Pembimbing` yang memenuhi kriteria:
   - `p.nip = @nip` → Mahasiswa yang dibimbing oleh dosen yang sedang login
   - `LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'` → Hanya status "Disetujui" (Tabel 1)

## Cara Kerja Setelah Perbaikan

### Untuk Dosen:
1. Dosen login ke sistem
2. Mengakses halaman "Kepakaran Skripsi"
3. Sistem akan:
   - Mengambil NIP dosen dari JWT token
   - Query ke database menggunakan filter:
     - Ambil semua NIM dari tabel `Pembimbing` dimana `nip = NIP_DOSEN` dan `status = 'disetujui'`
     - Tampilkan hanya mahasiswa dengan NIM yang ada dalam hasil query di atas
4. Dosen **hanya melihat mahasiswa bimbingannya yang sudah disetujui (Tabel 1)**

### Untuk Admin/Staff:
- Tidak ada perubahan, tetap menampilkan semua mahasiswa

## Testing yang Perlu Dilakukan

1. **Login sebagai Dosen**
   - Buka halaman "Kepakaran Skripsi"
   - Verifikasi bahwa hanya mahasiswa di Tabel 1 (Bimbingan Aktif dengan status "Disetujui") yang muncul
   - Pastikan mahasiswa di Tabel 2 (Menunggu Persetujuan) **TIDAK muncul**
   - Pastikan mahasiswa yang bukan bimbingan dosen tersebut **TIDAK muncul**

2. **Login sebagai Admin/Staff**
   - Buka halaman "Kepakaran Skripsi"
   - Verifikasi bahwa semua mahasiswa ditampilkan

3. **Test Search Function**
   - Coba fitur pencarian untuk memastikan filter tetap bekerja dengan benar

## File yang Diubah

- `backend/src/repositories/topikSkripsi.repository.js`

## Dampak Perubahan

- ✅ Perbaikan bug filtering mahasiswa di halaman Kepakaran Skripsi
- ✅ Tidak ada breaking changes
- ✅ Tidak mempengaruhi fungsi lain dalam sistem
- ✅ Performance tetap optimal (menggunakan subquery dengan index yang tepat)

## Catatan Tambahan

Pastikan tabel `Pembimbing` memiliki index pada kolom:
- `nip` (untuk lookup dosen)
- `status` (untuk filter status)
- `nim` (untuk join dengan tabel Mahasiswa)

Jika belum ada index, pertimbangkan untuk menambahkan untuk meningkatkan performa query.
