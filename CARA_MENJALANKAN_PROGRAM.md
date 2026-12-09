# Cara Menjalankan Program Setelah Perubahan

Tanggal: 9 Desember 2026

---

## ✅ Status Perubahan

Semua perubahan sudah **TERSIMPAN** dan siap dijalankan:

### Fitur Re-upload Dokumen (5 file)
- ✅ `backend/src/repositories/dokumen.repository.js` - tersimpan 8:01 PM
- ✅ `backend/src/services/dokumen.service.js` - tersimpan 8:01 PM
- ✅ `frontend/src/components/DokumenShared.jsx` - tersimpan 8:02 PM
- ✅ `frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx` - tersimpan 8:03 PM
- ✅ `backend/test_reupload_logic.js` - file baru untuk testing

### Fitur Pesan Internal (3 file)
- ✅ `backend/src/services/pesan.service.js` - tersimpan 9:05 PM
- ✅ `backend/src/services/email.service.js` - tersimpan 9:05 PM
- ✅ `backend/src/config/swagger.js` - tersimpan 9:05 PM

---

## 🚀 Langkah Menjalankan Program

### 1. Pastikan Database Sudah Running

```powershell
# Cek apakah SQL Server sudah berjalan
# Buka SQL Server Management Studio (SSMS) atau Azure Data Studio
# Connect ke database "PenjadwalanTA"
```

### 2. Jalankan Backend

```powershell
# Buka terminal/PowerShell di folder backend
cd C:\PROJEK_RSI_PENJADWALAN\backend

# Pastikan environment variables sudah diatur di .env
# Minimal yang diperlukan:
# - DB_SERVER=localhost
# - DB_DATABASE=PenjadwalanTA
# - DB_USER=sa (atau user SQL Server Anda)
# - DB_PASSWORD=your_password
# - JWT_SECRET=your_secret_key
# - SMTP_* (hanya untuk forgot password)

# Jalankan backend
npm start

# Atau mode development (auto-restart saat file berubah)
npm run dev
```

**Expected Output:**
```
Server berjalan di port 5000
Database terhubung: PenjadwalanTA
Swagger UI tersedia di http://localhost:5000/api-docs
```

### 3. Jalankan Frontend

```powershell
# Buka terminal/PowerShell BARU di folder frontend
cd C:\PROJEK_RSI_PENJADWALAN\frontend

# Jalankan frontend development server
npm run dev
```

**Expected Output:**
```
VITE v8.3.8  ready in 500 ms

➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

### 4. Buka Browser

```
http://localhost:5173
```

---

## 🧪 Testing Perubahan

### A. Test Fitur Re-upload Dokumen

#### 1. **Test Logic (Backend)**
```powershell
cd C:\PROJEK_RSI_PENJADWALAN\backend
node test_reupload_logic.js
```

**Expected Output:**
```
=== Test Re-upload Logic ===

--- Case 1: Upload pertama kali (belum ada dokumen) ---
✅ Audit action correct: DOKUMEN_PENDAFTARAN_UPLOADED
✅ Reupload flag correct: false
✅ Test PASSED

--- Case 2: Re-upload dokumen reject ---
✅ Audit action correct: DOKUMEN_PENDAFTARAN_REUPLOADED
✅ Reupload flag correct: true
✅ Old document metadata included in audit payload
✅ Test PASSED

--- Case 3: Duplicate dokumen dengan status Diproses ---
✅ Error handling correct: ERR-DOC-DUPLICATE (409)
✅ Test PASSED

--- Case 4: Duplicate dokumen dengan status approve ---
✅ Error handling correct: ERR-DOC-DUPLICATE (409)
✅ Test PASSED

=== Test Summary ===
Total: 4
Passed: 4
Failed: 0

✅ ALL TESTS PASSED!
```

#### 2. **Test UI (Frontend - Manual)**

**Langkah:**
1. Login sebagai mahasiswa (NIM: L0225036 atau NIM yang sudah ada di database)
2. Navigate ke menu "Upload Berkas" → pilih Sempro/Semhas/Sidang TA
3. Upload dokumen "Berkas Pendaftaran" (PDF/DOC/DOCX)
4. Logout, login sebagai SuperAdmin
5. Navigate ke menu "Dokumen Mahasiswa"
6. **Reject** dokumen tersebut (klik tombol Reject)
7. Logout, login kembali sebagai mahasiswa
8. Navigate ke menu "Upload Berkas"
9. Lihat daftar dokumen → dokumen dengan status **"Rejected"** (badge merah)
10. Klik tombol **"Upload Ulang"** (warna amber/kuning)
11. Modal terbuka → pilih file baru → klik "Upload Sekarang"
12. Verifikasi:
    - ✅ Modal tertutup
    - ✅ Notifikasi muncul: "Dokumen ... berhasil diupload ulang! Dokumen lama telah dihapus."
    - ✅ Daftar dokumen refresh otomatis
    - ✅ Dokumen baru muncul dengan status "Diproses" (badge abu-abu)
    - ✅ Dokumen lama hilang dari daftar

**Verifikasi Database:**
```sql
-- Cek dokumen baru tersimpan
SELECT TOP 10 * 
FROM Dokumen_Pendaftaran_Sempro 
WHERE jenis_dokumen = 'Berkas Pendaftaran'
ORDER BY tanggal_upload DESC;

-- Cek audit log re-upload
SELECT TOP 10 
    jenis_aksi, 
    user_email, 
    new_values, 
    waktu_dibuat 
FROM Log_audit 
WHERE jenis_aksi = 'DOKUMEN_PENDAFTARAN_REUPLOADED'
ORDER BY waktu_dibuat DESC;
```

---

### B. Test Fitur Pesan Internal (Tanpa Email)

#### 1. **Test Kirim Pesan (Manual)**

**Langkah:**
1. Login sebagai mahasiswa (NIM: L0225036)
2. Navigate ke menu **"Pesan"**
3. Klik **"Tulis Pesan Baru"** atau **"Compose"**
4. Pilih penerima dosen dari dropdown (misalnya fauzi@staff.uns.ac.id)
5. Isi:
   - Subject: "Konsultasi Bab 3"
   - Body: "Pak, saya ingin konsultasi progress bab 3. Kapan bisa bertemu?"
6. Klik **"Kirim Pesan"**
7. Verifikasi:
   - ✅ Notifikasi muncul: **"Pesan berhasil dikirim ke Dr. Fauzi (fauzi@staff.uns.ac.id). Penerima dapat membaca pesan di menu Pesan."**
   - ✅ Pesan muncul di tab **"Sent"** milik mahasiswa
   - ❌ **CEK EMAIL fauzi@staff.uns.ac.id → TIDAK ADA EMAIL MASUK** (ini yang diharapkan)

8. Logout mahasiswa, login sebagai dosen (email: fauzi@staff.uns.ac.id)
9. Navigate ke menu **"Pesan"**
10. Verifikasi:
    - ✅ Pesan dari mahasiswa muncul di tab **"Inbox"**
    - ✅ Badge "unread" muncul (jika ada fitur badge)
    - ✅ Klik pesan → dapat dibaca isinya

#### 2. **Test Balas Pesan**

**Langkah:**
1. Masih login sebagai dosen
2. Klik pesan dari mahasiswa di Inbox
3. Klik **"Balas"** (atau compose baru ke mahasiswa tersebut)
4. Isi balasan → Kirim
5. Verifikasi:
   - ✅ Notifikasi: "Pesan berhasil dikirim ke M. Sabiq Badrul Munir..."
   - ✅ Logout dosen, login mahasiswa → pesan balasan ada di Inbox mahasiswa
   - ❌ **CEK EMAIL mahasiswa → TIDAK ADA EMAIL** (ini yang diharapkan)

#### 3. **Test Forgot Password (EMAIL TETAP AKTIF)**

**PENTING:** Pastikan konfigurasi SMTP sudah benar di `.env`:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="SI Penjadwalan TA <your-email@gmail.com>"
```

**Langkah:**
1. Logout semua user
2. Di halaman login, klik **"Lupa Password?"**
3. Input email yang terdaftar (misalnya sabiq@student.uns.ac.id)
4. Klik **"Kirim Link Reset"**
5. Verifikasi:
   - ✅ Notifikasi: "Email konfirmasi reset password telah dikirim ke sabiq@student.uns.ac.id"
   - ✅ **CEK EMAIL sabiq@student.uns.ac.id → HARUS ADA EMAIL MASUK** dengan subject "[SI-Penjadwalan TA] Konfirmasi Reset Kata Sandi"
   - ✅ Buka email → klik link konfirmasi
   - ✅ Browser redirect ke halaman set password baru
   - ✅ Set password baru → Login dengan password baru berhasil

**Jika email forgot password TIDAK dikirim:**
- Cek konfigurasi SMTP di `.env`
- Cek log console backend (ada error SMTP?)
- Pastikan SMTP_PASS adalah **App Password** (bukan password email biasa) untuk Gmail

---

## 🔍 Verifikasi Database

### Cek Tabel Pesan
```sql
-- Lihat pesan terbaru
SELECT TOP 20 
    p.id_pesan,
    p.pengirim_role,
    p.pengirim_id,
    p.penerima_role,
    p.penerima_id,
    p.header,
    p.status_dibaca,
    p.tanggal_kirim
FROM Pesan p
ORDER BY p.tanggal_kirim DESC;
```

### Cek Audit Log Pesan
```sql
-- Lihat audit log pengiriman pesan
SELECT TOP 20 
    jenis_aksi,
    user_email,
    new_values,
    waktu_dibuat
FROM Log_audit
WHERE jenis_aksi = 'PESAN_SENT'
ORDER BY waktu_dibuat DESC;
```

**Expected:** Field `new_values` berisi JSON dengan detail pengirim + penerima, **TIDAK ADA** field `email_sent`.

### Cek Audit Log Re-upload Dokumen
```sql
-- Lihat audit log re-upload dokumen
SELECT TOP 10 
    jenis_aksi,
    user_email,
    new_values,
    waktu_dibuat
FROM Log_audit
WHERE jenis_aksi = 'DOKUMEN_PENDAFTARAN_REUPLOADED'
ORDER BY waktu_dibuat DESC;
```

**Expected:** Field `new_values` berisi JSON dengan metadata dokumen lama (old_id_dokumen, old_nama_file, old_status) + dokumen baru.

---

## 🐛 Troubleshooting

### Backend tidak bisa start

**Error: "Database connection failed"**
```powershell
# Cek SQL Server berjalan
# Cek kredensial di .env
# Cek firewall tidak block port 1433
```

**Error: "Port 5000 already in use"**
```powershell
# Kill proses yang pakai port 5000
Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process -Force

# Atau ganti port di backend/server.js atau .env
```

### Frontend tidak bisa start

**Error: "Port 5173 already in use"**
```powershell
# Kill proses yang pakai port 5173
Get-Process -Id (Get-NetTCPConnection -LocalPort 5173).OwningProcess | Stop-Process -Force
```

### Upload dokumen gagal

**Error: "File path tidak valid"**
- Pastikan folder `C:\PROJEK_RSI_PENJADWALAN\uploads\dokumen_mahasiswa\` ada
- Jika tidak ada, buat manual atau backend akan create otomatis saat upload pertama

### Email forgot password tidak terkirim

**Error: "SMTP configuration not found"**
- Pastikan semua variabel SMTP_* sudah diisi di `.env`
- Untuk Gmail, pastikan menggunakan **App Password**, bukan password email biasa
- Aktifkan "Less secure app access" atau gunakan OAuth2 (advanced)

---

## 📋 Checklist Sebelum Production

- [ ] Database PenjadwalanTA sudah ada dan running
- [ ] Semua tabel sudah dibuat (Pesan, Log_audit, Dokumen_Pendaftaran_*, dll)
- [ ] Konfigurasi `.env` sudah benar (DB, JWT, SMTP)
- [ ] Backend dapat start tanpa error
- [ ] Frontend dapat start tanpa error
- [ ] Test manual fitur re-upload dokumen: PASSED
- [ ] Test manual fitur pesan internal: PASSED
- [ ] Test manual forgot password: PASSED
- [ ] Verifikasi audit log tersimpan dengan benar
- [ ] Backup database sebelum deploy production

---

## 📞 Bantuan Lebih Lanjut

Jika ada masalah atau pertanyaan, refer ke dokumentasi:

1. **Fitur Re-upload Dokumen:**
   - `IMPLEMENTASI_REUPLOAD.md` (detail lengkap)
   - `RINGKASAN_PERUBAHAN.md` (ringkasan)

2. **Fitur Pesan Internal:**
   - `PERUBAHAN_FITUR_PESAN.md` (detail lengkap)
   - `RINGKASAN_PESAN.md` (ringkasan)

3. **Testing:**
   - `backend/test_reupload_logic.js` (automated test)

---

**Status:** ✅ Semua file sudah tersimpan dan siap dijalankan!

**Last Updated:** 9 Desember 2026, 9:15 PM
