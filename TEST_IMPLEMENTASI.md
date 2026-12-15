# Test Implementasi Google Sheets Sync

## Checklist Verifikasi

### ✅ 1. Dependencies Terinstall

**Test:**
```bash
cd backend
npm list joi node-cron
```

**Expected Output:**
```
penjadwalan-ta-backend@1.0.0
├── joi@18.3.2
└── node-cron@3.0.3
```

---

### ✅ 2. File-File Sudah Dimodifikasi/Dibuat

**Backend Files:**
- [x] `backend/server.js` - Import cron & setupAutoSync()
- [x] `backend/src/services/googleSheetSync.service.js` - Fix 0 slot
- [x] `backend/src/repositories/jadwal.repository.js` - Query ketersediaanRuangan
- [x] `backend/src/utils/scheduler.js` - ruanganBebas()
- [x] `backend/.env.example` - Contoh config

**Frontend Files:**
- [x] `frontend/src/api/sync.js` - API client
- [x] `frontend/src/components/staff/GoogleSheetSyncPanel.jsx` - UI panel
- [x] `frontend/src/components/staff/StaffSidebar.jsx` - Menu sync
- [x] `frontend/src/components/staff/StaffDashboard.jsx` - Render panel

**Documentation:**
- [x] `IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md`
- [x] `QUICK_START_GOOGLE_SHEETS_SYNC.md`
- [x] `CHANGELOG_GOOGLE_SHEETS_SYNC.md`

---

### 🧪 3. Test Server Start

**Test:**
```bash
cd backend
npm start
```

**Expected Output:**
```
Menginisialisasi koneksi ke basis data SQL Server...
Basis data terhubung.
ℹ Auto-sync Google Sheets tidak diaktifkan (set AUTO_SYNC_GOOGLE_SHEETS=true untuk mengaktifkan)
=======================================================
Backend API Penjadwalan Tugas Akhir aktif!
URL: http://localhost:3000/api/v1
Health Check: http://localhost:3000/api/v1/health
Swagger Docs: http://localhost:3000/api-docs
=======================================================
```

**Jika AUTO_SYNC_GOOGLE_SHEETS=true:**
```
✓ Auto-sync Google Sheets diaktifkan (schedule: 0 2 * * *)
```

---

### 🧪 4. Test Endpoint Health Check

**Test:**
```bash
curl http://localhost:3000/api/v1/health
```

**Expected:**
```json
{
  "status": "success",
  "data": {
    "service": "Sistem Informasi Penjadwalan Tugas Akhir API",
    "version": "v1.0.0",
    "timestamp": "2025-01-10T..."
  },
  "message": "API Beroperasi dengan Normal",
  "errors": []
}
```

---

### 🧪 5. Test Sync Endpoint (Butuh Token SuperAdmin)

**Step 1: Login**
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Password123!"}'
```

**Step 2: Copy token dari response**

**Step 3: Trigger Sync**
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{"buatRuangBaru": true}'
```

**Expected Response:**
```json
{
  "status": "success",
  "data": {
    "success": true,
    "message": "Berhasil sync 217 slot ruang kosong dari Google Sheets",
    "dimasukkan": 217,
    "ruangTidakCocok": [],
    "ruangBaru": [
      {"nama": "Lab Komputer 4", "id_ruangan": 12}
    ]
  }
}
```

---

### 🧪 6. Test Status Sync

```bash
curl -X GET http://localhost:3000/api/v1/sync/google-sheets/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected:**
```json
{
  "status": "success",
  "data": {
    "status": "success",
    "waktu": "2025-01-10T14:30:00.000Z",
    "user": "admin@example.com",
    "detail": {
      "total_slot": 217,
      "dimasukkan": 217,
      "ruang_tidak_cocok": 0,
      "ruang_baru": 1
    }
  }
}
```

---

### 🧪 7. Verifikasi Database

**Test Query 1: Cek jumlah slot**
```sql
SELECT COUNT(*) AS total_slot 
FROM dbo.Jadwal_Kosong_Ruangan;
```

**Expected:** `total_slot = 217` (atau sesuai data Google Sheets)

**Test Query 2: Lihat detail per ruangan**
```sql
SELECT 
  r.nama_ruangan,
  kr.hari_tanggal,
  s.sesi_jam,
  kr.keterangan
FROM dbo.Jadwal_Kosong_Ruangan kr
JOIN dbo.Ruangan r ON r.id_ruangan = kr.id_ruangan
JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s 
  ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
ORDER BY r.nama_ruangan, kr.hari_tanggal, s.sesi_jam;
```

**Expected:** Data sesuai dengan Google Sheets

**Test Query 3: Verifikasi ruangan baru dibuat**
```sql
SELECT id_ruangan, nama_ruangan, waktu_dibuat
FROM dbo.Ruangan
ORDER BY waktu_dibuat DESC;
```

---

### 🧪 8. Test Generate Jadwal dengan Constraint Ruangan

**Step 1: Pastikan sudah sync Google Sheets**

**Step 2: Generate Jadwal (Dry Run)**
```bash
curl -X POST http://localhost:3000/api/v1/jadwal/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "tanggalMulai": "2026-12-07",
    "jumlahHari": 5,
    "jumlahSesi": 9,
    "dryRun": true
  }'
```

**Step 3: Verifikasi Response**

Pastikan:
- [x] Field `jadwal` berisi array mahasiswa yang berhasil dijadwalkan
- [x] Field `gagal` berisi mahasiswa yang tidak bisa dijadwalkan
- [x] Semua jadwal hanya menggunakan ruangan + sesi yang ada di Google Sheets

**Step 4: Verifikasi Database (jika dryRun=false)**
```sql
SELECT 
  j.id_jadwal,
  j.tanggal,
  j.jam_mulai,
  j.jam_selesai,
  r.nama_ruangan,
  m.nama AS nama_mahasiswa
FROM dbo.Jadwal j
JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
JOIN dbo.Mahasiswa m ON m.nim = j.nim
WHERE j.tanggal BETWEEN '2026-12-07' AND '2026-12-11'
ORDER BY j.tanggal, j.jam_mulai;
```

**Cross-check dengan Google Sheets:**
- Semua kombinasi (ruangan, tanggal, jam) harus ada di Google Sheets
- Tidak ada jadwal di slot yang terisi/tidak tersedia

---

### 🧪 9. Test Auto-Sync (Scheduled)

**Step 1: Set environment variable**
```env
AUTO_SYNC_GOOGLE_SHEETS=true
AUTO_SYNC_SCHEDULE=*/2 * * * *
AUTO_SYNC_CREATE_ROOMS=true
```
*(Schedule: setiap 2 menit untuk testing)*

**Step 2: Restart server**
```bash
cd backend
npm start
```

**Step 3: Lihat log**

**Expected Output saat server start:**
```
✓ Auto-sync Google Sheets diaktifkan (schedule: */2 * * * *)
```

**Expected Output setiap 2 menit:**
```
[CRON] Memulai auto-sync Google Sheets...
Mengambil data dari Google Sheets...
Berhasil mengambil 11 baris dari Google Sheets
Menghitung ruang kosong dari data sheet...
Ditemukan 217 slot ruang kosong
Menyimpan ke database...
Sync selesai: { dimasukkan: 217, ruangTidakCocok: [], ruangBaru: [] }
[CRON] Auto-sync selesai: { success: true, message: '...', ... }
```

**Step 4: Cek Log_audit di database**
```sql
SELECT TOP 5
  log_id,
  user_email,
  jenis_aksi,
  new_values,
  waktu_dibuat
FROM dbo.Log_audit
WHERE jenis_aksi IN ('SYNC_GOOGLE_SHEETS', 'SYNC_GOOGLE_SHEETS_ERROR')
ORDER BY waktu_dibuat DESC;
```

**Expected:** Ada entry baru setiap 2 menit dengan `user_email = 'system-cron'`

---

### 🧪 10. Test Kasus 0 Slot Kosong

**Step 1: Edit Google Sheets**
- Isi SEMUA sel dengan data (tidak ada sel kosong)

**Step 2: Trigger sync**
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"buatRuangBaru": false}'
```

**Expected Response:**
```json
{
  "status": "success",
  "data": {
    "success": true,
    "message": "Tidak ada ruang kosong ditemukan di Google Sheets (data lama telah dihapus)",
    "dimasukkan": 0,
    "ruangTidakCocok": [],
    "ruangBaru": []
  }
}
```

**Step 3: Verifikasi database**
```sql
SELECT COUNT(*) FROM dbo.Jadwal_Kosong_Ruangan;
```

**Expected:** `0` (data lama terhapus)

---

### 🧪 11. Test Frontend UI (Manual Testing)

**Step 1: Jalankan frontend**
```bash
cd frontend
npm run dev
```

**Step 2: Login sebagai SuperAdmin**
- Email: `admin@example.com`
- Password: `Password123!`

**Step 3: Navigasi ke menu "Sync Google Sheets"**
- Klik menu di sidebar kiri
- Pastikan panel muncul dengan benar

**Expected UI Elements:**
- [x] Judul "Sync Google Sheets"
- [x] Deskripsi singkat
- [x] Tombol "🔄 Sync Sekarang"
- [x] Checkbox "Buat ruangan baru otomatis..."
- [x] Section "Status Sync Terakhir"
- [x] Section "ℹ Petunjuk"

**Step 4: Test Sync Manual**
- Centang checkbox "Buat ruangan baru"
- Klik tombol "🔄 Sync Sekarang"
- Konfirmasi dialog
- Tunggu loading
- Pastikan muncul success message dengan detail:
  - Slot dimasukkan: X
  - Ruangan baru dibuat: X (jika ada)

**Step 5: Verifikasi Status Sync**
- Refresh halaman
- Section "Status Sync Terakhir" harus update dengan data terbaru:
  - Status: ✓ Berhasil
  - Waktu: [timestamp terbaru]
  - Oleh: [email user yang trigger]
  - Detail JSON

---

### 🧪 12. Test Error Handling

**Test 1: Sync tanpa token (Unauthorized)**
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json"
```

**Expected:** `401 Unauthorized`

**Test 2: Sync dengan role bukan SuperAdmin**

Login sebagai Dosen atau Mahasiswa, lalu:
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer DOSEN_TOKEN"
```

**Expected:** `403 Forbidden`

**Test 3: Google Sheets tidak dapat diakses**

Ubah `GOOGLE_SHEET_ID` di `.env` menjadi ID yang salah, lalu trigger sync.

**Expected:**
```json
{
  "status": "error",
  "message": "Google Sheets kosong atau tidak dapat diakses"
}
```

---

## 📊 Summary Test Results

| Test Case | Status | Notes |
|-----------|--------|-------|
| 1. Dependencies installed | ⏳ Pending | Run `npm list joi node-cron` |
| 2. Files modified/created | ✅ Done | All files ready |
| 3. Server start | ⏳ Pending | Run `npm start` |
| 4. Health check endpoint | ⏳ Pending | Test via curl |
| 5. Sync endpoint | ⏳ Pending | Need SuperAdmin token |
| 6. Status endpoint | ⏳ Pending | Need token |
| 7. Database verification | ⏳ Pending | Query database |
| 8. Generate jadwal with constraint | ⏳ Pending | Test scheduler |
| 9. Auto-sync scheduled | ⏳ Pending | Set env & monitor |
| 10. 0 slot kosong case | ⏳ Pending | Edit sheet & sync |
| 11. Frontend UI | ⏳ Pending | Manual testing |
| 12. Error handling | ⏳ Pending | Test unauthorized/forbidden |

---

## 🎯 Next Action Items

1. **Install dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure `.env`:**
   ```bash
   cp .env.example .env
   # Edit sesuai kebutuhan
   ```

3. **Start backend server:**
   ```bash
   npm start
   ```

4. **Run tests** sesuai checklist di atas

5. **Report results** (isi kolom Status di tabel Summary)

---

**Testing Date:** [To be filled]  
**Tester:** [To be filled]  
**Environment:** Development / Staging / Production  
**Result:** ✅ Pass / ⚠️ Partial / ❌ Fail
