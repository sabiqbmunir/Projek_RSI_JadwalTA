# Implementasi Download Template Formulir Pendaftaran

## 📋 Overview

Fitur ini memungkinkan mahasiswa untuk mengunduh template formulir pendaftaran (Sempro dan Sidang TA) langsung dari aplikasi.

---

## 🎯 Fitur yang Diimplementasikan

1. ✅ **Template Files** - File template formulir dalam format text
2. ✅ **Download API** - Endpoint untuk download template
3. ✅ **Frontend Button** - Tombol "Unduh Template" di halaman upload berkas
4. ✅ **Helper Function** - Utility untuk download file

---

## 📦 File-File yang Dibuat/Dimodifikasi

### Backend

#### 1. Template Files
- `backend/public/templates/FORM-TA-03-Pendaftaran-Sempro.txt`
- `backend/public/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt`

#### 2. Routes
- `backend/src/routes/template.routes.js` (**NEW**)
  - `GET /api/v1/templates` - List semua template
  - `GET /api/v1/templates/:filename` - Download template

#### 3. Main Routes
- `backend/src/routes/index.js` (**MODIFIED**)
  - Tambah route `/templates`

### Frontend

#### 1. Helper Function
- `frontend/src/utils/downloadHelper.js` (**NEW**)
  - `downloadFile()` - Download file dari URL
  - `downloadTemplate()` - Download template berdasarkan tipe
  - `getTemplateList()` - Get list template

#### 2. Component
- `frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx` (**MODIFIED**)
  - Import `downloadTemplate`
  - Handler `handleDownloadTemplate()`
  - Button "Unduh Template" di header card

---

## 🚀 Cara Menggunakan

### 1. Backend (Pastikan Server Running)

```bash
cd backend
npm start
```

### 2. Frontend (Pastikan Dev Server Running)

```bash
cd frontend
npm run dev
```

### 3. Test Download Template

**Via Browser (Mahasiswa):**

1. Login sebagai Mahasiswa
2. Klik menu **"Upload Berkas"**
3. Pilih submenu **"Sempro"** atau **"Sidang TA"**
4. Klik tombol **"Unduh Template"** (tombol hijau di kanan atas card)
5. File template akan otomatis terdownload

**Via API (Direct):**

```bash
# List semua template
curl http://localhost:3000/api/v1/templates

# Download template Sempro
curl -O http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt

# Download template Sidang TA
curl -O http://localhost:3000/api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt
```

---

## 📄 Template Content

### Template Sempro (FORM-TA-03)

```
═══════════════════════════════════════════════════════════════════════════
                            FORM TA-03
═══════════════════════════════════════════════════════════════════════════

                FORM PENDAFTARAN SEMINAR PROPOSAL TUGAS AKHIR

Saya yang bertanda tangan di bawah ini:

Nama Mahasiswa      : _____________________________________________
NIM                 : _____________________________________________
Program Studi       : _____________________________________________
Semester            : _____ Tahun Ajaran : 20____/20____
Judul Proposal      : _____________________________________________
                      _____________________________________________
                      _____________________________________________
Kandidat Dosen Pembimbing (jika ada):
                      _____________________________________________
NIP                 : _____________________________________________

Mendaftar untuk Seminar Proposal Tugas Akhir.

Surakarta, _____________ 20...

                                                    Pendaftar,

                                                    ________________________
                                                    NIM: __________________
```

### Template Sidang TA (FORM-TA-04)

```
═══════════════════════════════════════════════════════════════════════════
                            FORM TA-04
═══════════════════════════════════════════════════════════════════════════

                FORM PENDAFTARAN SIDANG AKHIR TUGAS AKHIR

Saya yang bertanda tangan di bawah ini:

Nama Mahasiswa      : _____________________________________________
NIM                 : _____________________________________________
Program Studi       : _____________________________________________
Semester            : _____ Tahun Ajaran : 20____/20____
Judul Tugas Akhir   : _____________________________________________
                      _____________________________________________
                      _____________________________________________
Dosen Pembimbing 1  : _____________________________________________
NIP                 : _____________________________________________
Dosen Pembimbing 2  : _____________________________________________
NIP                 : _____________________________________________

Mendaftar untuk Sidang Akhir Tugas Akhir.

Surakarta, _____________ 20...

                                                    Pendaftar,

                                                    ________________________
                                                    NIM: __________________
```

---

## 🔌 API Endpoints

### 1. GET /api/v1/templates

List semua template yang tersedia.

**Auth:** Public (tidak perlu token)

**Response:**
```json
{
  "status": "success",
  "data": [
    {
      "id": "sempro",
      "filename": "FORM-TA-03-Pendaftaran-Sempro.txt",
      "name": "Form Pendaftaran Seminar Proposal",
      "description": "Template formulir pendaftaran untuk Seminar Proposal (Sempro)",
      "downloadUrl": "/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt"
    },
    {
      "id": "sidang-ta",
      "filename": "FORM-TA-04-Pendaftaran-Sidang-TA.txt",
      "name": "Form Pendaftaran Sidang Akhir",
      "description": "Template formulir pendaftaran untuk Sidang Akhir Tugas Akhir",
      "downloadUrl": "/api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt"
    }
  ],
  "message": "Daftar template berhasil diambil",
  "errors": []
}
```

### 2. GET /api/v1/templates/:filename

Download file template.

**Auth:** Public (tidak perlu token)

**Params:**
- `filename` - Nama file template (whitelist only)

**Allowed Filenames:**
- `FORM-TA-03-Pendaftaran-Sempro.txt`
- `FORM-TA-04-Pendaftaran-Sidang-TA.txt`

**Response:**
- Content-Type: `text/plain; charset=utf-8`
- Content-Disposition: `attachment; filename="..."`
- Body: File content

**Error Responses:**
```json
// 404 - Template tidak ditemukan
{
  "status": "error",
  "message": "Template tidak ditemukan",
  "errors": []
}

// 404 - File tidak ada
{
  "status": "error",
  "message": "File template tidak ditemukan",
  "errors": []
}

// 500 - Server error
{
  "status": "error",
  "message": "Gagal mengunduh template",
  "errors": ["error details"]
}
```

---

## 🔒 Security

### 1. Whitelist Filenames

Hanya filename yang ada di whitelist yang bisa didownload:

```javascript
const allowedTemplates = [
  'FORM-TA-03-Pendaftaran-Sempro.txt',
  'FORM-TA-04-Pendaftaran-Sidang-TA.txt',
];
```

### 2. Path Traversal Prevention

Menggunakan `path.join()` untuk prevent path traversal attack:

```javascript
const filePath = path.join(__dirname, '../../public/templates', filename);
```

### 3. File Existence Check

Check apakah file benar-benar ada sebelum serve:

```javascript
if (!fs.existsSync(filePath)) {
  return res.status(404).json({...});
}
```

---

## 🧪 Testing

### Test 1: Download via UI

**Steps:**
1. Login sebagai Mahasiswa
2. Menu "Upload Berkas" → "Sempro"
3. Klik tombol "Unduh Template"

**Expected:**
- File `Form-Pendaftaran-Sempro.txt` terdownload
- Notifikasi "Template berhasil diunduh!" muncul

### Test 2: Download via API

**Steps:**
```bash
curl http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt \
  -o test-download.txt
```

**Expected:**
- File `test-download.txt` terbuat
- Content sesuai dengan template

### Test 3: List Templates

**Steps:**
```bash
curl http://localhost:3000/api/v1/templates
```

**Expected:**
```json
{
  "status": "success",
  "data": [
    {
      "id": "sempro",
      "filename": "FORM-TA-03-Pendaftaran-Sempro.txt",
      ...
    },
    {
      "id": "sidang-ta",
      "filename": "FORM-TA-04-Pendaftaran-Sidang-TA.txt",
      ...
    }
  ]
}
```

### Test 4: Security - Invalid Filename

**Steps:**
```bash
curl http://localhost:3000/api/v1/templates/../../../etc/passwd
```

**Expected:**
```json
{
  "status": "error",
  "message": "Template tidak ditemukan"
}
```

### Test 5: Error Handling - File Not Found

**Steps:**
```bash
curl http://localhost:3000/api/v1/templates/FORM-TA-05-NotExist.txt
```

**Expected:**
```json
{
  "status": "error",
  "message": "Template tidak ditemukan"
}
```

---

## 📸 Screenshots

### Before (❌ Tidak ada tombol download)
```
┌────────────────────────────────────────────┐
│ Upload Berkas — Seminar Proposal (Sempro)  │
├────────────────────────────────────────────┤
│ Pilih berkas dari perangkat Anda          │
│ [Pilih File]                               │
└────────────────────────────────────────────┘
```

### After (✅ Ada tombol download)
```
┌────────────────────────────────────────────┐
│ Upload Berkas — Sempro    [Unduh Template] │
├────────────────────────────────────────────┤
│ Pilih berkas dari perangkat Anda          │
│ [Pilih File]                               │
└────────────────────────────────────────────┘
```

---

## 🎨 UI Components

### Button "Unduh Template"

**Style:**
- Background: `bg-emerald-500` (hijau)
- Hover: `hover:bg-emerald-600`
- Icon: Download icon dari lucide-react
- Position: Kanan atas card, sejajar dengan title

**Code:**
```jsx
<button
  type="button"
  onClick={handleDownloadTemplate}
  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600 active:scale-[.98]"
>
  <Download size={16} />
  <span>Unduh Template</span>
</button>
```

---

## 🔄 Flow Diagram

```
User Click "Unduh Template"
        ↓
handleDownloadTemplate()
        ↓
downloadTemplate(templateType)
        ↓
fetch(`/api/v1/templates/${filename}`)
        ↓
Backend: template.routes.js
        ↓
Check whitelist
        ↓
Check file exists
        ↓
Send file with download headers
        ↓
Browser: Download file
        ↓
Show notification "Template berhasil diunduh!"
```

---

## 🚨 Troubleshooting

### Problem: Button tidak muncul

**Check:**
1. Pastikan file `downloadHelper.js` sudah dibuat
2. Pastikan import sudah benar di `MahasiswaUploadBerkas.jsx`
3. Hard refresh browser (Ctrl+Shift+R)

### Problem: Download gagal (404)

**Check:**
1. Pastikan backend server running
2. Pastikan file template ada di `backend/public/templates/`
3. Check console browser untuk error

### Problem: CORS error

**Check:**
1. Pastikan `CLIENT_URL` di `.env` sudah benar
2. Restart backend server

---

## 📝 TODO / Future Enhancement

- [ ] Support format DOCX (Microsoft Word)
- [ ] Template dengan data mahasiswa pre-filled (personalized)
- [ ] Multiple template variants
- [ ] Template versioning
- [ ] Admin upload custom template via UI

---

## ✅ Checklist Implementation

- [x] Create template files (TXT format)
- [x] Create template.routes.js
- [x] Add routes to main router
- [x] Create downloadHelper.js utility
- [x] Modify MahasiswaUploadBerkas.jsx
- [x] Add "Unduh Template" button
- [x] Test download functionality
- [x] Write documentation

---

**Status:** ✅ Complete & Ready  
**Date:** 2025-01-10  
**Version:** 1.0.0
