# 🔄 Google Sheets Sync - Jadwal Kosong Ruangan

> **Integrasi lengkap sinkronisasi jadwal kosong ruangan dari Google Sheets ke database dengan auto-sync berkala dan UI admin panel**

---

## 📋 Daftar Isi

1. [Overview](#overview)
2. [Fitur Utama](#fitur-utama)
3. [Quick Start](#quick-start)
4. [Dokumentasi Lengkap](#dokumentasi-lengkap)
5. [Testing](#testing)
6. [Troubleshooting](#troubleshooting)

---

## Overview

Implementasi ini mengatasi 4 masalah utama dalam sistem penjadwalan:

| # | Masalah | Solusi | Status |
|---|---------|--------|--------|
| 1 | `npm start` error (joi not found) | Install joi via npm | ✅ DONE |
| 2 | Tidak ada auto-sync/manual sync UI | Node-cron + Admin Panel | ✅ DONE |
| 3 | Jadwal kosong ruangan tidak dipakai scheduler | Integrasi ke algoritma | ✅ DONE |
| 4 | Data lama tidak terhapus saat 0 slot | Fix transaksi database | ✅ DONE |

---

## Fitur Utama

### 🔧 Backend

- ✅ **Auto-Sync Berkala** via node-cron (configurable schedule)
- ✅ **REST API** untuk trigger manual sync dan status check
- ✅ **Integrasi Scheduler** - Generate jadwal dengan constraint ruangan
- ✅ **Audit Logging** - Semua sync tercatat di Log_audit
- ✅ **Auto-create Ruangan** - Buat ruangan baru otomatis jika belum ada
- ✅ **Transactional Sync** - Data consistency dengan SQL Transaction

### 🎨 Frontend

- ✅ **Admin Panel UI** - Interface modern untuk SuperAdmin
- ✅ **Tombol Sync Manual** - Trigger sync langsung dari dashboard
- ✅ **Status Sync Real-time** - Lihat hasil sync terakhir
- ✅ **Konfirmasi Dialog** - Safety check sebelum sync
- ✅ **Loading States** - UX feedback yang jelas

---

## Quick Start

### 1️⃣ Install Dependencies

```bash
cd backend
npm install
```

**Installed packages:**
- `joi@18.3.2` - Validation
- `node-cron@3.0.3` - Scheduled tasks

### 2️⃣ Konfigurasi Environment

Edit `backend/.env`:

```env
# Google Sheets Configuration
GOOGLE_SHEET_ID=1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I
GOOGLE_SHEET_RANGE=Sheet1

# Optional: Auto-Sync
AUTO_SYNC_GOOGLE_SHEETS=true
AUTO_SYNC_SCHEDULE=0 2 * * *
AUTO_SYNC_CREATE_ROOMS=true
```

**Cron Schedule Examples:**
- `0 2 * * *` - Setiap hari jam 2 pagi
- `0 */6 * * *` - Setiap 6 jam
- `*/30 * * * *` - Setiap 30 menit

### 3️⃣ Jalankan Server

```bash
npm start
```

**Expected Output:**
```
✓ Auto-sync Google Sheets diaktifkan (schedule: 0 2 * * *)
Backend API Penjadwalan Tugas Akhir aktif!
URL: http://localhost:3000/api/v1
Swagger Docs: http://localhost:3000/api-docs
```

### 4️⃣ Gunakan Fitur Sync

#### 🖥️ Via Frontend UI (Recommended)

1. Login sebagai **SuperAdmin**
2. Klik menu **"Sync Google Sheets"** di sidebar
3. Centang **"Buat ruangan baru otomatis"** jika perlu
4. Klik tombol **"🔄 Sync Sekarang"**
5. Konfirmasi & tunggu proses selesai

#### 🔧 Via API (cURL)

```bash
# 1. Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Password123!"}'

# 2. Trigger Sync
curl -X POST http://localhost:3000/api/v1/sync/google-sheets \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"buatRuangBaru": true}'
```

#### 📝 Via Test Script

```bash
cd backend
node test-sync.js
```

---

## Dokumentasi Lengkap

| File | Deskripsi |
|------|-----------|
| [**RINGKASAN_FINAL_IMPLEMENTASI.md**](./RINGKASAN_FINAL_IMPLEMENTASI.md) | 📄 Ringkasan singkat & checklist |
| [**IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md**](./IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md) | 📚 Dokumentasi teknis lengkap |
| [**QUICK_START_GOOGLE_SHEETS_SYNC.md**](./QUICK_START_GOOGLE_SHEETS_SYNC.md) | 🚀 Panduan cepat untuk user |
| [**CHANGELOG_GOOGLE_SHEETS_SYNC.md**](./CHANGELOG_GOOGLE_SHEETS_SYNC.md) | 📝 Daftar perubahan detail |
| [**TEST_IMPLEMENTASI.md**](./TEST_IMPLEMENTASI.md) | 🧪 Test checklist lengkap |

---

## Testing

### ✅ Quick Verification

```bash
cd backend

# Test 1: Sync manual
node test-sync.js

# Test 2: Verifikasi hasil sync
node test-sync-verify.js
```

### 🧪 Test Checklist

- [ ] Server start tanpa error
- [ ] Endpoint `/api/v1/sync/google-sheets` berjalan
- [ ] Frontend: Menu sync muncul untuk SuperAdmin
- [ ] Frontend: Tombol sync bekerja
- [ ] Database: Data tersimpan dengan benar
- [ ] Scheduler: Generate jadwal dengan constraint ruangan
- [ ] Auto-sync: Cron job berjalan sesuai schedule

**Detail lengkap:** Lihat [TEST_IMPLEMENTASI.md](./TEST_IMPLEMENTASI.md)

---

## Architecture

### 🗂️ File Structure

```
backend/
├── server.js                              ← Auto-sync setup
├── src/
│   ├── services/
│   │   └── googleSheetSync.service.js    ← Sync logic
│   ├── repositories/
│   │   ├── jadwal.repository.js          ← Query ketersediaanRuangan
│   │   └── ruangKosong.repository.js     ← CRUD jadwal kosong
│   ├── utils/
│   │   ├── scheduler.js                   ← ruanganBebas() check
│   │   └── googleSheets.js                ← Google API wrapper
│   ├── routes/
│   │   └── sync.routes.js                 ← /api/v1/sync/*
│   └── controllers/
│       └── googleSheetSync.controller.js  ← Trigger & status
├── test-sync.js                           ← Manual sync script
└── test-sync-verify.js                    ← Verification script

frontend/
├── src/
│   ├── api/
│   │   └── sync.js                        ← API client
│   └── components/
│       └── staff/
│           ├── GoogleSheetSyncPanel.jsx   ← UI panel
│           ├── StaffSidebar.jsx           ← Menu
│           └── StaffDashboard.jsx         ← Render
```

### 🔄 Data Flow

```
Google Sheets
    ↓
[Backend API] → Fetch data via googleapis
    ↓
[Service Layer] → Parse & calculate slots
    ↓
[Repository] → SQL Transaction (DELETE old + INSERT new)
    ↓
[Database] → dbo.Jadwal_Kosong_Ruangan + Sesi
    ↓
[Scheduler] → Check ketersediaanRuangan
    ↓
[Generate Jadwal] → Assign mahasiswa ONLY to available slots
```

### 🗄️ Database Schema

```sql
-- Jadwal kosong ruangan (parent)
dbo.Jadwal_Kosong_Ruangan
├── id_jadwal_kosong_ruangan (PK, IDENTITY)
├── id_ruangan (FK → dbo.Ruangan)
├── hari_tanggal (DATE)
└── keterangan (NVARCHAR)

-- Sesi per jadwal (child)
dbo.Jadwal_Kosong_Ruangan_Sesi
├── id_sesi_ruangan (PK, IDENTITY)
├── id_jadwal_kosong_ruangan (FK → Jadwal_Kosong_Ruangan)
└── sesi_jam (NVARCHAR) -- "Sesi 1 (08:00-09:00)"
```

---

## Troubleshooting

### ❌ Error: `Cannot find module 'joi'`

**Solusi:**
```bash
cd backend
npm install
```

### ❌ Error: `Google Sheets kosong atau tidak dapat diakses`

**Penyebab:**
- Credentials Google API tidak valid
- Sheet ID salah
- Permissions tidak mencukupi

**Solusi:**
1. Cek file `backend/credentials.json` ada
2. Cek `GOOGLE_SHEET_ID` di `.env`
3. Pastikan service account punya akses **Editor** ke Google Sheets

### ⚠️ Auto-sync tidak jalan

**Solusi:**
1. Set `AUTO_SYNC_GOOGLE_SHEETS=true` di `.env`
2. Restart server: `npm start`
3. Cek log output saat server start:
   ```
   ✓ Auto-sync Google Sheets diaktifkan (schedule: ...)
   ```

### ⚠️ Menu "Sync Google Sheets" tidak muncul

**Penyebab:** User bukan SuperAdmin

**Solusi:**
1. Pastikan login sebagai SuperAdmin
2. Cek role di database:
   ```sql
   SELECT email, role FROM dbo.Pengguna WHERE email = 'your@email.com';
   ```

### ⚠️ Ruangan tidak dijadwalkan meskipun ada di Google Sheets

**Penyebab:**
- Ruangan belum ada di tabel `dbo.Ruangan`
- `buatRuangBaru` = false saat sync

**Solusi:**
1. Sync ulang dengan `buatRuangBaru: true`
2. Atau tambah manual:
   ```sql
   INSERT INTO dbo.Ruangan (nama_ruangan) VALUES ('Lab Komputer 4');
   ```

---

## API Reference

### POST `/api/v1/sync/google-sheets`

Trigger manual sync dari Google Sheets ke database.

**Auth:** Bearer Token (SuperAdmin only)

**Request Body:**
```json
{
  "buatRuangBaru": true
}
```

**Response (Success):**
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

### GET `/api/v1/sync/google-sheets/status`

Ambil status sync terakhir.

**Auth:** Bearer Token (SuperAdmin / Admin_Dosen_TA)

**Response:**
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

## Environment Variables

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `GOOGLE_SHEET_ID` | String | Required | ID Google Sheets |
| `GOOGLE_SHEET_RANGE` | String | `Sheet1` | Nama sheet tab |
| `AUTO_SYNC_GOOGLE_SHEETS` | Boolean | `false` | Enable auto-sync |
| `AUTO_SYNC_SCHEDULE` | String | `0 2 * * *` | Cron schedule |
| `AUTO_SYNC_CREATE_ROOMS` | Boolean | `false` | Auto-create ruangan |

---

## 🎯 Next Steps

1. **Install & Configure:**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env sesuai kebutuhan
   ```

2. **Start Server:**
   ```bash
   npm start
   ```

3. **Test Sync:**
   - Via UI: Login SuperAdmin → Menu "Sync Google Sheets" → Klik "Sync Sekarang"
   - Via Script: `node test-sync.js`

4. **Verify:**
   ```bash
   node test-sync-verify.js
   ```

5. **Generate Jadwal:**
   - Login SuperAdmin
   - Menu "Jadwal TA" → "Generate Jadwal"
   - Mahasiswa akan dijadwalkan dengan constraint ruangan dari Google Sheets! ✨

---

## 📞 Support

- **Dokumentasi Lengkap:** [IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md](./IMPLEMENTASI_GOOGLE_SHEETS_SYNC_LENGKAP.md)
- **Quick Start:** [QUICK_START_GOOGLE_SHEETS_SYNC.md](./QUICK_START_GOOGLE_SHEETS_SYNC.md)
- **Testing Guide:** [TEST_IMPLEMENTASI.md](./TEST_IMPLEMENTASI.md)

---

## ✅ Status

**Version:** 1.0.0  
**Status:** 🟢 Production Ready  
**Last Update:** 2025-01-10

**Implementasi:**
- [x] Backend: Auto-sync + API endpoints
- [x] Frontend: Admin panel + UI components
- [x] Integration: Scheduler + Database
- [x] Documentation: Complete

---

**Happy Scheduling! 🎓📅**
