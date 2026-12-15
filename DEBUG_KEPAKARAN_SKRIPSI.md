# Debug Panduan: Bug Kepakaran Skripsi Masih Menampilkan Mahasiswa yang Salah

## Status
Bug masih terjadi setelah fix pertama. Perlu debugging lebih lanjut.

## Langkah Debugging

### 1. Cek Log Backend

Setelah login sebagai dosen dan membuka halaman "Kepakaran Skripsi", **periksa log di console backend**. Anda harus melihat output seperti ini:

```
[TopikSkripsi] getMahasiswaWithTopik - DEBUG: {
  isDosen: true/false,
  nip: 'NIP_DOSEN',
  role: 'dosen',
  normalizedRole: 'dosen',
  hasNip: true/false,
  nipValue: 'NIP_DOSEN'
}
[TopikSkripsi] WHERE clause: WHERE ...
[TopikSkripsi] Will apply NIP filter: true/false
[TopikSkripsi] NIP filter applied to count query: NIP_DOSEN
[TopikSkripsi] Count Query: SELECT COUNT(*) ...
[TopikSkripsi] Total mahasiswa: X
[TopikSkripsi] NIP filter applied to data query: NIP_DOSEN
[TopikSkripsi] Data Query: SELECT m.nim, m.nama ...
[TopikSkripsi] Data fetched: X rows
[TopikSkripsi] First 3 NIMs: ['NIM1', 'NIM2', 'NIM3']
```

### 2. Analisis Output Log

Periksa nilai-nilai berikut di log:

#### Scenario A: `isDosen = false`
**Masalah**: Role tidak terdeteksi sebagai dosen
**Penyebab Kemungkinan**:
- Role di JWT token bukan 'dosen' (mungkin 'Dosen', 'DOSEN', atau nilai lain)
- Role mengandung kata 'admin' atau 'staff' sehingga terfilter

**Solusi**:
1. Cek nilai `role` dan `normalizedRole` di log
2. Pastikan role di database untuk user dosen adalah 'dosen' (lowercase)
3. Jika role berbeda, kita perlu update logika normalisasi

#### Scenario B: `hasNip = false` atau `nipValue = null`
**Masalah**: NIP tidak ada di JWT token
**Penyebab Kemungkinan**:
- Field NIP di database kosong untuk user dosen
- JWT token tidak include field `nip`

**Solusi**:
1. Cek tabel Dosen, pastikan NIP ter-isi
2. Logout dan login ulang untuk refresh JWT token
3. Cek payload JWT token

#### Scenario C: `isDosen = true` DAN `hasNip = true` tapi filter tidak bekerja
**Masalah**: Query SQL tidak mengembalikan hasil yang benar
**Penyebab Kemungkinan**:
- Data di tabel Pembimbing tidak sesuai format
- Status bukan 'Disetujui' (mungkin ada typo atau spasi)
- NIP di tabel Pembimbing tidak match dengan NIP dosen

**Solusi**:
Jalankan query manual di database:

```sql
-- 1. Cek data pembimbing untuk dosen tertentu
SELECT * FROM Pembimbing WHERE nip = 'GANTI_DENGAN_NIP_DOSEN';

-- 2. Cek status pembimbing
SELECT 
    nip, 
    nim, 
    status,
    LEN(status) AS status_length,
    LOWER(LTRIM(RTRIM(ISNULL(status, '')))) AS normalized_status
FROM Pembimbing 
WHERE nip = 'GANTI_DENGAN_NIP_DOSEN';

-- 3. Cek mahasiswa yang seharusnya muncul
SELECT 
    m.nim,
    m.nama,
    p.status,
    LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) AS normalized_status
FROM Mahasiswa m
INNER JOIN Pembimbing p ON m.nim = p.nim
WHERE p.nip = 'GANTI_DENGAN_NIP_DOSEN';

-- 4. Test query yang dipakai di kode
SELECT 
    m.nim,
    m.nama,
    m.judul
FROM Mahasiswa m
WHERE m.nim IN (
    SELECT p.nim 
    FROM Pembimbing p 
    WHERE p.nip = 'GANTI_DENGAN_NIP_DOSEN'
    AND LOWER(LTRIM(RTRIM(ISNULL(p.status, '')))) = 'disetujui'
);
```

### 3. Cek JWT Token

Untuk melihat isi JWT token:

1. **Di Browser Console** (F12):
```javascript
// Ambil token dari localStorage
const token = localStorage.getItem('token');
console.log('Token:', token);

// Decode JWT (hanya payload, tidak verify signature)
function parseJwt(token) {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
}

console.log('JWT Payload:', parseJwt(token));
```

2. **Verifikasi field-field berikut ada di JWT**:
   - `nip`: Harus terisi untuk dosen
   - `role`: Harus berisi 'dosen' atau variannya
   - `user_type`: Mungkin 'dosen'

### 4. Cek Database Langsung

```sql
-- Cek user dosen yang login
SELECT * FROM Dosen WHERE email = 'EMAIL_DOSEN_YANG_LOGIN';

-- Cek tabel Pembimbing
SELECT TOP 10 * FROM Pembimbing;

-- Cek distinct status di Pembimbing
SELECT DISTINCT status, COUNT(*) AS jumlah
FROM Pembimbing
GROUP BY status;

-- Cek mahasiswa bimbingan aktif untuk dosen tertentu
SELECT 
    p.nip,
    d.nama AS nama_dosen,
    p.nim,
    m.nama AS nama_mahasiswa,
    p.status,
    p.tanggal_pengajuan
FROM Pembimbing p
JOIN Dosen d ON p.nip = d.nip
JOIN Mahasiswa m ON p.nim = m.nim
WHERE p.nip = 'GANTI_DENGAN_NIP_DOSEN'
ORDER BY p.status, p.tanggal_pengajuan;
```

## Kemungkinan Root Cause

Berdasarkan screenshot yang diberikan:

### Hipotesis 1: Role Detection Gagal
- Log akan menunjukkan `isDosen = false`
- Ini berarti role tidak terdeteksi sebagai 'dosen'
- **Fix**: Update logika deteksi role

### Hipotesis 2: NIP Tidak Ada
- Log akan menunjukkan `hasNip = false` atau `nipValue = null`
- Ini berarti NIP tidak di-pass ke backend
- **Fix**: Pastikan NIP ada di JWT dan database

### Hipotesis 3: Data Pembimbing Tidak Konsisten
- Log akan menunjukkan query SQL yang benar, tapi hasil salah
- Ini berarti data di tabel Pembimbing bermasalah
- **Fix**: Clean up data di tabel Pembimbing

### Hipotesis 4: Status Typo atau Format Salah
- Status di tabel Pembimbing bukan "Disetujui" persis
- Mungkin ada spasi ekstra, huruf besar/kecil berbeda
- **Fix**: Normalize semua status di database

## Action Items

1. ✅ **[SUDAH DILAKUKAN]** Tambah logging detail di repository
2. ⏳ **[TUNGGU]** Restart backend server
3. ⏳ **[TUNGGU]** Login sebagai dosen, buka halaman Kepakaran Skripsi
4. ⏳ **[TUNGGU]** Salin semua log dari backend console
5. ⏳ **[TUNGGU]** Analisis log berdasarkan panduan di atas
6. ⏳ **[TUNGGU]** Jalankan SQL queries untuk verifikasi data

## Cara Restart Backend

```bash
# Jika menggunakan PM2
pm2 restart penjadwalan-backend
pm2 logs penjadwalan-backend --lines 100

# Jika running manual dengan npm/node
# Tekan Ctrl+C untuk stop
# Lalu jalankan lagi:
cd backend
npm start

# Atau dengan nodemon (jika tersedia)
npm run dev
```

## Report Back

Setelah melakukan debugging, **laporkan hasil berikut**:

1. **Log Output** dari backend console (copy semua line yang dimulai dengan `[TopikSkripsi]`)
2. **JWT Payload** yang didapat dari browser console
3. **Hasil Query SQL** dari database untuk dosen yang sedang login
4. **Screenshot** halaman Kepakaran Skripsi yang masih salah

Dengan informasi ini, kita bisa identifikasi root cause pasti dan memberikan fix yang tepat.
