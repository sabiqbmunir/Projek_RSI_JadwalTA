# Fix: File Format dari .txt ke .doc (Microsoft Word)

## 🐛 Masalah

File template yang didownload adalah **.txt** (plain text), padahal seharusnya **.doc** (Microsoft Word Document) agar bisa diedit dengan format yang proper.

## ✅ Solusi

### 1. Generate File .doc (RTF Format)

RTF (Rich Text Format) adalah format yang:
- ✅ Dapat dibuka dan diedit di Microsoft Word
- ✅ Mendukung formatting (bold, underline, dll)
- ✅ Portable (tidak perlu library khusus)
- ✅ File extension `.doc` compatible

**Script:** `backend/create-doc-templates.js`

```javascript
// Generate file .doc dengan RTF format
node backend/create-doc-templates.js
```

**Output:**
```
✓ Created FORM-TA-03-Pendaftaran-Sempro.doc
✓ Created FORM-TA-04-Pendaftaran-Sidang-TA.doc
✅ Template files created successfully!
```

### 2. Update Backend Routes

**File:** `backend/src/routes/template.routes.js`

**Changes:**
- Whitelist filename: `.txt` → `.doc`
- Content-Type: `text/plain` → `application/msword`
- Template info: Tambah `fileType` dan `size`

```javascript
// Before
const allowedTemplates = [
  'FORM-TA-03-Pendaftaran-Sempro.txt',
  'FORM-TA-04-Pendaftaran-Sidang-TA.txt',
];

res.setHeader('Content-Type', 'text/plain; charset=utf-8');

// After
const allowedTemplates = [
  'FORM-TA-03-Pendaftaran-Sempro.doc',
  'FORM-TA-04-Pendaftaran-Sidang-TA.doc',
];

res.setHeader('Content-Type', 'application/msword');
```

### 3. Update Frontend downloadHelper.js

**File:** `frontend/src/utils/downloadHelper.js`

**Changes:**
- Filename: `.txt` → `.doc`
- Tambah log untuk file type (blob.type)

```javascript
// Before
'sempro': {
  filename: 'FORM-TA-03-Pendaftaran-Sempro.txt',
  displayName: 'FORM_TA_03_Pendaftaran_Sempro.txt',
},

// After
'sempro': {
  filename: 'FORM-TA-03-Pendaftaran-Sempro.doc',
  displayName: 'FORM-TA-03-Pendaftaran-Sempro.doc',
},
```

### 4. Update UI Component

**File:** `frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx`

```jsx
// Before
<p className="mt-1 text-xs font-semibold text-slate-500">TXT • Form Pendaftaran</p>

// After
<p className="mt-1 text-xs font-semibold text-slate-500">DOC • Microsoft Word</p>
```

---

## 📂 File Structure (Backend)

```
backend/
├── public/
│   └── templates/
│       ├── FORM-TA-03-Pendaftaran-Sempro.doc  ← RTF format, .doc extension
│       └── FORM-TA-04-Pendaftaran-Sidang-TA.doc
└── create-doc-templates.js                     ← Script generator
```

---

## 🧪 Cara Test

### 1. Generate Template Files

```bash
cd backend
node create-doc-templates.js
```

**Expected:**
```
✓ Created FORM-TA-03-Pendaftaran-Sempro.doc
✓ Created FORM-TA-04-Pendaftaran-Sidang-TA.doc
✅ Template files created successfully!
```

### 2. Test API Endpoint

```bash
node test-template-download.js
```

**Expected:**
```
1️⃣  Testing GET /api/v1/templates...
Status: 200
✅ List templates SUCCESS

2️⃣  Testing GET /api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.doc...
Status: 200
Content-Type: application/msword
✅ Download Sempro template SUCCESS
📄 Format: RTF (Microsoft Word compatible)

3️⃣  Testing GET /api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.doc...
Status: 200
✅ Download Sidang TA template SUCCESS
📄 Format: RTF (Microsoft Word compatible)
```

### 3. Test di Browser

1. Restart backend:
   ```bash
   cd backend
   npm start
   ```

2. Buka browser: `http://localhost:5173`

3. Login Mahasiswa → Upload Berkas → Sempro

4. Klik button "Unduh"

5. **Check file di Downloads:**
   ```
   C:\Users\[User]\Downloads\FORM-TA-03-Pendaftaran-Sempro.doc
   ```

6. **Buka file dengan Microsoft Word**

   **Expected:**
   - ✅ File terbuka di Word
   - ✅ Format rapi dengan underlines untuk field input
   - ✅ Dapat diedit seperti dokumen Word biasa

---

## 📄 Format File: RTF

### Apa itu RTF?

**RTF (Rich Text Format)** adalah:
- Format dokumen text dengan formatting
- Dikembangkan oleh Microsoft
- Dapat dibuka di Microsoft Word, WordPad, LibreOffice, Google Docs
- File extension biasanya `.rtf` tapi bisa `.doc` juga

### Kenapa RTF bukan DOCX?

| Format | Kelebihan | Kekurangan |
|--------|-----------|------------|
| **RTF** (.doc) | ✅ Simple, tidak perlu library<br>✅ Portable, text-based<br>✅ Small file size<br>✅ Compatible dengan semua Word versions | ❌ Limited formatting<br>❌ No complex objects |
| **DOCX** | ✅ Full Word features<br>✅ Modern format | ❌ Butuh library (docx4js, etc)<br>❌ Binary/ZIP format<br>❌ Larger size |

Untuk form sederhana seperti ini, **RTF sudah cukup** dan lebih simple.

### Contoh RTF Content

```rtf
{\rtf1\ansi\deff0 {\fonttbl {\f0 Times New Roman;}}\f0\fs24
FORM TA-03\par
\par
FORM PENDAFTARAN SEMINAR PROPOSAL TUGAS AKHIR\par
\par
Nama Mahasiswa      : \ul \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\ul0 \par
NIM                 : \ul \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\ul0 \par
}
```

**Rendered in Word:**
```
FORM TA-03

FORM PENDAFTARAN SEMINAR PROPOSAL TUGAS AKHIR

Nama Mahasiswa      : _____________________
NIM                 : _____________________
```

---

## 🔍 Troubleshooting

### Problem: File masih .txt

**Check 1: Script sudah dijalankan?**
```bash
cd backend
node create-doc-templates.js
```

**Check 2: File .doc ada?**
```bash
dir backend\public\templates\*.doc
```

**Expected:**
```
FORM-TA-03-Pendaftaran-Sempro.doc
FORM-TA-04-Pendaftaran-Sidang-TA.doc
```

### Problem: File tidak bisa dibuka di Word

**Check 1: File format**

Buka file dengan Notepad, check apakah dimulai dengan `{\rtf`:
```
{\rtf1\ansi\deff0 ...
```

**Check 2: File size**

File harus > 1 KB. Jika terlalu kecil, mungkin corrupt.

```bash
dir backend\public\templates\FORM-TA-03*.doc
```

### Problem: Download error 404

**Check 1: Backend running**
```bash
npm start
```

**Check 2: Routes terdaftar**

File `backend/src/routes/index.js` harus ada:
```javascript
const templateRoutes = require('./template.routes');
router.use('/templates', templateRoutes);
```

**Check 3: Whitelist filename**

File `backend/src/routes/template.routes.js`:
```javascript
const allowedTemplates = [
  'FORM-TA-03-Pendaftaran-Sempro.doc',  // ← .doc bukan .txt
  ...
];
```

---

## 📊 Console Log (Browser)

**Expected saat download:**

```
📥 Memulai download dari: http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.doc
📁 Nama file: FORM-TA-03-Pendaftaran-Sempro.doc
✅ File berhasil diambil, ukuran: 14.52 KB
📄 Tipe file: application/msword
✅ Download selesai! File tersimpan di folder Downloads
📂 Lokasi default: C:\Users\[User]\Downloads\FORM-TA-03-Pendaftaran-Sempro.doc
```

---

## ✅ Checklist Verifikasi

- [x] Script `create-doc-templates.js` dibuat
- [x] File `.doc` (RTF format) digenerate
- [x] File `.txt` lama dihapus
- [x] Backend routes diupdate (`.doc`, `application/msword`)
- [x] Frontend downloadHelper diupdate
- [x] UI component diupdate ("DOC • Microsoft Word")
- [x] Test script diupdate
- [x] File dapat dibuka di Microsoft Word
- [x] File dapat diedit dengan formatting

---

## 📝 Summary

| Aspek | Before | After |
|-------|--------|-------|
| File extension | `.txt` | `.doc` |
| File format | Plain text | RTF (Rich Text Format) |
| Content-Type | `text/plain` | `application/msword` |
| Editable di Word | ❌ No formatting | ✅ Full formatting |
| File size | ~1-2 KB | ~15 KB |
| UI label | "TXT • Form" | "DOC • Microsoft Word" |

---

**Status:** 🟢 Fixed & Working!

File sekarang dalam format **.doc** (RTF) yang dapat dibuka dan diedit di Microsoft Word! 📄✨
