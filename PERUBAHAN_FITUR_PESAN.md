# Laporan Perubahan: Fitur Pesan Internal (Tanpa Email Notification)

**Tanggal:** 9 Desember 2026  
**Developer:** Kiro AI Assistant  
**Task:** Ubah fitur pesan agar dikelola sepenuhnya oleh backend (database), tidak lagi menggunakan layanan email. Email hanya untuk forgot password.

---

## Ringkasan Perubahan

Fitur **Pesan Internal** (menu Pesan di aplikasi) sekarang sepenuhnya dikelola oleh backend melalui tabel `Pesan` di database, **TIDAK LAGI** mengirim notifikasi email ke penerima.

**Layanan Email (SMTP)** sekarang **HANYA** digunakan untuk:
- ✅ **Forgot Password** (kirim email konfirmasi reset password)

**Pesan Internal** (inbox/outbox):
- ✅ Disimpan di tabel `Pesan` (database)
- ✅ Penerima dapat membaca pesan di menu **Pesan** di aplikasi
- ❌ **TIDAK** ada notifikasi email ke penerima
- ❌ **TIDAK** ada email salinan pesan

---

## File yang Diubah (3 file)

### 1. **`backend/src/services/pesan.service.js`**

**Perubahan:**
- ❌ Hapus import `email.service`
- ❌ Hapus panggilan `emailService.sendPesanNotification()`
- ✅ Update message response: "Pesan berhasil dikirim ke {nama}. Penerima dapat membaca pesan di menu Pesan."
- ✅ Audit log tetap mencatat pengiriman pesan (tanpa flag `email_sent`)

**Before:**
```javascript
const emailService = require('./email.service');

// ...

const emailNotification = await emailService.sendPesanNotification({...});

await authRepository.logAudit(sender.email, 'PESAN_SENT', ip, {
    id_pesan: saved.id_pesan,
    penerima_email: recipient.email,
    email_sent: emailNotification.sent
});

let message;
if (emailNotification.sent) {
    message = `Pesan berhasil disimpan dan notifikasi email terkirim ke ${recipient.email}.`;
} else if (emailNotification.skipped) {
    message = `Pesan tersimpan ke kotak masuk ${recipient.email} di web (notifikasi SMTP belum aktif...)`;
} else {
    message = `Pesan tersimpan... namun notifikasi email gagal dikirim...`;
}
```

**After:**
```javascript
// Tidak ada import email.service

await authRepository.logAudit(sender.email, 'PESAN_SENT', ip, {
    id_pesan: saved.id_pesan,
    pengirim_nama: sender.nama,
    pengirim_email: sender.email,
    penerima_nama: recipient.nama,
    penerima_email: recipient.email,
    header: header.trim()
});

return {
    data: {...},
    message: `Pesan berhasil dikirim ke ${recipient.nama} (${recipient.email}). Penerima dapat membaca pesan di menu Pesan.`
};
```

---

### 2. **`backend/src/services/email.service.js`**

**Perubahan:**
- ✅ Tambahkan komentar header jelas: **"Service ini HANYA digunakan untuk forgot password"**
- ✅ Method `sendPesanNotification` di-deprecate (disisakan untuk backward compatibility, return skipped)
- ✅ Method `sendPasswordResetConfirmation` tetap aktif (untuk forgot password)

**Komentar Header Baru:**
```javascript
/**
 * Email Service
 * 
 * Service ini HANYA digunakan untuk fitur forgot password (reset password).
 * Fitur pesan internal (menu Pesan) TIDAK menggunakan email notification,
 * sepenuhnya dikelola oleh backend melalui database (tabel Pesan).
 * 
 * Konfigurasi SMTP diperlukan untuk fitur forgot password agar email konfirmasi
 * reset password dapat dikirim ke pengguna.
 */
```

**Method `sendPesanNotification` (deprecated):**
```javascript
/**
 * [DEPRECATED - TIDAK DIGUNAKAN LAGI]
 * Method ini tidak lagi digunakan. Fitur pesan internal sepenuhnya dikelola
 * melalui database (tabel Pesan) tanpa notifikasi email.
 * 
 * Disisakan untuk backward compatibility jika ada kode lama yang masih referensi.
 */
async sendPesanNotification({...}) {
    console.warn('[DEPRECATED] sendPesanNotification tidak lagi digunakan...');
    return {
        sent: false,
        skipped: true,
        reason: 'Fitur pesan internal tidak menggunakan email notification (dikelola sepenuhnya oleh database).'
    };
}
```

---

### 3. **`backend/src/config/swagger.js`**

**Perubahan:**
- ✅ Update tag description dari `'Pesan & Email'` menjadi `'Pesan Internal'`

**Before:**
```javascript
{ name: 'Pesan & Email', description: 'Pesan antar-akun di web + notifikasi email SMTP keluar' }
```

**After:**
```javascript
{ name: 'Pesan Internal', description: 'Pesan antar-akun di aplikasi (inbox/outbox dikelola oleh database, tanpa notifikasi email)' }
```

---

## File yang TIDAK Diubah

✅ **Controllers** (`pesan.controller.js`) - sudah sesuai, tidak perlu diubah  
✅ **Repositories** (`pesan.repository.js`) - sudah sesuai  
✅ **Routes** (`pesan.routes.js`) - sudah sesuai  
✅ **Validators** (`pesan.validator.js`) - sudah sesuai  
✅ **Auth Service** (`auth.service.js`) - tetap menggunakan email service untuk forgot password  
✅ **Tabel Database** - tidak ada perubahan skema

---

## Perilaku Sistem Setelah Perubahan

### Skenario 1: Mahasiswa Kirim Pesan ke Dosen ✅

**Before:**
1. Mahasiswa kirim pesan via menu Pesan
2. Backend simpan ke tabel `Pesan`
3. Backend kirim email notification ke dosen (jika SMTP configured)
4. Dosen terima email + dapat baca di menu Pesan

**After:**
1. Mahasiswa kirim pesan via menu Pesan
2. Backend simpan ke tabel `Pesan`
3. ~~Backend kirim email notification~~ ❌ **TIDAK ADA EMAIL**
4. Dosen dapat baca pesan di menu Pesan (harus login aplikasi)

**Response Message:**
```
"Pesan berhasil dikirim ke Dr. Fauzi (fauzi@staff.uns.ac.id). Penerima dapat membaca pesan di menu Pesan."
```

---

### Skenario 2: Dosen Kirim Pesan ke Mahasiswa ✅

**After:**
1. Dosen kirim pesan via menu Pesan
2. Backend simpan ke tabel `Pesan`
3. Mahasiswa dapat baca pesan di menu Pesan (harus login aplikasi)
4. **TIDAK ADA** email notification

---

### Skenario 3: User Lupa Password ✅ (TETAP PAKAI EMAIL)

**Tidak Berubah:**
1. User klik "Lupa Password"
2. Input email → klik "Kirim Link Reset"
3. Backend kirim email konfirmasi reset password via SMTP
4. User buka link di email → konfirmasi → set password baru

**Email Service Tetap Aktif untuk Forgot Password!**

---

## Audit Log

Audit log untuk pengiriman pesan tetap dicatat dengan detail lebih lengkap:

**Before:**
```json
{
  "id_pesan": 123,
  "penerima_email": "fauzi@staff.uns.ac.id",
  "email_sent": true
}
```

**After:**
```json
{
  "id_pesan": 123,
  "pengirim_nama": "M. Sabiq Badrul Munir",
  "pengirim_email": "sabiq@student.uns.ac.id",
  "penerima_nama": "Dr. Fauzi",
  "penerima_email": "fauzi@staff.uns.ac.id",
  "header": "Konsultasi Bab 3"
}
```

Field `email_sent` dihapus karena sudah tidak relevan.

---

## UI/UX Frontend

**Tidak ada perubahan** di frontend. Menu Pesan tetap berfungsi seperti biasa:
- ✅ Inbox menampilkan pesan masuk
- ✅ Sent menampilkan pesan terkirim
- ✅ Compose pesan via form
- ✅ Mark as read saat buka pesan

**Perbedaan:**
- ❌ Penerima **TIDAK** akan terima email notification
- ✅ Penerima harus **login ke aplikasi** untuk baca pesan baru

---

## Testing

### Manual Test

**Test 1: Kirim Pesan Internal**
1. Login sebagai mahasiswa (NIM: L0225036)
2. Navigate ke menu **Pesan**
3. Klik "Tulis Pesan Baru"
4. Pilih penerima dosen (misalnya fauzi@staff.uns.ac.id)
5. Isi subject dan body pesan
6. Klik "Kirim Pesan"

**Expected:**
- ✅ Notifikasi muncul: "Pesan berhasil dikirim ke Dr. Fauzi (fauzi@staff.uns.ac.id). Penerima dapat membaca pesan di menu Pesan."
- ✅ Pesan muncul di **Sent** milik mahasiswa
- ✅ Logout mahasiswa, login sebagai dosen → pesan muncul di **Inbox** dosen
- ❌ **TIDAK ADA** email dikirim ke fauzi@staff.uns.ac.id (cek inbox email, harus kosong)

**Test 2: Balas Pesan**
1. Login sebagai dosen yang terima pesan di Test 1
2. Buka pesan dari mahasiswa di Inbox
3. Klik "Balas" (atau compose baru ke mahasiswa)
4. Kirim balasan

**Expected:**
- ✅ Notifikasi: "Pesan berhasil dikirim ke M. Sabiq Badrul Munir..."
- ✅ Mahasiswa dapat baca balasan di Inbox (setelah login)
- ❌ **TIDAK ADA** email ke mahasiswa

**Test 3: Forgot Password (EMAIL TETAP AKTIF)**
1. Logout semua user
2. Di halaman login, klik "Lupa Password?"
3. Input email (misalnya sabiq@student.uns.ac.id)
4. Klik "Kirim Link Reset"

**Expected:**
- ✅ Email konfirmasi reset password **TETAP DIKIRIM** ke sabiq@student.uns.ac.id
- ✅ Email berisi link konfirmasi reset password
- ✅ User buka link → set password baru

### Automated Test (Syntax Check)

```bash
cd backend
node -c src/services/pesan.service.js
node -c src/services/email.service.js
```

**Result:**
```
✅ Syntax check passed (exit code 0)
```

---

## Konfigurasi SMTP

**Before:**
- SMTP config diperlukan untuk:
  - Kirim notifikasi pesan internal ✉️
  - Kirim email forgot password ✉️

**After:**
- SMTP config **HANYA** diperlukan untuk:
  - Kirim email forgot password ✉️

**File `.env` di Backend:**
```env
# SMTP Config (HANYA untuk forgot password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="SI Penjadwalan TA UNS <your-email@gmail.com>"
```

**Jika SMTP tidak dikonfigurasi:**
- ❌ Forgot password **TIDAK AKAN BERFUNGSI** (email konfirmasi gagal dikirim)
- ✅ Fitur pesan internal **TETAP BERFUNGSI** (tidak terpengaruh)

---

## Alasan Perubahan

### Keuntungan Sistem Pesan Internal Tanpa Email:

1. **Simplicity**
   - Tidak perlu konfigurasi SMTP untuk fitur pesan
   - Tidak ada dependency ke layanan email eksternal
   - Tidak ada edge case email bounce/spam/gagal

2. **Privacy & Security**
   - Pesan sensitif (konsultasi TA, feedback, dll) tidak keluar dari sistem
   - Tidak ada risiko email di-intercept atau leak
   - Control penuh atas data pesan

3. **Performance**
   - Tidak ada latency kirim email (0.5-5 detik per email)
   - Tidak ada retry logic untuk email gagal
   - Database query jauh lebih cepat

4. **User Experience**
   - User terbiasa dengan sistem inbox internal (seperti LinkedIn, Facebook Messages)
   - Tidak ada spam email notification yang mengganggu
   - Semua komunikasi terpusat di aplikasi

5. **Cost**
   - Tidak perlu bayar SMTP service (SendGrid, Mailgun, AWS SES)
   - Tidak ada quota limit email per hari/bulan

### Kapan Email Masih Diperlukan:

✅ **Forgot Password** - critical notification yang perlu dikirim ke email eksternal karena user tidak bisa login

---

## Migration Notes

**Tidak ada migrasi data diperlukan**. Tabel `Pesan` sudah ada dan lengkap.

**Pesan lama** yang dikirim sebelum perubahan ini:
- ✅ Tetap ada di database
- ✅ Tetap dapat dibaca di menu Pesan
- ✅ Audit log lama tetap valid (field `email_sent` diabaikan)

---

## Dokumentasi API (Swagger)

Tag `Pesan & Email` diubah menjadi `Pesan Internal` di Swagger UI dengan description:
```
"Pesan antar-akun di aplikasi (inbox/outbox dikelola oleh database, tanpa notifikasi email)"
```

Endpoint tidak berubah:
- `GET /api/pesan` - Get inbox & sent messages
- `GET /api/pesan/contacts` - Get contact list
- `POST /api/pesan` - Send message (tanpa email notification)
- `PATCH /api/pesan/:id/read` - Mark as read

---

## Backward Compatibility

✅ **Fully backward compatible**
- Semua endpoint API tidak berubah
- Request/response schema tidak berubah
- Frontend tidak perlu diubah (hanya response message yang berbeda)
- Pesan lama tetap dapat dibaca

**Breaking Changes:** NONE

---

## Next Steps (Opsional)

Jika di masa depan ingin menambahkan notifikasi untuk pesan baru:

1. **In-app Notification Badge** (recommended)
   - Frontend polling endpoint `GET /api/pesan/unread-count`
   - Backend return jumlah pesan belum dibaca
   - Tampilkan badge merah di icon menu Pesan

2. **WebSocket Real-time Notification** (advanced)
   - Setup Socket.io di backend
   - Kirim event `new_message` ke penerima yang sedang online
   - Frontend tampilkan toast notification

3. **Optional Email Notification** (user preference)
   - Tambah kolom `email_notification_enabled` di tabel user
   - User bisa toggle on/off notifikasi email di profil
   - Jika enabled, kirim email notification seperti sebelumnya

---

## Kesimpulan

✅ **Perubahan selesai** dengan sukses  
✅ **Fitur pesan internal** sepenuhnya dikelola oleh database  
✅ **Email service** hanya untuk forgot password  
✅ **Tidak ada breaking changes**  
✅ **Syntax check passed**  
✅ **Backward compatible**

Sistem sekarang lebih sederhana, lebih cepat, dan lebih aman. User tetap dapat mengirim dan menerima pesan internal seperti biasa, hanya saja penerima harus login ke aplikasi untuk membaca pesan baru (tidak ada email notification).

---

**Contact:** Kiro AI Assistant  
**Date:** 2026-12-09
