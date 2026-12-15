# Setup Google Sheets Sync - Panduan Lengkap

## 📋 Daftar Isi
1. [Prasyarat](#prasyarat)
2. [Setup Google Service Account](#setup-google-service-account)
3. [Setup Backend](#setup-backend)
4. [Format Google Sheets](#format-google-sheets)
5. [Testing](#testing)
6. [Troubleshooting](#troubleshooting)

---

## 🔧 Prasyarat

### 1. Install Package yang Dibutuhkan

```bash
cd C:\PROJEK_RSI_PENJADWALAN\backend
npm install googleapis
```

### 2. Google Sheets URL

URL Google Sheets Anda:
```
https://docs.google.com/spreadsheets/d/1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I/edit?gid=1045117836#gid=1045117836
```

**Spreadsheet ID:** `1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I`

---

## 🔐 Setup Google Service Account

### Step 1: Buka Google Cloud Console

1. Buka https://console.cloud.google.com/
2. Login dengan akun Google Anda
3. Buat project baru atau pilih project existing

### Step 2: Enable Google Sheets API

1. Di menu navigasi, pilih **APIs & Services** > **Library**
2. Search "**Google Sheets API**"
3. Klik dan tekan tombol **ENABLE**

### Step 3: Buat Service Account

1. Di menu navigasi, pilih **APIs & Services** > **Credentials**
2. Klik **+ CREATE CREDENTIALS** > **Service Account**
3. Isi form:
   - **Service account name:** `penjadwalan-sheets-reader`
   - **Service account ID:** (auto-generated)
   - **Description:** `Service account untuk membaca jadwal dari Google Sheets`
4. Klik **CREATE AND CONTINUE**
5. **Grant this service account access to project:**
   - Role: **Viewer** (atau skip jika tidak diperlukan)
6. Klik **CONTINUE** > **DONE**

### Step 4: Buat dan Download Credentials Key

1. Di halaman **Credentials**, cari service account yang baru dibuat
2. Klik nama service account tersebut
3. Tab **KEYS** > **ADD KEY** > **Create new key**
4. Pilih format **JSON**
5. Klik **CREATE**
6. File JSON akan otomatis terdownload

**File ini berisi credentials rahasia! JANGAN commit ke Git!**

### Step 5: Copy Credentials ke Backend

```bash
# Buat folder config jika belum ada
mkdir C:\PROJEK_RSI_PENJADWALAN\backend\config

# Copy file JSON yang terdownload ke folder config
# Rename menjadi: google-credentials.json
copy "Downloads\penjadwalan-sheets-reader-xxxxx.json" "C:\PROJEK_RSI_PENJADWALAN\backend\config\google-credentials.json"
```

**Struktur folder:**
```
backend/
├── config/
│   ├── database.js
│   └── google-credentials.json  ← File ini
├── src/
└── server.js
```

### Step 6: Share Google Sheets dengan Service Account

1. Buka file Google Sheets Anda
2. Klik tombol **Share** (pojok kanan atas)
3. Copy **email service account** dari file JSON (field `client_email`)
   - Format: `penjadwalan-sheets-reader@project-id.iam.gserviceaccount.com`
4. Paste email tersebut ke field share
5. Set permission: **Viewer** (read-only)
6. **UNCHECK** "Notify people" (tidak perlu kirim email)
7. Klik **Share**

---

## ⚙️ Setup Backend

### 1. Update .env File

Edit file `backend/.env` dan tambahkan:

```env
# Google Sheets Configuration
GOOGLE_SHEET_ID=1EYSnoXx4qwEs-g5_nrS-SFaGSYZY0e0I
GOOGLE_SHEET_RANGE=Sheet1
```

**Catatan:** Ganti `Sheet1` dengan nama sheet yang sesuai di file Anda.

### 2. Update .gitignore

Pastikan file credentials tidak ter-commit:

```bash
# Edit backend/.gitignore
echo "config/google-credentials.json" >> backend/.gitignore
```

### 3. Restart Backend Server

```bash
cd C:\PROJEK_RSI_PENJADWALAN\backend
npm start
```

---

## 📊 Format Google Sheets yang Diharapkan

### Struktur Sheet

Sheet harus mengikuti format berikut:

```
┌──────┬──────┬────────────┬────────────┬────────────┐
│ Hari │ Sesi │ Ruang A    │ Ruang B    │ Ruang C    │
├──────┼──────┼────────────┼────────────┼────────────┤
│Senin │  1   │            │ Terpakai   │            │  ← Kosong = kosong
│Senin │  2   │ Terpakai   │            │ Terpakai   │
│Senin │  3   │            │            │            │
├──────┼──────┼────────────┼────────────┼────────────┤
│Selasa│  1   │ Terpakai   │            │            │
│Selasa│  2   │            │ Terpakai   │            │
└──────┴──────┴────────────┴────────────┴────────────┘
```

**Aturan:**
- **Header:** Baris dengan "Hari" di kolom 1 dan "Sesi" di kolom 2
- **Nama Ruangan:** Kolom 3 dst berisi nama ruangan
- **Sel Kosong:** Ruangan KOSONG/tersedia
- **Sel Terisi:** Ruangan TIDAK tersedia (dipakai kelas lain, maintenance, dll)
- **Hari:** Senin, Selasa, Rabu, Kamis, Jumat, Sabtu, Minggu
- **Sesi:** Angka 1, 2, 3, dst

### Contoh Jam Sesi (Opsional)

Jika ingin include informasi jam, tambahkan baris "Waktu":

```
┌──────┬──────────┬────────────┬────────────┐
│Waktu │   Sesi   │  Ruang A   │  Ruang B   │
├──────┼──────────┼────────────┼────────────┤
│07:30-│    1     │            │            │
│08:20 │          │            │            │
├──────┼──────────┼────────────┼────────────┤
│08:20-│    2     │ Terpakai   │            │
│09:10 │          │            │            │
└──────┴──────────┴────────────┴────────────┘
```

---

## 🧪 Testing

### 1. Test dari Postman/Insomnia

#### Login sebagai SuperAdmin

```http
POST http://localhost:3000/api/v1/auth/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "password123"
}
```

Copy `token` dari response.

#### Trigger Sync

```http
POST http://localhost:3000/api/v1/sync/google-sheets
Authorization: Bearer YOUR_TOKEN_HERE
Content-Type: application/json

{
  "buatRuangBaru": false
}
```

**Parameters:**
- `buatRuangBaru` (boolean, optional):
  - `false` (default): Ruangan yang tidak ada di database akan di-skip
  - `true`: Auto-create ruangan baru jika belum ada di database

**Response Success:**

```json
{
  "status": "success",
  "data": {
    "success": true,
    "message": "Berhasil sync 150 slot ruang kosong dari Google Sheets",
    "dimasukkan": 150,
    "ruangTidakCocok": [],
    "ruangBaru": []
  },
  "message": "Berhasil sync 150 slot ruang kosong dari Google Sheets",
  "errors": []
}
```

**Response dengan Ruangan Tidak Cocok:**

```json
{
  "status": "success",
  "data": {
    "dimasukkan": 120,
    "ruangTidakCocok": ["Ruang Lab Baru", "Ruang Meeting"],
    "ruangBaru": []
  },
  "message": "Berhasil sync 120 slot ruang kosong dari Google Sheets"
}
```

#### Get Status Sync

```http
GET http://localhost:3000/api/v1/sync/google-sheets/status
Authorization: Bearer YOUR_TOKEN_HERE
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "status": "success",
    "waktu": "2026-12-09T16:30:00.000Z",
    "user": "admin@example.com",
    "detail": {
      "total_slot": 150,
      "dimasukkan": 150,
      "ruang_tidak_cocok": 0,
      "ruang_baru": 0
    }
  }
}
```

### 2. Test dari Backend Console

Buat file test:

```javascript
// backend/test-sync.js
const sql = require('mssql');
const service = require('./src/services/googleSheetSync.service');

async function test() {
  try {
    console.log('Starting sync test...');
    
    const result = await service.syncJadwalKosongRuangan({
      buatRuangBaru: false,
      userEmail: 'test@example.com',
      ip: '127.0.0.1',
    });

    console.log('Sync result:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

test();
```

Run:
```bash
node backend/test-sync.js
```

---

## 🐛 Troubleshooting

### Error: "Google credentials tidak ditemukan"

**Penyebab:** File `google-credentials.json` tidak ada atau path salah

**Solusi:**
1. Cek apakah file ada di `backend/config/google-credentials.json`
2. Pastikan nama file exact match (case-sensitive)
3. Verifikasi isi file adalah valid JSON

### Error: "Gagal mengambil data dari Google Sheets"

**Penyebab:** 
- Service account belum di-share ke Google Sheets
- Google Sheets API belum enabled
- Spreadsheet ID salah

**Solusi:**
1. Verifikasi Spreadsheet ID di `.env` benar
2. Cek email service account sudah di-share ke sheet (dengan permission Viewer)
3. Enable Google Sheets API di Google Cloud Console

### Error: "The caller does not have permission"

**Penyebab:** Service account tidak punya akses ke Google Sheets

**Solusi:**
1. Buka Google Sheets
2. Klik **Share**
3. Tambahkan email service account dengan permission **Viewer**

### Warning: "ruangTidakCocok: ['Ruang A', 'Ruang B']"

**Penyebab:** Nama ruangan di Google Sheets tidak ada di tabel `Ruangan` di database

**Solusi 1 (Recommended):** Insert ruangan manual ke database
```sql
INSERT INTO dbo.Ruangan (nama_ruangan)
VALUES 
  (N'Ruang A'),
  (N'Ruang B');
```

**Solusi 2:** Set `buatRuangBaru: true` di request body (auto-create)

### Error: "Google Sheets kosong atau tidak dapat diakses"

**Penyebab:**
- Sheet name salah
- Sheet benar-benar kosong
- Format tidak sesuai

**Solusi:**
1. Cek nama sheet di `.env` (`GOOGLE_SHEET_RANGE`)
2. Verifikasi ada data di sheet
3. Pastikan format sesuai dengan yang dijelaskan di atas

---

## 🔄 Automatic Sync (Cron Job)

Jika ingin sync otomatis setiap X menit, tambahkan cron job:

### Option 1: Using node-cron

```bash
npm install node-cron
```

Edit `backend/server.js`:

```javascript
const cron = require('node-cron');
const googleSheetSync = require('./src/services/googleSheetSync.service');

// Sync setiap 30 menit
cron.schedule('*/30 * * * *', async () => {
  console.log('Running scheduled Google Sheets sync...');
  
  try {
    await googleSheetSync.syncJadwalKosongRuangan({
      buatRuangBaru: false,
      userEmail: 'system-cron',
      ip: '127.0.0.1',
    });
    console.log('Scheduled sync completed successfully');
  } catch (error) {
    console.error('Scheduled sync failed:', error.message);
  }
});
```

### Option 2: Windows Task Scheduler

Buat batch file `sync-sheets.bat`:

```batch
@echo off
cd C:\PROJEK_RSI_PENJADWALAN\backend
node test-sync.js
```

Tambahkan ke Windows Task Scheduler untuk run setiap 30 menit.

---

## 📚 File Structure

```
backend/
├── config/
│   ├── database.js
│   └── google-credentials.json         ← Google Service Account credentials
├── src/
│   ├── controllers/
│   │   └── googleSheetSync.controller.js
│   ├── repositories/
│   │   └── ruangKosong.repository.js
│   ├── routes/
│   │   ├── index.js                    ← Updated
│   │   └── sync.routes.js              ← New
│   ├── services/
│   │   └── googleSheetSync.service.js
│   └── utils/
│       └── googleSheets.js
├── .env                                 ← Add GOOGLE_SHEET_ID
├── .gitignore                           ← Add config/google-credentials.json
└── server.js
```

---

## ✅ Checklist Setup

- [ ] Install package `googleapis`
- [ ] Buat Google Service Account
- [ ] Download credentials JSON
- [ ] Copy credentials ke `backend/config/google-credentials.json`
- [ ] Update `.gitignore`
- [ ] Enable Google Sheets API
- [ ] Share Google Sheets dengan service account email
- [ ] Update `.env` dengan `GOOGLE_SHEET_ID`
- [ ] Restart backend server
- [ ] Test sync via Postman
- [ ] Verifikasi data masuk ke database

---

## 🎯 Next Steps

Setelah sync berhasil:

1. ✅ **Verifikasi data di database:**
   ```sql
   SELECT * FROM dbo.Jadwal_Kosong_Ruangan;
   SELECT * FROM dbo.Jadwal_Kosong_Ruangan_Sesi;
   ```

2. ✅ **Buat UI untuk trigger sync** (opsional)
   - Button di dashboard admin untuk sync manual
   - Tampilkan status sync terakhir

3. ✅ **Setup automatic sync** (opsional)
   - Cron job setiap 30 menit
   - Webhook dari Google Sheets (advanced)

---

**Dibuat:** 9 Desember 2026  
**Version:** 1.0.0
