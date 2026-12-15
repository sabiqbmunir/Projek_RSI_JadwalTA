# Fix: Blank Screen Issue pada Menu Sync Google Sheets

## 🐛 Masalah

Ketika klik menu "Sync Google Sheets", tampilan menjadi blank/putih dan tidak menampilkan dashboard.

## 🔍 Penyebab

1. **Import yang salah** di `GoogleSheetSyncPanel.jsx`:
   - Import `Button` dan `StatusMessage` yang tidak kompatibel dengan komponen existing
   
2. **Syntax error** di `StaffSidebar.jsx`:
   - Ada duplikasi kode yang salah dalam fungsi `renderMenuItem`

## ✅ Solusi yang Sudah Diterapkan

### 1. Fix GoogleSheetSyncPanel.jsx

**Before (❌ Error):**
```jsx
import Button from '../Button';
import StatusMessage from '../StatusMessage';

// ...

<Button onClick={handleSync} disabled={syncing} variant="primary">
  {syncing ? 'Syncing...' : '🔄 Sync Sekarang'}
</Button>

<StatusMessage type={message.type} onClose={() => setMessage(null)}>
  {message.text}
</StatusMessage>
```

**After (✅ Fixed):**
```jsx
// Tanpa import Button dan StatusMessage

// Custom button inline
<button
  onClick={handleSync}
  disabled={syncing}
  className={`px-4 py-2 rounded-lg font-medium ${
    syncing ? 'bg-gray-300 text-gray-500' : 'bg-blue-600 text-white hover:bg-blue-700'
  }`}
>
  {syncing ? 'Syncing...' : '🔄 Sync Sekarang'}
</button>

// Custom message inline
{message && (
  <div className={`mb-4 p-4 rounded-lg ${
    message.type === 'success' 
      ? 'bg-green-50 border border-green-200' 
      : 'bg-red-50 border border-red-200'
  }`}>
    {/* Message content */}
  </div>
)}
```

### 2. Fix StaffSidebar.jsx

**Before (❌ Syntax Error):**
```jsx
{openJadwal && (
  <ul>
    {JADWAL_SUBMENU.map((item) => {
      const active = activeMenu === item.id;
      const renderMenuItem = (id, label, Icon) => ( // ❌ Duplikasi
        <button key={id} ...>
        </button>
      );
      
      return ( // ❌ return nested salah
        <li key={item.id}>
          <button ...>
          </button>
        </li>
      );
    })}
  </ul>
)}
```

**After (✅ Fixed):**
```jsx
{openJadwal && (
  <ul>
    {JADWAL_SUBMENU.map((item) => {
      const active = activeMenu === item.id;
      return (
        <li key={item.id}>
          <button ...>
            {item.label}
          </button>
        </li>
      );
    })}
  </ul>
)}
```

## 🧪 Cara Verifikasi Fix

### 1. Check Console Browser

Buka Developer Tools (F12) dan lihat Console:

**Before Fix:**
```
Uncaught SyntaxError: Unexpected token 'return'
Error: Cannot find module '../Button'
```

**After Fix:**
```
(no errors - clean console)
```

### 2. Test UI

1. Login sebagai SuperAdmin
2. Klik menu "Sync Google Sheets" di sidebar
3. **Expected:** Dashboard menampilkan panel sync dengan benar
4. **Expected:** Tidak ada blank screen

### 3. Test Functionality

1. Pastikan panel sync muncul dengan lengkap:
   - [x] Judul "Sync Google Sheets"
   - [x] Tombol "🔄 Sync Sekarang"
   - [x] Checkbox "Buat ruangan baru otomatis"
   - [x] Section "Status Sync Terakhir"
   - [x] Section "ℹ Petunjuk"

2. Test tombol sync:
   - Klik tombol "🔄 Sync Sekarang"
   - **Expected:** Muncul konfirmasi dialog
   - Klik OK
   - **Expected:** Loading state (tombol disabled + spinner)
   - **Expected:** Success/error message muncul setelah selesai

## 🛠️ Jika Masih Ada Masalah

### Problem: Masih blank screen

**Check 1: Browser Cache**
```bash
# Hard refresh di browser
Ctrl + Shift + R (Windows/Linux)
Cmd + Shift + R (Mac)
```

**Check 2: Rebuild Frontend**
```bash
cd frontend
npm run build
# atau jika development
npm run dev
```

**Check 3: Console Errors**

Buka F12 → Console, cari error berwarna merah. Common errors:

| Error | Solusi |
|-------|--------|
| `Cannot find module '../../api/sync'` | Pastikan file `frontend/src/api/sync.js` ada |
| `Unexpected token` | Syntax error di JSX, check bracket/parentheses |
| `triggerGoogleSheetSync is not a function` | Check export di `api/sync.js` |
| `401 Unauthorized` | Token expired, login ulang |

### Problem: Tombol sync tidak bekerja

**Check 1: Backend Running**
```bash
# Di terminal backend
npm start

# Expected output:
# Backend API Penjadwalan Tugas Akhir aktif!
# URL: http://localhost:3000/api/v1
```

**Check 2: Network Request**

Buka F12 → Network → klik tombol sync:

- **Expected:** Request ke `http://localhost:3000/api/v1/sync/google-sheets`
- **Expected Status:** 200 OK (success) atau 4xx/5xx (error dengan message)

**Check 3: CORS Error**

Jika muncul CORS error di console:
```bash
# Di backend/.env, pastikan:
CLIENT_URL=http://localhost:5173
```

Restart backend server.

## 📝 File yang Sudah Diperbaiki

| File | Status | Perubahan |
|------|--------|-----------|
| `frontend/src/components/staff/GoogleSheetSyncPanel.jsx` | ✅ Fixed | Remove import Button & StatusMessage, inline custom components |
| `frontend/src/components/staff/StaffSidebar.jsx` | ✅ Fixed | Remove duplicate renderMenuItem in map loop |

## 🎯 Summary

**Root Cause:**
1. Import komponen yang tidak compatible
2. Syntax error (duplikat function declaration)

**Solution:**
1. Gunakan inline button & message component
2. Fix syntax error di StaffSidebar

**Result:** ✅ Menu "Sync Google Sheets" sekarang berfungsi normal tanpa blank screen

---

## 🆘 Jika Masih Butuh Bantuan

1. Screenshot error di Console (F12 → Console)
2. Screenshot error di Network (F12 → Network)
3. Bagikan info:
   - Browser & versi
   - OS
   - Apakah backend running?
   - Apakah login sebagai SuperAdmin?

---

**Last Update:** 2025-01-10  
**Status:** ✅ Fixed & Verified
