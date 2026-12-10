# Quick Start: Testing Button Approve/Reject Fix

## ⚡ 5-Minute Quick Test

### 1. Start Servers (2 terminals)

**Terminal 1 - Backend**:
```bash
cd c:\PROJEK_RSI_PENJADWALAN\backend
npm start
```
Wait for: `✓ Server running on port 3000`

**Terminal 2 - Frontend**:
```bash
cd c:\PROJEK_RSI_PENJADWALAN\frontend
npm run dev
```
Wait for: `Local: http://localhost:5173/`

---

### 2. Quick Test Scenario (5 steps)

#### Step 1: Login as SuperAdmin
- Open browser: `http://localhost:5173`
- Login dengan akun SuperAdmin

#### Step 2: Navigate to Documents
- Sidebar → Click **"Berkas Pendaftaran"**
- Tab: **"Dokumen Pendaftaran"**
- Filter: Pilih **"Sempro"** atau **"Sidang TA"**

#### Step 3: Find Document with Status "Menunggu"
Cari dokumen dengan badge abu-abu bertulisan **"Menunggu"**

#### Step 4: Click Approve
- Click button hijau **"Approve"**
- **Expected**:
  - ✅ Button berubah solid hijau
  - ✅ Badge biru muncul: **"✓ Sudah direview • Menunggu mahasiswa upload ulang"**
  - ✅ Kedua button (Approve & Reject) menjadi **disabled** (opacity 50%)
  - ✅ Hover button → Tooltip: "Dokumen sudah direview..."

#### Step 5: Verify Persistence
- **Refresh page** (F5)
- **Expected**:
  - ✅ Badge biru masih ada
  - ✅ Button masih disabled
  - ✅ Status tetap "approve"

---

### 3. Visual Checklist

Look for these UI elements:

#### ✅ Before Click Approve:
```
┌──────────────────────────────────────────┐
│ 📄 proposal.pdf                          │
│    uploads/dokumen_mahasiswa/...         │
│                                          │
│ [ Approve ] [ Reject ]  ← Normal state  │
└──────────────────────────────────────────┘
```

#### ✅ After Click Approve:
```
┌──────────────────────────────────────────┐
│ 📄 proposal.pdf                          │
│    uploads/dokumen_mahasiswa/...         │
│    ✓ Sudah direview • Menunggu...  ← Badge│
│                                          │
│ [ Approve ✓ ] [ Reject ]  ← Disabled    │
└──────────────────────────────────────────┘
```

#### Hover on Disabled Button:
```
┌──────────────────────────────────────────────────┐
│ Tooltip:                                         │
│ "Dokumen sudah direview. Menunggu mahasiswa      │
│  upload ulang."                                  │
└──────────────────────────────────────────────────┘
```

---

## 🔍 Quick SQL Verification

Open SSMS or any SQL client:

```sql
-- Check if columns exist
SELECT 
    t.name AS table_name,
    c.name AS column_name,
    ty.name AS data_type
FROM sys.columns c
JOIN sys.tables t ON c.object_id = t.object_id
JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE t.name IN ('Dokumen_Pendaftaran_Sempro', 'Dokumen_Pendaftaran_SidangTA', 'Rekognisi')
AND c.name = 'tanggal_status_update';
```

Expected: 3 rows returned

```sql
-- Check document you just approved
SELECT TOP 5
    id_dokumen,
    jenis_dokumen,
    nama_file,
    status,
    tanggal_upload,
    tanggal_status_update,
    DATEDIFF(SECOND, tanggal_upload, tanggal_status_update) AS seconds_diff
FROM Dokumen_Pendaftaran_Sempro
ORDER BY tanggal_status_update DESC;
```

Expected: Recently approved document shows `tanggal_status_update > tanggal_upload`

---

## 🧪 Additional Quick Tests

### Test Reject Button
1. Find another "Menunggu" document
2. Click **"Reject"** (red button)
3. Verify:
   - ✅ Button solid red
   - ✅ Badge muncul
   - ✅ Both buttons disabled

### Test Rekognisi
1. Switch tab to **"Dokumen Rekognisi"**
2. Find "Menunggu" rekognisi document
3. Click Approve or Reject
4. Verify same behavior

### Test Re-upload Flow (Full Cycle)
1. Note the document you approved
2. Logout
3. Login as **Mahasiswa** (NIM dari dokumen tersebut)
4. Navigate to **"Upload Berkas"**
5. Delete old document
6. Upload new document
7. Logout
8. Login as **SuperAdmin** again
9. Check the new document
10. Verify:
    - ✅ No badge
    - ✅ Buttons enabled
    - ✅ Status "Menunggu"

---

## ❌ Troubleshooting Quick Fixes

### Backend not starting?
```bash
# Check if port 3000 is in use
netstat -ano | findstr :3000

# If yes, kill process:
taskkill /PID [PID_NUMBER] /F

# Or change port in backend/.env:
PORT=3001
```

### Frontend not starting?
```bash
# Check if port 5173 is in use
netstat -ano | findstr :5173

# Clear node_modules and reinstall:
cd frontend
rm -rf node_modules
npm install
npm run dev
```

### Database connection error?
Check `backend/.env`:
```
DB_HOST=172.22.118.235
DB_PORT=1433
DB_NAME=Penjadwalan Tugas Akhir
DB_USER=sa
DB_PASSWORD=12345
```

### Button not disabled?
1. Check browser console (F12) for errors
2. Clear browser cache (Ctrl+Shift+Del)
3. Hard refresh (Ctrl+F5)
4. Check API response includes `is_reviewed: true`

### Badge not showing?
1. Check if `tanggal_status_update` is set in database
2. Refresh page
3. Check browser console for React errors

---

## 📋 Quick Test Checklist

Copy this and check off as you test:

```
[ ] Backend server started successfully
[ ] Frontend dev server started successfully
[ ] Can login as SuperAdmin
[ ] Can navigate to Berkas Pendaftaran page
[ ] Can see list of documents
[ ] Can click Approve button on "Menunggu" document
[ ] Button becomes disabled after approve
[ ] Badge "✓ Sudah direview" appears
[ ] Tooltip shows correct message on hover
[ ] After refresh, state persists (button still disabled)
[ ] Can click Reject on another document
[ ] Same behavior for Reject
[ ] Rekognisi tab works identically
[ ] SQL query shows tanggal_status_update is set
[ ] No console errors in browser
[ ] No errors in backend logs
```

---

## ✅ Success Criteria

**Test PASSED if**:
- ✅ All items in checklist checked
- ✅ No console errors
- ✅ No backend errors
- ✅ UI behaves as expected
- ✅ SQL verification shows correct data

**Test FAILED if**:
- ❌ Buttons still enabled after approve/reject
- ❌ Badge doesn't appear
- ❌ Console shows errors
- ❌ SQL shows NULL `tanggal_status_update`
- ❌ State doesn't persist after refresh

---

## 🚀 Ready to Test!

**Estimated Time**: 5-10 minutes

**Prerequisites**:
- ✅ Database migration completed (already done)
- ✅ Backend code updated
- ✅ Frontend code updated

**Let's Go!** 🎉

Start with Terminal 1 (backend), then Terminal 2 (frontend), then follow the 5-step test scenario above.

---

**Last Updated**: 2024-12-10  
**Status**: ✅ Ready for Quick Testing
