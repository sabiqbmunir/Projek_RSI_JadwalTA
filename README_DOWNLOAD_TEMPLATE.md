# 📥 Fitur Download Template Formulir Pendaftaran

> Mahasiswa dapat mengunduh template formulir pendaftaran Sempro dan Sidang TA langsung dari aplikasi

---

## ✨ Fitur

- ✅ Download template formulir Sempro (FORM-TA-03)
- ✅ Download template formulir Sidang TA (FORM-TA-04)
- ✅ Tombol "Unduh Template" di halaman upload berkas
- ✅ Public API endpoint (tidak perlu login)
- ✅ Security: Whitelist filename, path traversal prevention

---

## 🚀 Quick Start

### 1. Pastikan Server Running

```bash
cd backend
npm start
```

### 2. Test Download

**Via UI (Mahasiswa):**
1. Login sebagai Mahasiswa
2. Menu **"Upload Berkas" → "Sempro"**
3. Klik tombol **"Unduh Template"** (hijau, kanan atas)
4. File otomatis terdownload

**Via API (Direct):**
```bash
# Download template Sempro
curl -O http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt

# Download template Sidang TA
curl -O http://localhost:3000/api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt
```

---

## 📂 File Structure

```
backend/
├── public/
│   └── templates/
│       ├── FORM-TA-03-Pendaftaran-Sempro.txt       ← Template Sempro
│       └── FORM-TA-04-Pendaftaran-Sidang-TA.txt    ← Template Sidang TA
└── src/
    └── routes/
        └── template.routes.js                       ← Download API

frontend/
└── src/
    ├── utils/
    │   └── downloadHelper.js                        ← Download utility
    └── components/
        └── mahasiswa/
            └── MahasiswaUploadBerkas.jsx            ← Button UI
```

---

## 🔌 API Endpoints

### GET /api/v1/templates

List semua template tersedia.

**Response:**
```json
{
  "status": "success",
  "data": [
    {
      "id": "sempro",
      "filename": "FORM-TA-03-Pendaftaran-Sempro.txt",
      "name": "Form Pendaftaran Seminar Proposal",
      "downloadUrl": "/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt"
    },
    {
      "id": "sidang-ta",
      "filename": "FORM-TA-04-Pendaftaran-Sidang-TA.txt",
      "name": "Form Pendaftaran Sidang Akhir",
      "downloadUrl": "/api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt"
    }
  ]
}
```

### GET /api/v1/templates/:filename

Download file template.

**Example:**
```bash
GET /api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt
```

---

## 🎨 UI

### Button "Unduh Template"

Lokasi: Kanan atas card "Upload Berkas"

**Visual:**
```
┌────────────────────────────────────────────────┐
│ Upload Berkas — Sempro      [📥 Unduh Template]│
├────────────────────────────────────────────────┤
│ Pilih berkas dari perangkat Anda              │
│ Format: PDF / DOC / DOCX (Maks 20MB)          │
│                                                │
│              [📁 Pilih File]                   │
└────────────────────────────────────────────────┘
```

**Style:**
- Warna: Hijau (emerald-500)
- Icon: Download dari lucide-react
- Hover effect: Darker green

---

## 🧪 Testing

### ✅ Test Checklist

- [ ] Backend server running di port 3000
- [ ] File template ada di `backend/public/templates/`
- [ ] Login sebagai Mahasiswa
- [ ] Menu "Upload Berkas" → "Sempro" terbuka
- [ ] Button "Unduh Template" muncul
- [ ] Klik button → File terdownload
- [ ] Notifikasi "Template berhasil diunduh!" muncul
- [ ] Ulangi untuk "Sidang TA"

---

## 📄 Template Content

### FORM-TA-03 (Sempro)

- Nama Mahasiswa
- NIM
- Program Studi
- Semester & Tahun Ajaran
- Judul Proposal
- Kandidat Dosen Pembimbing
- Tanda tangan

### FORM-TA-04 (Sidang TA)

- Nama Mahasiswa
- NIM
- Program Studi
- Semester & Tahun Ajaran
- Judul Tugas Akhir
- Dosen Pembimbing 1 & 2
- Tanda tangan

---

## 🔒 Security

1. **Whitelist Filename** - Hanya filename yang diizinkan bisa didownload
2. **Path Traversal Prevention** - Gunakan `path.join()` untuk prevent attack
3. **File Existence Check** - Validasi file ada sebelum serve

---

## 🐛 Troubleshooting

| Problem | Solution |
|---------|----------|
| Button tidak muncul | Hard refresh (Ctrl+Shift+R) |
| Download 404 | Check backend running & file template ada |
| CORS error | Check `CLIENT_URL` di `.env`, restart backend |
| File corrupt | Check encoding UTF-8 |

---

## 📚 Documentation

Dokumentasi lengkap: **[IMPLEMENTASI_DOWNLOAD_TEMPLATE.md](./IMPLEMENTASI_DOWNLOAD_TEMPLATE.md)**

---

## ✅ Summary

| Item | Status |
|------|--------|
| Template files created | ✅ |
| API endpoint working | ✅ |
| Frontend button added | ✅ |
| Download functionality | ✅ |
| Security implemented | ✅ |
| Documentation complete | ✅ |

**Status:** 🟢 Production Ready

---

**Happy Downloading! 📥**
