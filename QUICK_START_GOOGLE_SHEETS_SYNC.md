# Quick Start: Google Sheets Sync

## 🚀 Cara Cepat Mengaktifkan Fitur Sync

### 1. Install Dependencies (Jika Belum)

```bash
cd backend
npm install
```

### 2. Konfigurasi Environment Variables

Edit file `backend/.env`:

```env
# Google Sheets Configuration
GOOGLE_SHEET_ID=1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I
GOOGLE_SHEET_RANGE=Sheet1

# Auto-Sync (Optional - untuk scheduled sync otomatis)
AUTO_SYNC_GOOGLE_SHEETS=true
AUTO_SYNC_SCHEDULE=0 2 * * *
AUTO_SYNC_CREATE_ROOMS=true
```

**Penjelasan:**
- `AUTO_SYNC_GOOGLE_SHEETS` - Set `true` untuk aktifkan auto-sync berkala
- `AUTO_SYNC_SCHEDULE` - Jadwal cron (default: setiap hari jam 2 pagi)
- `AUTO_SYNC_CREATE_ROOMS` - Otomatis buat ruangan baru jika belum ada di database

### 3. Jalankan Server

```bash
cd backend
npm start
```

Output yang diharapkan:
```
✓ Auto-sync Google Sheets diaktifkan (schedule: 0 2 * * *)
Backend API Penjadwalan Tugas Akhir aktif!
URL: http://localhost:3000/api/v1
```

### 4. Gunakan Fitur Sync

#### A. Via Frontend UI (Recommended)

1. Login sebagai **SuperAdmin**
2. Klik menu **"Sync Google Sheets"** di sidebar
3. Centang opsi "Buat ruangan baru otomatis" jika perlu
4. Klik tombol **"🔄 Sync Sekarang"**
5. Tunggu proses selesai

#### B. Via API (cURL)

```bash
# 1. Login dan dapatkan token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Password123!"}'

# 2. Copy token dari response
# 3. Trigger sync
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{"buatRuangBaru": true}'
```

#### C. Via Test Script

```bash
cd backend
node test-sync.js
```

---

## 🔍 Verifikasi Hasil

### 1. Cek Database

```sql
-- Cek jumlah jadwal kosong ruangan
SELECT COUNT(*) AS total_slot FROM dbo.Jadwal_Kosong_Ruangan;

-- Lihat detail per ruangan
SELECT 
  r.nama_ruangan,
  kr.hari_tanggal,
  s.sesi_jam
FROM dbo.Jadwal_Kosong_Ruangan kr
JOIN dbo.Ruangan r ON r.id_ruangan = kr.id_ruangan
JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
ORDER BY r.nama_ruangan, kr.hari_tanggal, s.sesi_jam;
```

### 2. Cek Status Sync via API

```bash
curl -X GET http://localhost:3000/api/v1/sync/google-sheets/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 📊 Contoh Response Sukses

```json
{
  "status": "success",
  "data": {
    "success": true,
    "message": "Berhasil sync 217 slot ruang kosong dari Google Sheets",
    "dimasukkan": 217,
    "ruangTidakCocok": [],
    "ruangBaru": [
      {
        "nama": "Lab Komputer 4",
        "id_ruangan": 12
      }
    ]
  },
  "message": "Berhasil sync 217 slot ruang kosong dari Google Sheets",
  "errors": []
}
```

---

## ⚠️ Troubleshooting

### Error: `Cannot find module 'joi'`
```bash
cd backend
npm install
```

### Error: `Google Sheets kosong atau tidak dapat diakses`
1. Cek `credentials.json` ada di folder `backend/`
2. Cek `GOOGLE_SHEET_ID` di `.env` sudah benar
3. Pastikan service account punya akses ke Google Sheets

### Auto-sync tidak jalan
1. Pastikan `AUTO_SYNC_GOOGLE_SHEETS=true` di `.env`
2. Restart server: `npm start`
3. Cek log output saat server start

---

## 📝 Catatan Penting

1. **Data lama akan dihapus** setiap kali sync (replace, bukan append)
2. **Ruangan baru** hanya dibuat jika `buatRuangBaru: true`
3. **Hanya SuperAdmin** yang bisa trigger sync manual via UI
4. **Auto-sync** berjalan di background sesuai jadwal cron

---

## 🎯 Langkah Selanjutnya

Setelah sync berhasil, coba **Generate Jadwal Otomatis**:

1. Login sebagai SuperAdmin
2. Klik menu **"Jadwal TA" > "Jadwal Sempro"** (atau Sidang Akhir)
3. Klik tombol **"Generate Jadwal"**
4. Isi parameter:
   - Tanggal Mulai
   - Jumlah Hari Kerja
   - Jumlah Sesi per Hari
5. Klik **"Generate (Simulasi)"** untuk preview atau **"Generate & Simpan"**

**Hasil:**
- Mahasiswa akan dijadwalkan **hanya** di ruangan + sesi yang tersedia di Google Sheets
- Jika slot tidak tersedia, mahasiswa akan di-skip ke slot berikutnya

---

Untuk dokumentasi lengkap, baca: **IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md**
