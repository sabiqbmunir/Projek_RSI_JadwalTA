# Ringkasan Perubahan: Re-upload Dokumen Pendaftaran

## Status: ✅ SELESAI

## File yang Diubah (5 file)

### Backend (3 file)
1. **`backend/src/repositories/dokumen.repository.js`**
   - Method `createDokumenPendaftaran` sekarang mendeteksi dokumen lama
   - Jika dokumen lama berstatus 'reject' → DELETE lama, INSERT baru
   - Jika dokumen lama berstatus lain → error 409
   - Lock race condition dengan `sp_getapplock`

2. **`backend/src/services/dokumen.service.js`**
   - Method `uploadDokumenPendaftaran` handle outcome `REUPLOADED`
   - Audit log: `DOKUMEN_PENDAFTARAN_REUPLOADED` dengan metadata lama & baru
   - Error handling untuk duplicate dokumen non-reject

3. **`backend/test_reupload_logic.js`** *(baru)*
   - Test sederhana untuk verifikasi logika
   - 4 test cases, semua passed ✅

### Frontend (2 file)
4. **`frontend/src/components/DokumenShared.jsx`**
   - Tambah prop `onReupload` di `DokumenListTable`
   - Tombol "Upload Ulang" (amber) muncul untuk dokumen reject

5. **`frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx`**
   - Modal re-upload dengan info dokumen lama
   - Handler untuk buka modal dan submit re-upload
   - Refresh daftar setelah re-upload berhasil

## Perilaku Baru

### ✅ Re-upload Dokumen Reject (OTOMATIS)
- Mahasiswa upload dokumen baru untuk jenis_dokumen yang sama
- Jika dokumen lama berstatus 'reject':
  - DELETE dokumen lama (DB + file fisik)
  - INSERT dokumen baru dengan status 'Diproses'
  - Reset status berkas induk ke menunggu
  - Catat audit log lengkap

### ❌ Upload Duplikat (ERROR)
- Jika dokumen lama berstatus 'Diproses' atau 'approve':
  - Error 409: "Dokumen sudah ada, hanya reject yang bisa diupload ulang otomatis"
  - Mahasiswa harus hapus manual terlebih dahulu

## UI Frontend
- Tombol "Upload Ulang" (warna amber) muncul di baris dokumen reject
- Klik tombol → modal re-upload terbuka
- Pilih file baru → submit → dokumen lama terhapus, dokumen baru tersimpan

## Audit Log
- Action: `DOKUMEN_PENDAFTARAN_REUPLOADED`
- Payload: metadata dokumen lama (id, nama, lokasi, status) + dokumen baru
- Kolom `new_values` di tabel `Log_audit` cukup panjang (NVARCHAR(MAX))

## Testing
- ✅ Syntax check backend: PASSED
- ✅ Build frontend: PASSED
- ✅ Test logika (4 cases): PASSED
- 📋 Test manual: lihat `IMPLEMENTASI_REUPLOAD.md` bagian "Skenario Tes Manual"

## Tidak Diubah
- ❌ Skema database (sesuai instruksi)
- ❌ Kontrak API publik (endpoint tetap sama)
- ❌ Stored procedure
- ❌ Fitur delete manual
- ❌ Fitur approve/reject admin

## Dokumentasi Lengkap
Lihat **`IMPLEMENTASI_REUPLOAD.md`** untuk:
- Penjelasan detail setiap perubahan
- Skenario tes manual lengkap (7 test cases)
- Diagram alur logika
- Query SQL untuk cek audit log
- Langkah deployment

---

**Ready for staging deployment!** 🚀
