# Testing Guide: Button Approve/Reject Hanya Bisa Diklik Sekali

## ✅ Migration Status

**Database Migration**: ✓ **COMPLETED**

Kolom berhasil ditambahkan:
- ✓ `Dokumen_Pendaftaran_Sempro.tanggal_status_update` (datetime)
- ✓ `Dokumen_Pendaftaran_SidangTA.tanggal_status_update` (datetime)
- ✓ `Rekognisi.tanggal_status_update` (datetime)

## 🧪 Test Cases

### Test 1: First Time Approve (Happy Path)

**Tujuan**: Memastikan approve pertama kali berhasil

**Steps**:
1. Login sebagai **SuperAdmin**
2. Navigate ke: **Berkas Pendaftaran** → Tab **Dokumen Pendaftaran**
3. Filter: Pilih "Sempro" atau "Sidang TA"
4. Cari dokumen dengan status **"Menunggu"** (badge abu-abu)
5. Klik button **"Approve"** (hijau)

**Expected Result**:
- ✓ Button berubah menjadi solid hijau dengan checkmark
- ✓ Badge "✓ Sudah direview • Menunggu mahasiswa upload ulang" muncul di bawah nama file
- ✓ Kedua button Approve & Reject menjadi **disabled** (opacity 50%, cursor not-allowed)
- ✓ Tooltip saat hover: "Dokumen sudah direview. Menunggu mahasiswa upload ulang."
- ✓ Notifikasi sukses muncul
- ✓ Refresh page → state tetap sama (button disabled + badge muncul)

**SQL Verification**:
```sql
SELECT 
    id_dokumen,
    jenis_dokumen,
    nama_file,
    status,
    tanggal_upload,
    tanggal_status_update,
    DATEDIFF(SECOND, tanggal_upload, tanggal_status_update) AS seconds_diff
FROM Dokumen_Pendaftaran_Sempro
WHERE id_dokumen = [ID_FROM_TEST]
```
Expected: `tanggal_status_update` should be > `tanggal_upload`

---

### Test 2: Try to Reject After Approve (Negative Test)

**Tujuan**: Memastikan button reject tidak bisa diklik setelah approve

**Steps**:
1. Gunakan dokumen yang sudah di-approve di Test 1
2. Force enable button reject dengan Developer Tools (simulate hack)
3. Try to click Reject button

**Expected Result**:
- ✓ Button tetap disabled (tidak bisa diklik)
- ✓ Jika di-force click via console → Backend return error 409
- ✓ Error message: "Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen."

**Console Test** (Optional):
```javascript
// In browser console
fetch('/api/v1/dokumen/pendaftaran/[ID]/status', {
    method: 'PATCH',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer [TOKEN]'
    },
    body: JSON.stringify({
        status: 'reject',
        jenis_sidang: 'Sempro'
    })
}).then(r => r.json()).then(console.log);
```
Expected: Status 409, error code `ERR-DOC-ALREADY-REVIEWED`

---

### Test 3: Mahasiswa Re-upload Reset Status (Happy Path)

**Tujuan**: Memastikan re-upload mengaktifkan kembali button review

**Steps**:
1. Login sebagai **Mahasiswa** (NIM dari dokumen yang sudah direview)
2. Navigate ke: **Upload Berkas** → Pilih jenis sidang yang sama
3. Scroll ke dokumen yang sudah di-approve/reject
4. Klik **"Hapus"** pada dokumen lama
5. Upload dokumen baru dengan nama berbeda
6. Logout
7. Login kembali sebagai **SuperAdmin**
8. Check dokumen yang baru diupload

**Expected Result**:
- ✓ Badge "✓ Sudah direview" **TIDAK muncul**
- ✓ Button Approve & Reject **ENABLED** (bisa diklik)
- ✓ Status dokumen: "Menunggu" (badge abu-abu)
- ✓ `tanggal_upload` lebih baru dari `tanggal_status_update` (NULL jika dokumen baru)

**SQL Verification**:
```sql
SELECT 
    id_dokumen,
    nama_file,
    status,
    tanggal_upload,
    tanggal_status_update,
    CASE 
        WHEN tanggal_status_update IS NULL THEN 'Never Reviewed'
        WHEN tanggal_upload > tanggal_status_update THEN 'Need Re-review'
        ELSE 'Already Reviewed'
    END AS review_status
FROM Dokumen_Pendaftaran_Sempro
WHERE id_berkas = [ID_BERKAS]
ORDER BY tanggal_upload DESC
```
Expected: Latest document should have `review_status = 'Never Reviewed'` or `'Need Re-review'`

---

### Test 4: Reject Flow (Happy Path)

**Tujuan**: Memastikan reject juga mencegah double-click

**Steps**:
1. Login sebagai **SuperAdmin**
2. Navigate ke dokumen dengan status "Menunggu"
3. Klik button **"Reject"** (merah)

**Expected Result**:
- ✓ Button berubah menjadi solid merah dengan X icon
- ✓ Badge "✓ Sudah direview • Menunggu mahasiswa upload ulang" muncul
- ✓ Kedua button Approve & Reject **disabled**
- ✓ Try to click Approve → Button tetap disabled
- ✓ Mahasiswa bisa upload ulang (button "Upload Ulang" muncul di halaman mahasiswa)

---

### Test 5: Rekognisi Documents (Happy Path)

**Tujuan**: Memastikan fitur juga bekerja untuk dokumen rekognisi

**Steps**:
1. Login sebagai **SuperAdmin**
2. Navigate ke: **Berkas Pendaftaran** → Tab **Dokumen Rekognisi**
3. Cari dokumen rekognisi dengan status "Menunggu"
4. Klik **"Approve"**

**Expected Result**:
- ✓ Badge "✓ Sudah direview" muncul
- ✓ Button Approve & Reject disabled
- ✓ Try to reject → Button disabled

**SQL Verification**:
```sql
SELECT 
    id_rekognisi,
    nama_file,
    status,
    tanggal_upload,
    tanggal_status_update
FROM Rekognisi
WHERE id_rekognisi = [ID]
```

---

### Test 6: Multiple Documents Batch Test

**Tujuan**: Memastikan fitur bekerja untuk multiple dokumen

**Steps**:
1. Login sebagai **SuperAdmin**
2. Approve 3 dokumen berbeda
3. Reject 2 dokumen berbeda
4. Check semua 5 dokumen tersebut

**Expected Result**:
- ✓ Semua 5 dokumen memiliki badge "✓ Sudah direview"
- ✓ Semua button disabled
- ✓ No race condition / data corruption

**SQL Verification**:
```sql
SELECT 
    COUNT(*) AS total_reviewed
FROM (
    SELECT id_dokumen FROM Dokumen_Pendaftaran_Sempro 
    WHERE tanggal_status_update IS NOT NULL
    UNION ALL
    SELECT id_dokumen FROM Dokumen_Pendaftaran_SidangTA 
    WHERE tanggal_status_update IS NOT NULL
) AS reviewed_docs
```

---

### Test 7: Edge Case - Same Second Upload & Review

**Tujuan**: Test edge case jika upload dan review happen di detik yang sama

**Steps**:
1. Upload dokumen
2. Immediately approve (dalam waktu <1 detik)

**Expected Result**:
- ✓ System should still work correctly
- ✓ `tanggal_status_update` >= `tanggal_upload` (at minimum equal)
- ✓ Button should be disabled after approve

**Note**: SQL Server `GETDATE()` has ~3ms precision, so this is very unlikely but should handle gracefully.

---

### Test 8: Permission Test

**Tujuan**: Memastikan hanya SuperAdmin yang bisa approve/reject

**Steps**:
1. Login sebagai **Dosen** (Admin role)
2. Navigate ke Berkas Pendaftaran
3. Try to click Approve/Reject button (if visible)

**Expected Result**:
- ✓ Button should NOT be visible (frontend check)
- ✓ If API call forced → 403 Forbidden

**Steps for Mahasiswa**:
1. Login sebagai **Mahasiswa**
2. Navigate ke Upload Berkas
3. Check uploaded documents

**Expected Result**:
- ✓ NO Approve/Reject buttons visible
- ✓ Only View, Download, Upload Ulang buttons

---

## 🔍 SQL Queries for Debugging

### Check Review Status Summary
```sql
SELECT 
    'Sempro' AS jenis,
    COUNT(*) AS total_docs,
    SUM(CASE WHEN tanggal_status_update IS NOT NULL THEN 1 ELSE 0 END) AS reviewed,
    SUM(CASE WHEN status = 'approve' THEN 1 ELSE 0 END) AS approved,
    SUM(CASE WHEN status = 'reject' THEN 1 ELSE 0 END) AS rejected
FROM Dokumen_Pendaftaran_Sempro

UNION ALL

SELECT 
    'Sidang TA',
    COUNT(*),
    SUM(CASE WHEN tanggal_status_update IS NOT NULL THEN 1 ELSE 0 END),
    SUM(CASE WHEN status = 'approve' THEN 1 ELSE 0 END),
    SUM(CASE WHEN status = 'reject' THEN 1 ELSE 0 END)
FROM Dokumen_Pendaftaran_SidangTA

UNION ALL

SELECT 
    'Rekognisi',
    COUNT(*),
    SUM(CASE WHEN tanggal_status_update IS NOT NULL THEN 1 ELSE 0 END),
    SUM(CASE WHEN status = 'approve' THEN 1 ELSE 0 END),
    SUM(CASE WHEN status = 'reject' THEN 1 ELSE 0 END)
FROM Rekognisi
```

### Find Documents Needing Re-review
```sql
SELECT 
    id_dokumen,
    id_berkas,
    jenis_dokumen,
    nama_file,
    status,
    tanggal_upload,
    tanggal_status_update,
    DATEDIFF(SECOND, tanggal_status_update, tanggal_upload) AS seconds_since_last_review
FROM Dokumen_Pendaftaran_Sempro
WHERE tanggal_status_update IS NOT NULL 
  AND tanggal_upload > tanggal_status_update
ORDER BY tanggal_upload DESC
```

### Check for Potential Issues
```sql
-- Documents with status but no timestamp (should be 0)
SELECT 'No Timestamp' AS issue, COUNT(*) AS count
FROM Dokumen_Pendaftaran_Sempro
WHERE status IN ('approve', 'reject') 
  AND tanggal_status_update IS NULL

UNION ALL

-- Documents reviewed in future (should be 0)
SELECT 'Future Timestamp', COUNT(*)
FROM Dokumen_Pendaftaran_Sempro
WHERE tanggal_status_update > GETDATE()

UNION ALL

-- Documents with upload before 2024 (data anomaly check)
SELECT 'Old Upload Date', COUNT(*)
FROM Dokumen_Pendaftaran_Sempro
WHERE tanggal_upload < '2024-01-01'
```

---

## 📱 Browser Testing Checklist

### Desktop Browsers
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Edge (latest)

### Mobile Browsers (Responsive)
- [ ] Chrome Mobile
- [ ] Safari iOS

### Features to Test
- [ ] Button disabled state (opacity, cursor)
- [ ] Tooltip on hover
- [ ] Badge display
- [ ] Loading state (spinner)
- [ ] Error notification
- [ ] Success notification
- [ ] Page refresh persistence

---

## 🐛 Known Issues / Limitations

1. **Clock Skew**: Jika server time berbeda dengan client time, tampilan mungkin sedikit berbeda (not critical)
2. **Millisecond Precision**: SQL Server `DATETIME` precision adalah ~3ms, bukan exact microsecond
3. **UI Delay**: Badge mungkin tidak immediately muncul jika koneksi lambat (need refresh)

---

## ✅ Acceptance Criteria

- [x] Database migration completed
- [ ] Test 1: First approve works
- [ ] Test 2: Double-click prevented
- [ ] Test 3: Re-upload resets state
- [ ] Test 4: Reject flow works
- [ ] Test 5: Rekognisi works
- [ ] Test 6: Batch operations work
- [ ] Test 7: Edge cases handled
- [ ] Test 8: Permissions correct
- [ ] SQL queries return expected results
- [ ] No console errors
- [ ] No backend errors in logs

---

## 🚀 Ready to Test!

**Start Backend**:
```bash
cd backend
npm start
```

**Start Frontend**:
```bash
cd frontend
npm run dev
```

**Access Application**:
- Frontend: http://localhost:5173
- Backend API: http://localhost:3000

**Test Users**:
- SuperAdmin: (use existing SuperAdmin account)
- Mahasiswa: (use existing student account)

---

**Last Updated**: 2024-12-10  
**Status**: ✅ Ready for Manual Testing
