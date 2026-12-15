# Implementasi Lengkap Google Sheets Sync untuk Jadwal Kosong Ruangan

## Ringkasan

Dokumen ini menjelaskan implementasi lengkap untuk mengatasi 4 masalah utama yang disebutkan dalam analisis:

1. ✅ **Memasang joi** agar `npm start` dan endpoint POST `/api/v1/sync/google-sheets` bisa berjalan
2. ✅ **Menambahkan auto-sync berkala** (node-cron) atau tombol sync di frontend admin
3. ✅ **Menghubungkan `dbo.Jadwal_Kosong_Ruangan`** ke algoritma Generate Jadwal Otomatis
4. ✅ **Memperbaiki kasus 0 slot kosong** (data lama tetap dihapus)

---

## 1. Instalasi Dependencies

### Backend
```bash
cd backend
npm install
```

**Package yang terinstall:**
- `joi@18.3.2` - Sudah ada di package.json, digunakan untuk validasi
- `node-cron@3.0.3` - Baru ditambahkan untuk scheduled sync

---

## 2. Auto-Sync dengan Node-Cron

### File: `backend/server.js`

**Perubahan:**
- Ditambahkan import `node-cron`
- Ditambahkan import `googleSheetSyncService`
- Ditambahkan fungsi `setupAutoSync()` yang akan dijadwalkan via cron

**Environment Variables baru:**
```env
# Google Sheets Auto-Sync
AUTO_SYNC_GOOGLE_SHEETS=true              # Set true untuk mengaktifkan
AUTO_SYNC_SCHEDULE=0 2 * * *              # Cron schedule (default: 2 AM setiap hari)
AUTO_SYNC_CREATE_ROOMS=true               # Auto-create ruangan baru jika belum ada
```

**Contoh Cron Schedule:**
- `0 2 * * *` - Setiap hari jam 2 pagi
- `0 */6 * * *` - Setiap 6 jam
- `0 8,20 * * *` - Setiap hari jam 8 pagi dan 8 malam
- `0 0 * * 0` - Setiap Minggu jam 00:00

**Log Output:**
```
✓ Auto-sync Google Sheets diaktifkan (schedule: 0 2 * * *)
[CRON] Memulai auto-sync Google Sheets...
[CRON] Auto-sync selesai: { success: true, message: '...', dimasukkan: 217, ... }
```

---

## 3. Perbaikan Service (Kasus 0 Slot Kosong)

### File: `backend/src/services/googleSheetSync.service.js`

**Masalah lama:**
```javascript
if (dataRuangKosong.length === 0) {
  return {
    success: true,
    message: 'Tidak ada ruang kosong ditemukan di Google Sheets',
    dimasukkan: 0,
    ruangTidakCocok: [],
    ruangBaru: [],
  };
}
```
❌ **Masalah:** Ketika 0 slot kosong (semua terisi), fungsi langsung return tanpa menghapus data lama di database.

**Perbaikan baru:**
```javascript
// Step 3: Simpan ke database (bahkan jika 0, untuk menghapus data lama)
console.log('Menyimpan ke database...');
const result = await ruangKosongRepo.simpanJadwalKosongRuangan(
  dataRuangKosong,
  { buatRuangBaru }
);

return {
  success: true,
  message: dataRuangKosong.length === 0 
    ? 'Tidak ada ruang kosong ditemukan di Google Sheets (data lama telah dihapus)'
    : `Berhasil sync ${result.dimasukkan} slot ruang kosong dari Google Sheets`,
  ...result,
};
```
✅ **Solusi:** Tetap memanggil `simpanJadwalKosongRuangan()` untuk menghapus data lama via transaksi.

---

## 4. Integrasi ke Algoritma Penjadwalan

### File: `backend/src/repositories/jadwal.repository.js`

**Perubahan:**

1. **Tambah query jadwal kosong ruangan:**
```javascript
const [mhs, jadwalAda, pemb, dsn, kpk, rng, kosong, kosongRuangan, terpakai] = await Promise.all([
  // ... query lain ...
  q(`SELECT kr.id_ruangan, kr.hari_tanggal, s.sesi_jam
     FROM dbo.Jadwal_Kosong_Ruangan kr
     JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
     WHERE kr.hari_tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)`,
    { a: tanggalAwal, b: tanggalAkhir }),
  // ...
]);
```

2. **Build Map ketersediaan ruangan:**
```javascript
// Ketersediaan ruangan (dari Google Sheets sync)
const ketersediaanRuangan = new Map();
kosongRuangan.recordset.forEach((r) => {
  const sesi = parseSesi(r.sesi_jam);
  if (!sesi) return;
  const key = `${r.id_ruangan}|${tglStr(r.hari_tanggal)}`;
  if (!ketersediaanRuangan.has(key)) ketersediaanRuangan.set(key, new Set());
  ketersediaanRuangan.get(key).add(sesi);
});
```

3. **Return ketersediaanRuangan:**
```javascript
return { 
  mahasiswa, 
  dosen, 
  ruangan: rng.recordset, 
  ketersediaan, 
  ketersediaanRuangan,  // ← BARU
  ruanganTerpakai, 
  dosenTerpakai 
};
```

### File: `backend/src/utils/scheduler.js`

**Perubahan:**

1. **Tambah parameter `ketersediaanRuangan` di JSDoc:**
```javascript
/**
 * @param {Map}    p.ketersediaanRuangan     Map("id_ruangan|tanggal" -> Set<sesi>) (dari Google Sheets)
 */
```

2. **Tambah fungsi `ruanganBebas()`:**
```javascript
const ruanganBebas = (idRuangan, tgl, sesi) => {
  if (roomBusy.has(`${idRuangan}|${tgl}|${sesi}`)) return false;
  
  // Jika ada data jadwal kosong ruangan dari Google Sheets, gunakan itu
  if (ketersediaanRuangan.size > 0) {
    const s = ketersediaanRuangan.get(`${idRuangan}|${tgl}`);
    return !!s && s.has(sesi);
  }
  
  // Jika tidak ada data Google Sheets, ruangan dianggap selalu tersedia (backward compatible)
  return true;
};
```

3. **Gunakan `ruanganBebas()` di loop penjadwalan:**
```javascript
outer:
for (const { tanggal, hari } of daftarHariKerja(tanggalMulai, jumlahHari)) {
  for (const r of [...ruangan].sort((a, b) => a.id_ruangan - b.id_ruangan)) {
    for (let sesi = 1; sesi <= jumlahSesi; sesi++) {
      if (antrian.length === 0) break outer;
      
      // Cek apakah ruangan bebas untuk slot ini
      if (!ruanganBebas(r.id_ruangan, tanggal, sesi)) continue;  // ← BARU
      
      // ... sisanya sama ...
    }
  }
}
```

**Logika:**
- Jika ada data di `dbo.Jadwal_Kosong_Ruangan`, ruangan **hanya** dijadwalkan jika slot ada di sheet
- Jika tabel kosong (belum pernah sync), ruangan tetap tersedia (backward compatible)

---

## 5. Frontend - API Client

### File Baru: `frontend/src/api/sync.js`

```javascript
import { apiFetch } from './auth';

/**
 * Trigger manual sync dari Google Sheets ke database
 * @param {boolean} buatRuangBaru - Auto-create ruangan jika belum ada di database
 * @returns {Promise<Object>}
 */
export async function triggerGoogleSheetSync(buatRuangBaru = false) {
  return await apiFetch('/sync/google-sheets', {
    method: 'POST',
    body: JSON.stringify({ buatRuangBaru }),
  });
}

/**
 * Ambil status sync terakhir
 * @returns {Promise<Object>}
 */
export async function getStatusSync() {
  return await apiFetch('/sync/google-sheets/status', {
    method: 'GET',
  });
}
```

---

## 6. Frontend - Komponen Sync Panel

### File Baru: `frontend/src/components/staff/GoogleSheetSyncPanel.jsx`

**Fitur:**
- ✅ Tombol "🔄 Sync Sekarang"
- ✅ Checkbox "Buat ruangan baru otomatis jika belum ada di database"
- ✅ Status sync terakhir (waktu, user, detail)
- ✅ Konfirmasi sebelum sync
- ✅ Loading state dan error handling
- ✅ Petunjuk penggunaan

**Screenshot Struktur:**
```
┌─────────────────────────────────────────────────────┐
│ Sync Google Sheets            [🔄 Sync Sekarang]   │
│ Sinkronisasi jadwal kosong ruangan...               │
├─────────────────────────────────────────────────────┤
│ ☑ Buat ruangan baru otomatis jika belum ada...     │
├─────────────────────────────────────────────────────┤
│ Status Sync Terakhir                                │
│   Status: ✓ Berhasil                               │
│   Waktu: 10 Jan 2025, 14:30                        │
│   Oleh: admin@example.com                          │
│   { "total_slot": 217, "dimasukkan": 217, ... }    │
├─────────────────────────────────────────────────────┤
│ ℹ Petunjuk:                                        │
│ • Pastikan Google Sheets sudah dikonfigurasi...    │
│ • Data lama akan dihapus dan diganti...            │
│ • Centang opsi "Buat ruangan baru"...              │
│ • Sync otomatis dapat diaktifkan via env var...    │
└─────────────────────────────────────────────────────┘
```

---

## 7. Frontend - Integrasi ke Dashboard

### File: `frontend/src/components/staff/StaffSidebar.jsx`

**Ditambahkan menu baru:**
```javascript
{renderMenuItem("sync_google_sheets", "Sync Google Sheets", SlidersHorizontal)}
```

### File: `frontend/src/components/staff/StaffDashboard.jsx`

**Import:**
```javascript
import GoogleSheetSyncPanel from "./GoogleSheetSyncPanel.jsx";
```

**Render Case:**
```javascript
case "sync_google_sheets":
  return isRoleAdminTA ? (
    <GoogleSheetSyncPanel />
  ) : (
    <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
  );
```

**Akses:** Hanya **SuperAdmin** (isRoleAdminTA) yang dapat mengakses menu ini.

---

## 8. Cara Menggunakan

### A. Sync Manual via UI (Frontend)

1. Login sebagai **SuperAdmin**
2. Di sidebar klik **"Sync Google Sheets"**
3. Centang **"Buat ruangan baru otomatis"** jika ingin auto-create ruangan
4. Klik **"🔄 Sync Sekarang"**
5. Konfirmasi dialog
6. Tunggu hingga selesai (muncul notifikasi sukses/error)

### B. Sync Manual via API

```bash
# Login dan dapatkan token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Password123!"}'

# Trigger sync (buatRuangBaru: true)
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{"buatRuangBaru": true}'
```

### C. Sync Otomatis (Scheduled)

**Edit `.env` di backend:**
```env
AUTO_SYNC_GOOGLE_SHEETS=true
AUTO_SYNC_SCHEDULE=0 2 * * *
AUTO_SYNC_CREATE_ROOMS=true
```

**Jalankan server:**
```bash
cd backend
npm start
```

**Log Output:**
```
✓ Auto-sync Google Sheets diaktifkan (schedule: 0 2 * * *)
Backend API Penjadwalan Tugas Akhir aktif!
```

Setiap hari jam 2 pagi, server akan otomatis sync dari Google Sheets.

---

## 9. Testing

### Test 1: Sync dengan Ruangan Baru

**Setup:**
1. Tambahkan ruangan baru di Google Sheets (misal: "Lab Komputer 4")
2. Isi slot kosong untuk ruangan tersebut

**Eksekusi:**
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"buatRuangBaru": true}'
```

**Expected:**
```json
{
  "success": true,
  "message": "Berhasil sync 217 slot ruang kosong dari Google Sheets",
  "data": {
    "dimasukkan": 217,
    "ruangBaru": [
      {"nama": "Lab Komputer 4", "id_ruangan": 12}
    ],
    "ruangTidakCocok": []
  }
}
```

### Test 2: Sync dengan 0 Slot (Semua Terisi)

**Setup:**
1. Di Google Sheets, isi semua sel (tidak ada slot kosong)

**Eksekusi:**
```bash
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"buatRuangBaru": false}'
```

**Expected:**
```json
{
  "success": true,
  "message": "Tidak ada ruang kosong ditemukan di Google Sheets (data lama telah dihapus)",
  "data": {
    "dimasukkan": 0,
    "ruangBaru": [],
    "ruangTidakCocok": []
  }
}
```

**Verifikasi Database:**
```sql
SELECT COUNT(*) FROM dbo.Jadwal_Kosong_Ruangan;
-- Expected: 0 (data lama dihapus)
```

### Test 3: Generate Jadwal dengan Constraint Ruangan

**Setup:**
1. Sync Google Sheets (ada 217 slot kosong)
2. Generate jadwal otomatis

**Eksekusi:**
```bash
curl -X POST http://localhost:3000/api/v1/jadwal/generate \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "tanggalMulai": "2026-12-07",
    "jumlahHari": 5,
    "dryRun": true
  }'
```

**Expected:**
- Mahasiswa hanya dijadwalkan di ruangan + sesi yang ada di `dbo.Jadwal_Kosong_Ruangan`
- Jika slot ruangan tidak tersedia, mahasiswa skip ke slot berikutnya

**Verifikasi:**
```sql
SELECT j.id_jadwal, j.tanggal, j.jam_mulai, r.nama_ruangan, m.nama
FROM dbo.Jadwal j
JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
JOIN dbo.Mahasiswa m ON m.nim = j.nim
WHERE j.tanggal BETWEEN '2026-12-07' AND '2026-12-11'
ORDER BY j.tanggal, j.jam_mulai;
```

Pastikan semua jadwal yang tergenerate memiliki slot yang sesuai dengan Google Sheets.

---

## 10. Troubleshooting

### Error: `Cannot find module 'joi'`

**Solusi:**
```bash
cd backend
npm install
```

### Error: `AUTO_SYNC_GOOGLE_SHEETS not enabled`

**Solusi:**
Tambahkan di `.env`:
```env
AUTO_SYNC_GOOGLE_SHEETS=true
AUTO_SYNC_SCHEDULE=0 2 * * *
```

### Error: `Google Sheets kosong atau tidak dapat diakses`

**Penyebab:**
- Credentials Google API tidak valid
- Sheet ID salah
- Permissions tidak mencukupi

**Solusi:**
1. Cek file `backend/credentials.json` (Google Service Account)
2. Cek `.env`:
   ```env
   GOOGLE_SHEET_ID=1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I
   GOOGLE_SHEET_RANGE=Sheet1
   ```
3. Pastikan service account sudah diberi akses **Editor** ke Google Sheets

### Ruangan tidak dijadwalkan meskipun ada di Google Sheets

**Penyebab:**
- Ruangan belum ada di tabel `dbo.Ruangan`
- `buatRuangBaru` = false saat sync

**Solusi:**
1. Sync ulang dengan `buatRuangBaru: true`
2. Atau tambah manual via SQL:
   ```sql
   INSERT INTO dbo.Ruangan (nama_ruangan) VALUES ('Lab Komputer 4');
   ```

---

## 11. Summary Perubahan File

| File | Status | Deskripsi |
|------|--------|-----------|
| `backend/package.json` | ✅ Existing | joi sudah ada, node-cron ditambahkan |
| `backend/server.js` | ✏️ Modified | Tambah auto-sync cron |
| `backend/src/services/googleSheetSync.service.js` | ✏️ Modified | Fix kasus 0 slot kosong |
| `backend/src/repositories/jadwal.repository.js` | ✏️ Modified | Query ketersediaanRuangan |
| `backend/src/utils/scheduler.js` | ✏️ Modified | Check ruanganBebas() |
| `frontend/src/api/sync.js` | 🆕 New | API client untuk sync |
| `frontend/src/components/staff/GoogleSheetSyncPanel.jsx` | 🆕 New | UI panel sync |
| `frontend/src/components/staff/StaffSidebar.jsx` | ✏️ Modified | Tambah menu sync |
| `frontend/src/components/staff/StaffDashboard.jsx` | ✏️ Modified | Render sync panel |

---

## 12. Checklist Final

- [x] joi terinstall dan endpoint `/api/v1/sync/google-sheets` berjalan
- [x] node-cron terinstall dan auto-sync bisa diaktifkan via env var
- [x] Tombol sync manual di frontend (SuperAdmin only)
- [x] Service fix: tetap hapus data lama meskipun 0 slot kosong
- [x] Repository: query jadwal kosong ruangan
- [x] Scheduler: check ketersediaanRuangan sebelum jadwalkan
- [x] Backward compatible: jika tabel kosong, ruangan tetap tersedia
- [x] Frontend API client + komponen UI
- [x] Dokumentasi lengkap

---

## 13. Next Steps (Opsional)

1. **Webhook Google Sheets** (mengganti cron):
   - Setup Google Apps Script trigger onChange
   - Hit endpoint `/api/v1/sync/google-sheets` saat sheet diedit
   - Lebih real-time daripada cron

2. **Multi-minggu mapping**:
   - Saat ini `getNextDateForDay()` hanya map 1 minggu ke depan
   - Bisa diperluas untuk support rentang beberapa minggu

3. **Notifikasi email** saat sync selesai:
   - Integrasikan dengan nodemailer
   - Kirim laporan sync ke SuperAdmin

4. **History log sync**:
   - Buat tabel `dbo.Sync_History`
   - Simpan snapshot setiap sync (timestamp, total_slot, success/fail)

---

## Kontak

Jika ada pertanyaan atau bug, hubungi tim development atau buat issue di repository project.

**Happy Scheduling! 🎓📅**
