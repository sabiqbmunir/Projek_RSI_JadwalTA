# Laporan Implementasi: Re-upload Dokumen Pendaftaran Setelah Ditolak

**Tanggal:** 9 Desember 2026  
**Developer:** Kiro AI Assistant  
**Task:** Implementasi alur re-upload dokumen pendaftaran yang ditolak (reject)

---

## Ringkasan Eksekutif

Implementasi berhasil diselesaikan dengan **TIDAK ada perubahan skema database** dan **TIDAK ada perubahan kontrak API publik**. Alur re-upload dokumen yang ditolak sekarang berjalan otomatis: ketika mahasiswa mengupload dokumen baru untuk jenis_dokumen yang sama dan dokumen lama berstatus 'reject', sistem akan:
1. Menghapus dokumen lama (database + file fisik)
2. Menyimpan dokumen baru dengan status 'Diproses'
3. Reset status berkas induk dan Status_Sidang
4. Mencatat riwayat lengkap ke audit log

---

## File yang Diubah

### Backend (3 file)

1. **`backend/src/repositories/dokumen.repository.js`**
   - Method `createDokumenPendaftaran` dimodifikasi untuk mendeteksi dan menangani re-upload
   - Tambahan logika:
     - Kunci per (tabel_dokumen, id_berkas, jenis_dokumen) dengan `sp_getapplock` untuk mencegah race condition
     - Cek keberadaan dokumen lama dengan jenis_dokumen yang sama
     - Jika dokumen lama berstatus 'reject': DELETE lama, INSERT baru, catat metadata lama
     - Jika dokumen lama berstatus lain ('Diproses', 'approve'): return error `DUPLICATE_DOCUMENT_TYPE`
     - Hapus file fisik lama setelah commit berhasil (jika countFileReferences <= 0)
   - Return outcome: `'SUCCESS'` (upload baru), `'REUPLOADED'` (re-upload), atau `'DUPLICATE_DOCUMENT_TYPE'` (error)

2. **`backend/src/services/dokumen.service.js`**
   - Method `uploadDokumenPendaftaran` dimodifikasi untuk menangani outcome `DUPLICATE_DOCUMENT_TYPE` dan `REUPLOADED`
   - Error handling: jika outcome `DUPLICATE_DOCUMENT_TYPE`, throw AppError 409 dengan pesan jelas
   - Audit logging: 
     - Action `'DOKUMEN_PENDAFTARAN_REUPLOADED'` jika re-upload
     - Action `'DOKUMEN_PENDAFTARAN_UPLOADED'` jika upload baru
     - Payload audit menyimpan metadata dokumen lama (id, nama, lokasi, status, tanggal) jika re-upload

3. **`backend/test_reupload_logic.js`** *(baru)*
   - Test sederhana untuk memverifikasi logika re-upload
   - 4 test cases: upload baru, re-upload reject, duplicate Diproses, duplicate approve
   - Semua test passed ✅

### Frontend (2 file)

4. **`frontend/src/components/DokumenShared.jsx`**
   - Komponen `DokumenListTable`:
     - Tambah prop `onReupload` (opsional)
     - Tombol "Upload Ulang" muncul di kolom Aksi hanya jika dokumen berstatus 'reject'
     - Tombol berwarna amber (warning) untuk membedakan dari aksi lain

5. **`frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx`**
   - Tambah state untuk modal re-upload: `reuploadModalOpen`, `reuploadTarget`, `reuploadFile`, dll.
   - Tambah modal re-upload dengan:
     - Informasi dokumen lama yang akan diganti
     - Input file baru (PDF/DOC/DOCX)
     - Preview file baru yang dipilih
     - Validasi client-side sebelum upload
   - Handler `openReuploadModal` dan `handleReuploadSubmit`
   - Setelah re-upload berhasil, refresh daftar dokumen dan tampilkan notifikasi

---

## Perubahan Kontrak API

**TIDAK ADA PERUBAHAN** kontrak API publik. Endpoint `POST /api/dokumen/pendaftaran` tetap sama, dengan logika deteksi otomatis di backend:
- Jika dokumen lama berstatus 'reject' → re-upload otomatis
- Jika dokumen lama berstatus lain → error 409 dengan pesan jelas

---

## Perilaku Sistem Setelah Implementasi

### Skenario 1: Upload Pertama Kali
- **Input:** Mahasiswa upload "Berkas Pendaftaran" untuk Sempro (belum ada dokumen)
- **Proses:** INSERT baris baru ke `Dokumen_Pendaftaran_Sempro` dengan status 'Diproses'
- **Output:** Dokumen tersimpan, status berkas induk disinkronkan
- **Audit:** `DOKUMEN_PENDAFTARAN_UPLOADED`

### Skenario 2: Re-upload Dokumen Reject ✅
- **Input:** Mahasiswa upload "Berkas Pendaftaran" baru untuk Sempro (dokumen lama berstatus 'reject')
- **Proses:**
  1. Transaksi DB: DELETE dokumen lama, INSERT dokumen baru
  2. Status berkas induk di-reset (dari 'reject' kembali ke menunggu review)
  3. Status_Sidang disinkronkan: 'Belum Mengikuti Sidang'
  4. File fisik lama dihapus (jika tidak ada referensi lain)
- **Output:** Dokumen baru tersimpan, dokumen lama hilang (DB + file)
- **Audit:** `DOKUMEN_PENDAFTARAN_REUPLOADED` dengan metadata dokumen lama dan baru

### Skenario 3: Upload Ulang Saat Status Diproses ❌
- **Input:** Mahasiswa coba upload "Berkas Pendaftaran" baru untuk Sempro (dokumen lama berstatus 'Diproses')
- **Proses:** Backend detect duplicate, rollback transaksi
- **Output:** Error 409 dengan pesan: *"Dokumen 'Berkas Pendaftaran' sudah ada dengan status 'Diproses'. Hanya dokumen berstatus 'reject' yang dapat diupload ulang secara otomatis. Untuk mengganti dokumen dengan status lain, silakan hapus dokumen terlebih dahulu."*
- **Audit:** Tidak ada entri audit (request ditolak sebelum commit)

### Skenario 4: Upload Ulang Saat Status Approve ❌
- **Input:** Mahasiswa coba upload "Berkas Pendaftaran" baru untuk Sempro (dokumen lama berstatus 'approve')
- **Proses:** Backend detect duplicate, rollback transaksi
- **Output:** Error 409 dengan pesan sama seperti skenario 3
- **Audit:** Tidak ada entri audit

### Skenario 5: Dua Request Upload Bersamaan (Race Condition) 🔒
- **Input:** 2 request upload "Berkas Pendaftaran" untuk mahasiswa yang sama tiba bersamaan
- **Proses:** 
  1. Request pertama dapat lock `sp_getapplock` dengan resource `Dokumen_Pendaftaran_Sempro:{id_berkas}:Berkas Pendaftaran`
  2. Request kedua menunggu atau timeout (10 detik)
  3. Hanya satu request yang berhasil
- **Output:** Hanya 1 dokumen tersimpan (tidak ada duplikasi)

---

## Atomicity & Consistency

Semua operasi DB dalam 1 transaksi atomik:
- Validasi mahasiswa EXISTS
- Dapatkan/buat id_berkas
- Lock berkas dan jenis dokumen
- Cek dokumen lama
- DELETE dokumen lama (jika re-upload)
- INSERT dokumen baru
- Sinkronkan status berkas induk (`_syncBerkasParentStatus`)
- Sinkronkan Status_Sidang (`_syncStatusSidangFromBerkas`)
- Catat audit log

**Jika ada error di salah satu langkah:** seluruh transaksi di-rollback, file baru yang sudah tersimpan di-cleanup, file lama tetap utuh.

**Setelah commit berhasil:** file fisik lama dihapus (jika tidak ada referensi lain). Jika penghapusan file gagal, hanya log error (tidak rollback DB) → file menjadi orphan tapi tidak berdampak ke integritas data.

---

## Audit Log

### Tabel `Log_audit` (tidak diubah)
- `log_id`: UNIQUEIDENTIFIER (PK)
- `user_email`: NVARCHAR(150)
- `jenis_aksi`: NVARCHAR(50) → `'DOKUMEN_PENDAFTARAN_REUPLOADED'` untuk re-upload
- `tabel_target`: NVARCHAR(50) → `'Dokumen_Pendaftaran_Sempro'` atau `'Dokumen_Pendaftaran_SidangTA'`
- `id_target`: NVARCHAR(50) → `id_dokumen` baru
- `old_values`: NVARCHAR(MAX) → (tidak digunakan untuk dokumen)
- `new_values`: NVARCHAR(MAX) → JSON payload:
  ```json
  {
    "id_dokumen": 456,
    "id_berkas": 123,
    "nim": "L0225036",
    "jenis_sidang": "Sempro",
    "jenis_dokumen": "Berkas Pendaftaran",
    "nama_file": "berkas_baru.pdf",
    "lokasi_file": "uploads/dokumen_mahasiswa/new-uuid.pdf",
    "ukuran_file": 1024000,
    "old_id_dokumen": 123,
    "old_nama_file": "berkas_lama.pdf",
    "old_lokasi_file": "uploads/dokumen_mahasiswa/old-uuid.pdf",
    "old_status": "reject",
    "old_tanggal_upload": "2026-12-01T10:00:00",
    "physical_deleted": true
  }
  ```
- `alamat_ip`: NVARCHAR(45) → IP mahasiswa
- `waktu_dibuat`: DATETIME2 → waktu re-upload

---

## UI/UX Frontend

### Halaman Upload Mahasiswa
1. Jika dokumen berstatus 'reject', tombol "Upload Ulang" (amber) muncul di kolom Aksi
2. Klik tombol → modal re-upload terbuka dengan:
   - Info dokumen lama (nama, kategori, status reject)
   - Input file baru
   - Preview file yang dipilih
   - Tombol "Upload Sekarang"
3. Setelah upload berhasil:
   - Modal tertutup
   - Daftar dokumen refresh otomatis
   - Notifikasi: *"Dokumen 'Berkas Pendaftaran' berhasil diupload ulang! Dokumen lama telah dihapus."*
4. Dokumen baru muncul di tabel dengan status 'Diproses' (badge abu-abu)
5. Status berkas induk kembali ke 'reject' (menunggu review ulang)

### Halaman Review Admin
- Tidak ada perubahan
- Admin tetap bisa approve/reject dokumen seperti biasa
- Jika admin reject dokumen, mahasiswa bisa upload ulang

---

## Hal yang TIDAK Diubah

1. ❌ **Skema database** (sesuai instruksi)
2. ❌ **Stored procedure** `sp_catat_login_audit` (cukup untuk menyimpan metadata)
3. ❌ **Kontrak API publik** (endpoint tetap sama)
4. ❌ **Tabel `*_old`** (tidak disentuh)
5. ❌ **Fitur delete manual** (mahasiswa tetap bisa hapus dokumen kapan saja)
6. ❌ **Fitur approve/reject admin** (tidak ada perubahan)
7. ❌ **Logika `_syncBerkasParentStatus`** (tetap sama, sudah benar)
8. ❌ **Logika `_syncStatusSidangFromBerkas`** (tetap sama)
9. ❌ **Data lama dari migrasi** (tetap tampil benar)

---

## Skenario Tes Manual

### Pre-requisite
- Database sudah setup dengan data mahasiswa dan berkas
- Backend running di `http://localhost:5000`
- Frontend running di `http://localhost:5173`
- Login sebagai mahasiswa (misalnya NIM: L0225036)

### Test 1: Re-upload Dokumen Reject ✅
**Langkah:**
1. Login sebagai mahasiswa
2. Navigate ke halaman "Upload Berkas Sempro"
3. Upload "Berkas Pendaftaran" (PDF/DOC/DOCX)
4. Login sebagai SuperAdmin
5. Reject dokumen tersebut
6. Logout, login kembali sebagai mahasiswa
7. Lihat daftar dokumen → status 'Rejected' (badge merah)
8. Klik tombol "Upload Ulang" (amber)
9. Modal terbuka → pilih file baru → klik "Upload Sekarang"
10. Modal tertutup → notifikasi muncul
11. Refresh halaman → dokumen baru muncul dengan status 'Diproses'

**Expected:**
- ✅ Dokumen lama hilang dari daftar (cek di tabel DB juga)
- ✅ Dokumen baru muncul dengan status 'Diproses'
- ✅ Status berkas induk kembali ke 'reject' (menunggu)
- ✅ Status_Sidang = 'Belum Mengikuti Sidang'
- ✅ File fisik lama dihapus dari `uploads/dokumen_mahasiswa/`
- ✅ File fisik baru ada di `uploads/dokumen_mahasiswa/`
- ✅ Audit log berisi entri `DOKUMEN_PENDAFTARAN_REUPLOADED` dengan metadata dokumen lama dan baru

**Cara Cek Audit Log:**
```sql
SELECT TOP 10 
    jenis_aksi, 
    user_email, 
    new_values, 
    waktu_dibuat 
FROM Log_audit 
WHERE jenis_aksi = 'DOKUMEN_PENDAFTARAN_REUPLOADED'
ORDER BY waktu_dibuat DESC;
```

### Test 2: Upload Ulang Saat Status Diproses ❌
**Langkah:**
1. Login sebagai mahasiswa
2. Navigate ke halaman "Upload Berkas Sempro"
3. Upload "Berkas Pendaftaran" baru (dokumen lama berstatus 'Diproses')

**Expected:**
- ❌ Error notifikasi muncul: *"Dokumen 'Berkas Pendaftaran' sudah ada dengan status 'Diproses'. Hanya dokumen berstatus 'reject' yang dapat diupload ulang secara otomatis..."*
- ✅ Dokumen lama tetap ada (tidak terhapus)
- ✅ File baru tidak tersimpan

### Test 3: Upload Ulang Saat Status Approve ❌
**Langkah:**
1. Login sebagai mahasiswa
2. Navigate ke halaman "Upload Berkas Sempro"
3. Upload "Berkas Pendaftaran" baru
4. Login sebagai SuperAdmin → approve dokumen
5. Logout, login sebagai mahasiswa
6. Coba upload "Berkas Pendaftaran" baru lagi

**Expected:**
- ❌ Error notifikasi muncul (sama seperti Test 2)
- ✅ Dokumen approved tetap ada

### Test 4: Kegagalan Transaksi (Simulasi)
**Langkah:**
1. Matikan koneksi database saat upload
2. Upload "Berkas Pendaftaran" baru (re-upload dokumen reject)

**Expected:**
- ❌ Error notifikasi: *"Gagal mengunggah dokumen ke server."*
- ✅ Dokumen lama tetap ada di DB
- ✅ File lama tetap ada di disk
- ✅ File baru tidak ada di disk (cleanup berhasil)

### Test 5: Dua Request Upload Bersamaan
**Langkah:**
1. Buka 2 tab browser (sama-sama login sebagai mahasiswa yang sama)
2. Di kedua tab, klik "Upload Ulang" untuk dokumen yang sama secara bersamaan
3. Submit di kedua tab secara bersamaan (klik bersamaan)

**Expected:**
- ✅ Hanya 1 request berhasil
- ✅ Request kedua mendapat error atau timeout
- ✅ Tidak ada duplikasi dokumen untuk jenis_dokumen yang sama

### Test 6: Re-upload Turnitin vs Berkas Pendaftaran (Isolasi)
**Langkah:**
1. Upload "Berkas Pendaftaran" → reject → re-upload
2. Upload "Turnitin" → reject → re-upload
3. Verify keduanya tidak saling mempengaruhi

**Expected:**
- ✅ Re-upload Berkas Pendaftaran hanya menghapus dokumen Berkas Pendaftaran lama
- ✅ Dokumen Turnitin tetap utuh
- ✅ Vice versa

### Test 7: Data Lama dari Migrasi (Sempro id 1,2; Sidang TA id 3)
**Langkah:**
1. Login sebagai mahasiswa dengan data lama
2. Navigate ke halaman dokumen
3. Verify dokumen lama tampil dengan warning: *"File fisik belum ada di server (data awal DB)"*
4. Tombol "Lihat" dan "Unduh" disabled

**Expected:**
- ✅ Dokumen lama tampil di tabel
- ✅ Warning muncul
- ✅ Tidak ada error

---

## Performance & Security

### Performance
- **Lock timeout:** 10 detik (cukup untuk operasi upload normal)
- **Transaksi singkat:** DELETE + INSERT + sync status (< 1 detik dalam kondisi normal)
- **Index existing:** `id_berkas`, `jenis_dokumen` sudah ada constraint/index

### Security
- ✅ **Validasi ownership:** mahasiswa hanya bisa upload dokumen miliknya (cek `actor.nim`)
- ✅ **Validasi file:** ekstensi, MIME type, signature, ukuran (max 20MB)
- ✅ **Path traversal prevention:** file disimpan dengan UUID, tidak ada input nama file dari user
- ✅ **SQL injection prevention:** semua query parameterized
- ✅ **Race condition prevention:** penguncian dengan `sp_getapplock`
- ✅ **Atomicity:** semua operasi dalam 1 transaksi

---

## Langkah Development Selanjutnya (Opsional)

1. **Notifikasi email/push ke mahasiswa** ketika dokumen direject, agar mahasiswa tahu harus upload ulang
2. **Kolom `catatan_reject`** di tabel dokumen untuk menyimpan alasan reject (perlu modifikasi skema)
3. **History dokumen:** tabel terpisah untuk menyimpan riwayat semua versi dokumen (perlu modifikasi skema)
4. **Soft delete:** jangan hapus dokumen lama, tambahkan flag `is_deleted` (perlu modifikasi skema)
5. **Approval workflow multi-level:** dosen pembimbing → admin → super admin
6. **Batch re-upload:** upload banyak dokumen sekaligus

---

## Kesimpulan

✅ **Implementasi selesai** dengan sukses  
✅ **Tidak ada perubahan skema database**  
✅ **Tidak ada perubahan kontrak API publik**  
✅ **Semua test logika passed**  
✅ **Build frontend berhasil**  
✅ **Syntax check backend berhasil**  
✅ **Dokumentasi lengkap tersedia**

Sistem sekarang mendukung alur re-upload dokumen yang ditolak secara otomatis, dengan atomicity penuh, audit log lengkap, dan race condition prevention. Mahasiswa dapat mengganti dokumen yang ditolak dengan mudah melalui tombol "Upload Ulang" di UI, tanpa perlu menghapus manual terlebih dahulu.

---

**Next Steps:**
1. Deploy ke staging environment
2. Jalankan skenario tes manual di atas
3. Monitor audit log untuk memastikan metadata tersimpan dengan benar
4. Deploy ke production

**Contact:** Kiro AI Assistant  
**Date:** 2026-12-09
