# Fix: Download Template Issue

## 🐛 Masalah

1. Button "Unduh Template" tidak berfungsi
2. Button muncul di semua halaman (Sempro, Semhas, Sidang TA)

## ✅ Solusi yang Sudah Diterapkan

### 1. Tambah Static File Serving di server.js

**Before:**
```javascript
// Tidak ada express.static untuk folder public
```

**After:**
```javascript
// 5. Serve Static Files (untuk templates dan uploads)
app.use('/public', express.static('public'));
```

### 2. Batasi Button Hanya untuk Sempro

**Before:**
```jsx
// Button muncul untuk semua jenis sidang
<button onClick={handleDownloadTemplate}>
  Unduh Template
</button>
```

**After:**
```jsx
// Button HANYA muncul untuk Sempro + Berkas Pendaftaran
{jenisSidang === 'Sempro' && jenisDokumen === 'Berkas Pendaftaran' && (
  <button onClick={handleDownloadTemplate}>
    Unduh Template
  </button>
)}
```

### 3. Tambah Debug Logging di downloadHelper.js

```javascript
export async function downloadFile(url, filename) {
  console.log('Downloading from:', url); // Debug
  // ... rest of code
}
```

---

## 🧪 Cara Test

### 1. Pastikan Backend Running

```bash
cd backend
npm start
```

**Expected Output:**
```
Basis data terhubung.
Backend API Penjadwalan Tugas Akhir aktif!
URL: http://localhost:3000/api/v1
```

### 2. Test API Endpoint

```bash
cd backend
node test-template-download.js
```

**Expected:**
```
═══════════════════════════════════════════════════════════
  Test Template Download API
═══════════════════════════════════════════════════════════

1️⃣  Testing GET /api/v1/templates...
Status: 200
✅ List templates SUCCESS

2️⃣  Testing GET /api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt...
Status: 200
✅ Download Sempro template SUCCESS

3️⃣  Testing GET /api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.txt...
Status: 200
✅ Download Sidang TA template SUCCESS

4️⃣  Testing Security - Invalid filename...
Status: 404
✅ Security test PASSED

═══════════════════════════════════════════════════════════
  ✅ ALL TESTS PASSED
═══════════════════════════════════════════════════════════
```

### 3. Test di Browser

**Steps:**
1. Buka browser → `http://localhost:5173`
2. Login sebagai **Mahasiswa**
3. Menu **"Upload Berkas"** → **"Sempro"**
4. **Expected:** Button hijau "Unduh Template" muncul di kanan atas
5. Klik button "Unduh Template"
6. **Expected:** File `Form-Pendaftaran-Sempro.txt` terdownload
7. **Expected:** Notifikasi "Template berhasil diunduh!" muncul

**Verify Button Hanya di Sempro:**
1. Menu **"Upload Berkas"** → **"Semhas"**
2. **Expected:** Button "Unduh Template" **TIDAK** muncul
3. Menu **"Upload Berkas"** → **"Sidang TA"**
4. **Expected:** Button "Unduh Template" **TIDAK** muncul

### 4. Check Browser Console

Buka F12 → Console, klik button "Unduh Template":

**Expected:**
```
Template URL: http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt
Downloading from: http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt
Download success: Form-Pendaftaran-Sempro.txt
```

**If Error:**
```
// 404 Error
Error downloading file: Gagal mengunduh file (404)

// CORS Error
Access to fetch at 'http://localhost:3000/api/v1/templates/...' from origin 'http://localhost:5173' has been blocked by CORS policy
```

---

## 🔧 Troubleshooting

### Problem: 404 Not Found

**Check 1: File template ada**
```bash
dir backend\public\templates
```

**Expected:**
```
FORM-TA-03-Pendaftaran-Sempro.txt
FORM-TA-04-Pendaftaran-Sidang-TA.txt
```

**Check 2: Routes terdaftar**

File: `backend/src/routes/index.js`
```javascript
const templateRoutes = require('./template.routes');
router.use('/templates', templateRoutes);
```

**Check 3: Static files served**

File: `backend/server.js`
```javascript
app.use('/public', express.static('public'));
```

**Check 4: Backend running**
```bash
# Di terminal backend
npm start
```

### Problem: CORS Error

**Check:** `.env` di backend
```env
CLIENT_URL=http://localhost:5173
```

**Solution:** Restart backend server
```bash
# Ctrl+C untuk stop
npm start
```

### Problem: Button tidak muncul

**Check 1: Hard refresh browser**
```
Ctrl + Shift + R (Windows/Linux)
Cmd + Shift + R (Mac)
```

**Check 2: Pastikan di halaman Sempro**

Button HANYA muncul di:
- Menu: "Upload Berkas" → "Sempro"
- Section: "Upload Berkas Pendaftaran" (bukan "Upload Turnitin")

**Check 3: Console error**

F12 → Console, cari error berwarna merah:
```
Cannot find module '../../utils/downloadHelper'
```

**Solution:** Pastikan file `downloadHelper.js` ada di `frontend/src/utils/`

### Problem: Download gagal tanpa error

**Check:** Environment variable

File: `frontend/.env` (buat jika belum ada)
```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

**Restart frontend:**
```bash
cd frontend
npm run dev
```

---

## 📋 Checklist Verifikasi

- [ ] Backend running di port 3000
- [ ] File template ada di `backend/public/templates/`
- [ ] Routes `templateRoutes` terdaftar di `index.js`
- [ ] Static files `express.static('public')` di `server.js`
- [ ] Frontend running di port 5173
- [ ] File `downloadHelper.js` ada di `frontend/src/utils/`
- [ ] Component `MahasiswaUploadBerkas.jsx` sudah dimodifikasi
- [ ] Browser cache di-clear (hard refresh)
- [ ] Test API via `node test-template-download.js` → PASS
- [ ] Test download via browser → File terdownload
- [ ] Button HANYA muncul di Sempro

---

## 🎯 Expected Behavior

### ✅ CORRECT (Button muncul)

| Menu | Section | Button "Unduh Template" |
|------|---------|------------------------|
| Upload Berkas → Sempro | Upload Berkas Pendaftaran | ✅ MUNCUL |

### ❌ CORRECT (Button TIDAK muncul)

| Menu | Section | Button "Unduh Template" |
|------|---------|------------------------|
| Upload Berkas → Sempro | Upload Turnitin | ❌ TIDAK |
| Upload Berkas → Semhas | Upload Berkas Pendaftaran | ❌ TIDAK |
| Upload Berkas → Semhas | Upload Turnitin | ❌ TIDAK |
| Upload Berkas → Sidang TA | Upload Berkas Pendaftaran | ❌ TIDAK |
| Upload Berkas → Sidang TA | Upload Turnitin | ❌ TIDAK |

---

## 📊 File Changes Summary

| File | Change | Description |
|------|--------|-------------|
| `backend/server.js` | Modified | Tambah `express.static('public')` |
| `backend/src/routes/template.routes.js` | Exists | Download API endpoint |
| `backend/src/routes/index.js` | Modified | Register `/templates` route |
| `backend/public/templates/*.txt` | Created | Template files |
| `frontend/src/utils/downloadHelper.js` | Modified | Tambah debug logging |
| `frontend/src/components/mahasiswa/MahasiswaUploadBerkas.jsx` | Modified | Conditional button render |
| `backend/test-template-download.js` | Created | API test script |

---

## 🚀 Quick Fix Command

```bash
# 1. Pastikan di project root
cd C:\PROJEK_RSI_PENJADWALAN

# 2. Restart backend
cd backend
# Ctrl+C jika sudah running
npm start

# 3. Test API
node test-template-download.js

# 4. Jika test PASS, buka browser
# http://localhost:5173
# Login → Upload Berkas → Sempro → Klik "Unduh Template"
```

---

## ✅ Final Checklist

Setelah semua fix diterapkan:

- [x] Static file serving enabled
- [x] Button conditional render (Sempro only)
- [x] Debug logging added
- [x] Test script created
- [x] Documentation updated

**Status:** 🟢 Fixed & Ready to Test

---

**Last Update:** 2025-01-10  
**Issue:** Download template tidak berfungsi + button muncul di semua halaman  
**Solution:** Static file serving + conditional button render
