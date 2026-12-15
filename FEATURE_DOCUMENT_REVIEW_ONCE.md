# Fitur: Button Approve/Reject Hanya Bisa Diklik Sekali

## 📋 Overview

Fitur ini mencegah SuperAdmin untuk mengubah status dokumen (approve/reject) berulang kali sampai mahasiswa mengupload ulang dokumen tersebut.

## 🎯 Tujuan

- **Mencegah spam approve/reject**: Button approve/reject hanya bisa diklik sekali
- **Memaksa mahasiswa untuk upload ulang**: Setelah dokumen direview, status tidak bisa diubah sampai mahasiswa upload dokumen baru
- **Tracking review history**: Menyimpan timestamp kapan terakhir kali dokumen direview

## 🔧 Implementasi

### 1. Database Changes

**File Migration**: `backend/migrations/ADD_TANGGAL_STATUS_UPDATE_COLUMNS.sql`

Menambahkan kolom baru:
```sql
ALTER TABLE dbo.Dokumen_Pendaftaran_Sempro
ADD tanggal_status_update DATETIME NULL;

ALTER TABLE dbo.Dokumen_Pendaftaran_SidangTA
ADD tanggal_status_update DATETIME NULL;

ALTER TABLE dbo.Rekognisi
ADD tanggal_status_update DATETIME NULL;
```

Kolom ini menyimpan timestamp kapan terakhir kali status dokumen diubah (approve/reject).

### 2. Backend Logic

#### Repository Layer (`dokumen.repository.js`)

**Fungsi `_updateApprovalStatus`** dimodifikasi untuk:

1. **Cek timestamp**: Membandingkan `tanggal_upload` dengan `tanggal_status_update`
2. **Validasi review status**:
   ```javascript
   if (tanggalStatusUpdate && tanggalUpload) {
       const uploadTime = new Date(tanggalUpload).getTime();
       const statusTime = new Date(tanggalStatusUpdate).getTime();
       
       // If document hasn't been reuploaded since last review
       if (uploadTime <= statusTime) {
           return { 
               outcome: 'ALREADY_REVIEWED',
               message: 'Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.'
           };
       }
   }
   ```

3. **Update timestamp**: Setiap kali status diubah, `tanggal_status_update` diupdate ke `GETDATE()`
   ```sql
   UPDATE ${cfg.table}
   SET [status] = @status,
       tanggal_status_update = GETDATE()
   ```

**Query `listDokumenPendaftaran` dan `listRekognisi`** diupdate untuk include field:
- `tanggal_upload`
- `tanggal_status_update`

#### Service Layer (`dokumen.service.js`)

**Fungsi `serializeDocumentRecord`** menambahkan flag `is_reviewed`:

```javascript
function serializeDocumentRecord(row) {
    const tanggalUpload = row.tanggal_upload ? new Date(row.tanggal_upload).getTime() : null;
    const tanggalStatusUpdate = row.tanggal_status_update ? new Date(row.tanggal_status_update).getTime() : null;
    
    // Document is considered "reviewed" if:
    // - It has status update timestamp
    // - Upload time is NOT newer than status update time
    const isReviewed = Boolean(tanggalStatusUpdate && tanggalUpload && tanggalUpload <= tanggalStatusUpdate);
    
    return {
        ...row,
        ukuran_file: Number(row.ukuran_file || 0),
        file_exists: storedFileExists(row.lokasi_file),
        is_reviewed: isReviewed  // ← Flag baru
    };
}
```

**Error Handling** untuk outcome `ALREADY_REVIEWED`:

```javascript
if (result.outcome === 'ALREADY_REVIEWED') {
    throw new AppError(
        result.message || 'Dokumen ini sudah direview...',
        409,
        'ERR-DOC-ALREADY-REVIEWED'
    );
}
```

### 3. Frontend Changes

**File**: `frontend/src/components/DokumenShared.jsx`

#### Visual Indicator

Menampilkan badge biru di bawah nama file jika dokumen sudah direview:

```jsx
{isReviewed && onUpdateStatus && (
    <span className="mt-1 inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 border border-blue-200">
        ✓ Sudah direview • Menunggu mahasiswa upload ulang
    </span>
)}
```

#### Button Disable Logic

Button approve/reject disabled jika `isReviewed === true`:

```jsx
<button
    type="button"
    disabled={isUpdatingStatus || isReviewed}
    onClick={() => onUpdateStatus(doc, "approve")}
    title={isReviewed ? "Dokumen sudah direview. Menunggu mahasiswa upload ulang." : "Approve dokumen"}
    className={`... disabled:opacity-50 disabled:cursor-not-allowed`}
>
    <Check size={12} />
    <span>{isUpdatingStatus ? "..." : "Approve"}</span>
</button>
```

## 🔄 Flow Diagram

```
1. SuperAdmin klik Approve/Reject
   ↓
2. Backend update status + set tanggal_status_update = NOW()
   ↓
3. is_reviewed = true (karena tanggal_upload <= tanggal_status_update)
   ↓
4. Button approve/reject disabled + badge "✓ Sudah direview"
   ↓
5. Mahasiswa upload ulang dokumen
   ↓
6. tanggal_upload > tanggal_status_update
   ↓
7. is_reviewed = false
   ↓
8. Button approve/reject aktif kembali
```

## 📊 States

| Kondisi | `tanggal_upload` | `tanggal_status_update` | `is_reviewed` | Button State |
|---------|------------------|-------------------------|---------------|--------------|
| Upload pertama | `2024-01-01 10:00` | `NULL` | `false` | Enabled |
| Setelah approve | `2024-01-01 10:00` | `2024-01-01 11:00` | `true` | Disabled |
| Upload ulang | `2024-01-02 09:00` | `2024-01-01 11:00` | `false` | Enabled |
| Approve lagi | `2024-01-02 09:00` | `2024-01-02 10:00` | `true` | Disabled |

## 🧪 Testing

### Manual Test Cases

1. **Test 1: First Review**
   - Login sebagai SuperAdmin
   - Lihat dokumen dengan status "menunggu"
   - Klik "Approve" → Should succeed
   - Refresh page → Button should be disabled + badge muncul

2. **Test 2: Prevent Duplicate Review**
   - Try to click "Reject" on already reviewed document
   - Backend should return 409 error
   - Frontend shows error message

3. **Test 3: Re-upload Reset**
   - Login sebagai mahasiswa
   - Upload ulang dokumen yang sudah direview
   - Login as SuperAdmin
   - Button should be enabled again

4. **Test 4: Rekognisi Documents**
   - Same flow for rekognisi documents
   - Should work identically

### SQL Verification

```sql
-- Check status update timestamps
SELECT 
    id_dokumen,
    jenis_dokumen,
    status,
    tanggal_upload,
    tanggal_status_update,
    CASE 
        WHEN tanggal_status_update IS NULL THEN 'Not Reviewed'
        WHEN tanggal_upload > tanggal_status_update THEN 'Need Re-review'
        ELSE 'Already Reviewed'
    END AS review_status
FROM Dokumen_Pendaftaran_Sempro
ORDER BY tanggal_upload DESC;
```

## 🎨 UI/UX Changes

### Before
```
[ Approve ] [ Reject ]
```
Both buttons always enabled (spam possible)

### After
```
[ Approve ] [ Reject ]  ← Initially enabled

After click Approve:
[ Approve ✓ ] [ Reject ]  ← Both disabled + tooltip
✓ Sudah direview • Menunggu mahasiswa upload ulang
```

## 📝 Error Messages

### Backend (409 Conflict)
```json
{
    "status": "error",
    "message": "Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.",
    "error_code": "ERR-DOC-ALREADY-REVIEWED"
}
```

### Frontend Notification
```
❌ Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.
```

## 🔐 Security Considerations

1. **Authorization**: Only SuperAdmin can update status (existing middleware)
2. **Race Condition**: Using `WITH (UPDLOCK, HOLDLOCK)` to prevent concurrent updates
3. **Timestamp Integrity**: Using server time (`GETDATE()`) not client time
4. **Validation**: Both frontend and backend validation

## 🚀 Deployment Steps

1. **Run Migration**:
   ```bash
   cd backend
   # Connect to SQL Server and run:
   # migrations/ADD_TANGGAL_STATUS_UPDATE_COLUMNS.sql
   ```

2. **Deploy Backend**:
   ```bash
   cd backend
   npm install
   npm start
   ```

3. **Deploy Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. **Verify**:
   - Check database columns exist
   - Test approve/reject flow
   - Test re-upload flow

## 📚 Files Changed

### Backend
- `backend/src/repositories/dokumen.repository.js` ✓
- `backend/src/services/dokumen.service.js` ✓
- `backend/migrations/ADD_TANGGAL_STATUS_UPDATE_COLUMNS.sql` ✓

### Frontend
- `frontend/src/components/DokumenShared.jsx` ✓

## 🔄 Rollback Plan

If needed to rollback:

```sql
-- Remove columns
ALTER TABLE dbo.Dokumen_Pendaftaran_Sempro
DROP COLUMN tanggal_status_update;

ALTER TABLE dbo.Dokumen_Pendaftaran_SidangTA
DROP COLUMN tanggal_status_update;

ALTER TABLE dbo.Rekognisi
DROP COLUMN tanggal_status_update;
```

Then revert code changes using git:
```bash
git revert <commit_hash>
```

## ✅ Acceptance Criteria

- [x] Database columns added
- [x] Backend logic prevents duplicate review
- [x] Frontend buttons disabled when reviewed
- [x] Visual indicator (blue badge) shown
- [x] Re-upload resets review state
- [x] Error handling works
- [x] Works for both Pendaftaran and Rekognisi
- [x] Documentation complete

## 📞 Support

If issues occur:
1. Check browser console for frontend errors
2. Check backend logs for API errors
3. Check SQL Server logs for database errors
4. Verify migration ran successfully

---

**Last Updated**: 2024-12-10
**Author**: Kiro AI
**Status**: ✅ Ready for Testing
