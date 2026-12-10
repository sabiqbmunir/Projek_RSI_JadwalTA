# Fitur Kepakaran Skripsi untuk Dosen

## 📋 Ringkasan

Fitur baru di dashboard dosen untuk mengelola **topik kepakaran skripsi mahasiswa** yang digunakan sebagai salah satu constraint dalam proses penjadwalan Sempro dan Sidang TA.

---

## ✨ Fitur Utama

### 1. **Menu Navigasi "Kepakaran Skripsi"**
- Ditambahkan di sidebar dosen (khusus role `dosen`)
- Icon: `ClipboardList`
- Posisi: Setelah "Mahasiswa Bimbingan", sebelum "Input Nilai"

### 2. **Tabel Mahasiswa dengan Kepakaran**
Menampilkan kolom:
- **NIM** - dari tabel `Mahasiswa.nim`
- **Nama Mahasiswa** - dari tabel `Mahasiswa.nama`
- **Judul Skripsi** - dari tabel `Mahasiswa.judul`
- **Kepakaran** - dari tabel `Topik_Skripsi.topik` (dengan button untuk edit/tambah)

### 3. **Modal Pemilihan Kepakaran**
Desain sesuai gambar yang diberikan:
- **Single Choice** (radio button) - dosen hanya boleh memilih 1 kepakaran
- Pilihan kepakaran yang tersedia:
  - ISHC
  - CSE
  - DIKE
  - Cyber Security
  - Enterprise Architecture
  - Machine Learning
  - Data Science
  - Software Engineering
  - Network Engineering
  - Information Systems
- Button **"Batal"** dan **"OK"**
- Menampilkan NIM dan Nama mahasiswa di header modal

### 4. **Update ke Database**
- Ketika dosen klik **OK**, sistem akan:
  - **INSERT** jika NIM belum ada di `Topik_Skripsi`
  - **UPDATE** jika NIM sudah ada di `Topik_Skripsi`
- Atomik dan aman (upsert pattern)

### 5. **Constraint Penjadwalan**
⚠️ **PENTING - Syarat Wajib untuk Penjadwalan:**

Mahasiswa **HARUS memiliki topik kepakaran** di tabel `Topik_Skripsi` sebelum bisa masuk ke antrian penjadwalan Sempro atau Sidang TA.

**Jika topik kosong/null:**
- Mahasiswa tidak akan muncul di list kandidat penjadwalan
- Meskipun berkas pendaftaran sudah `approve`
- Meskipun pembimbing sudah `Disetujui`

---

## 🏗️ Struktur Implementasi

### Backend

#### 1. **Repository Layer**
**File:** `backend/src/repositories/topikSkripsi.repository.js`

```javascript
// Methods:
- getMahasiswaWithTopik({ page, per_page, search })
  → Query mahasiswa + LEFT JOIN Topik_Skripsi
  
- upsertTopikSkripsi(nim, topik)
  → UPDATE jika ada, INSERT jika belum
  
- getTopikByNim(nim)
  → Get topik berdasarkan NIM
```

#### 2. **Service Layer**
**File:** `backend/src/services/topikSkripsi.service.js`

```javascript
// Methods:
- getMahasiswaWithTopik(filters)
  → Pagination + search
  
- updateTopikSkripsi(nim, topik)
  → Validasi kepakaran harus dari ALLOWED_KEPAKARAN
  
- getAvailableKepakaran()
  → Return list kepakaran yang diperbolehkan
  
- getTopikByNim(nim)
```

**Validasi:**
- Topik harus dari daftar `ALLOWED_KEPAKARAN`
- NIM tidak boleh kosong
- Topik tidak boleh kosong

#### 3. **Controller Layer**
**File:** `backend/src/controllers/topikSkripsi.controller.js`

```javascript
// Endpoints:
GET  /api/topik-skripsi/mahasiswa     → List mahasiswa + topik
GET  /api/topik-skripsi/kepakaran     → List kepakaran tersedia
GET  /api/topik-skripsi/:nim          → Get topik by NIM
PUT  /api/topik-skripsi/:nim          → Update/insert topik
```

#### 4. **Routes**
**File:** `backend/src/routes/topikSkripsi.routes.js`

- Semua endpoint require authentication (`authenticateJWT`)
- Role yang diperbolehkan: `dosen`, `staff`, `admin`
- Swagger documentation included

#### 5. **Routes Registration**
**File:** `backend/src/routes/index.js`

```javascript
router.use('/topik-skripsi', topikSkripsiRoutes);
```

#### 6. **Constraint di Penjadwalan**
**File:** `backend/src/repositories/jadwal.repository.js`

**Modifikasi di method `ambilData()`:**

```javascript
const mahasiswa = mhs.recordset
  .map((m) => ({
    nim: m.nim,
    nama: m.nama,
    jenis_sidang: normalisasiJenis(m.jenis_sidang),
    kepakaran: normalisasiKepakaran(m.topik),
    pembimbing: pembMap.get(m.nim) || [],
    topik: m.topik, // Simpan topik asli untuk validasi
  }))
  .filter((m) => {
    if (!m.jenis_sidang) return false;
    
    // ⚠️ CONSTRAINT BARU: Mahasiswa harus memiliki topik kepakaran
    // Jika topik kosong/null, mahasiswa tidak boleh masuk antrian penjadwalan
    if (!m.topik || m.topik.trim() === '') return false;
    
    const key = `${m.nim}|${m.jenis_sidang}`;
    if (sudah.has(key) || seenCandidates.has(key)) return false;
    seenCandidates.add(key);
    return true;
  });
```

**Efek:**
- Mahasiswa tanpa topik kepakaran akan di-filter keluar
- Tidak akan masuk ke kandidat penjadwalan otomatis
- Dosen harus mengisi topik kepakaran terlebih dahulu

---

### Frontend

#### 1. **API Client**
**File:** `frontend/src/api/topikSkripsi.js`

```javascript
// Methods:
- getMahasiswaWithTopik({ page, per_page, search })
- updateTopikSkripsi(nim, topik)
- getAvailableKepakaran()
- getTopikByNim(nim)
```

#### 2. **Component: KepakaranSkripsiView**
**File:** `frontend/src/components/staff/KepakaranSkripsiView.jsx`

**Features:**
- Tabel mahasiswa dengan pagination (15 per page)
- Search bar (NIM atau nama)
- Button "Tambah Kepakaran" / nama kepakaran di kolom Kepakaran
- Alert info: mahasiswa tanpa kepakaran tidak akan masuk antrian penjadwalan
- Refresh button

**State Management:**
```javascript
- mahasiswaList: array mahasiswa
- loading: boolean
- searchQuery: string
- currentPage: number
- totalPages: number
- selectedMahasiswa: object (untuk modal)
- modalOpen: boolean
```

#### 3. **Component: KepakaranModal**
**Features:**
- Single choice radio buttons
- Daftar kepakaran dari API
- Highlight kepakaran yang sudah dipilih (emerald border + background)
- Loading state saat fetch kepakaran
- Saving state saat submit
- Button "Batal" dan "OK"

**Visual Design:**
- Modal centered dengan overlay gelap
- Header: Judul + info mahasiswa (NIM & nama)
- Body: List radio button dengan border + hover effect
- Footer: 2 button (Batal & OK)

#### 4. **Sidebar Integration**
**File:** `frontend/src/components/staff/StaffSidebar.jsx`

```jsx
{renderMenuItem("kepakaran_skripsi", "Kepakaran Skripsi", ClipboardList)}
```

#### 5. **Dashboard Integration**
**File:** `frontend/src/components/staff/StaffDashboard.jsx`

```jsx
case "kepakaran_skripsi":
  return <KepakaranSkripsiView />;
```

---

## 🎨 UI/UX Details

### Tabel Mahasiswa
- **Empty State:** "Tidak ada data mahasiswa"
- **Loading State:** Spinner dengan teks "Memuat data..."
- **Search:** Real-time search saat typing
- **Pagination:** Prev/Next button dengan counter halaman

### Button Kepakaran di Tabel
- **Belum ada kepakaran:**
  - Text: "Tambah Kepakaran"
  - Style: Border slate, background white, hover sky
  - Icon: BookOpen
  
- **Sudah ada kepakaran:**
  - Text: Nama kepakaran (e.g., "Machine Learning")
  - Style: Border emerald, background emerald-50, text emerald-700
  - Icon: BookOpen
  - Hover: emerald-100

### Modal Kepakaran
- **Radio Button:**
  - Selected: emerald-500 border, emerald-50 background, check icon
  - Unselected: slate-200 border, hover sky-300 border
  
- **Button OK:**
  - Disabled jika belum pilih kepakaran
  - Loading state: "Menyimpan..."
  
- **Button Batal:**
  - Disabled saat saving

### Alert Banner
- Style: amber-50 background, amber-200 border, amber-800 text
- Icon: 📌
- Message: "Mahasiswa yang belum memiliki kepakaran tidak akan masuk ke antrian penjadwalan Sempro atau Sidang TA."

---

## 🔄 Data Flow

### 1. Load Mahasiswa List
```
User click "Kepakaran Skripsi" menu
  ↓
KepakaranSkripsiView mount
  ↓
useEffect → loadMahasiswa()
  ↓
topikSkripsiApi.getMahasiswaWithTopik()
  ↓
GET /api/topik-skripsi/mahasiswa
  ↓
topikSkripsiController.getMahasiswaWithTopik()
  ↓
topikSkripsiService.getMahasiswaWithTopik()
  ↓
topikSkripsiRepository.getMahasiswaWithTopik()
  ↓
SQL: SELECT m.nim, m.nama, m.judul, ts.topik
     FROM Mahasiswa m
     LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
  ↓
Return { data, pagination }
  ↓
Display di tabel frontend
```

### 2. Update Kepakaran
```
User click button Kepakaran di tabel
  ↓
handleOpenModal(mahasiswa)
  ↓
Modal terbuka, load available kepakaran
  ↓
topikSkripsiApi.getAvailableKepakaran()
  ↓
GET /api/topik-skripsi/kepakaran
  ↓
Return array: ['ISHC', 'CSE', 'DIKE', ...]
  ↓
User pilih 1 kepakaran (radio button)
  ↓
User click "OK"
  ↓
handleSave()
  ↓
topikSkripsiApi.updateTopikSkripsi(nim, topik)
  ↓
PUT /api/topik-skripsi/:nim { topik: 'Machine Learning' }
  ↓
topikSkripsiController.updateTopikSkripsi()
  ↓
topikSkripsiService.updateTopikSkripsi()
  → Validasi topik harus dari ALLOWED_KEPAKARAN
  ↓
topikSkripsiRepository.upsertTopikSkripsi(nim, topik)
  ↓
SQL: Check if nim exists
     IF exists: UPDATE Topik_Skripsi SET topik = @topik WHERE nim = @nim
     IF not: INSERT INTO Topik_Skripsi (nim, topik) VALUES (@nim, @topik)
  ↓
Return { action: 'updated' or 'inserted', nim, topik }
  ↓
Update local state di frontend (optimistic update)
  ↓
Modal close
  ↓
Tabel refresh dengan data terbaru
```

### 3. Constraint Check di Penjadwalan
```
Admin click "Generate Jadwal"
  ↓
Scheduler call jadwalRepository.ambilData()
  ↓
Query mahasiswa dengan berkas pendaftaran status 'approve'
  ↓
LEFT JOIN Topik_Skripsi t ON t.nim = m.nim
  ↓
Filter mahasiswa:
  - Harus ada jenis_sidang
  - ⚠️ Harus ada topik (!m.topik || m.topik.trim() === '' → return false)
  - Belum punya jadwal
  - Tidak duplikat
  ↓
Mahasiswa tanpa topik di-exclude dari kandidat penjadwalan
  ↓
Hanya mahasiswa dengan topik yang akan dijadwalkan
```

---

## 📊 Database Schema

### Tabel: `Topik_Skripsi`

```sql
CREATE TABLE dbo.Topik_Skripsi (
    id_topik int IDENTITY(1, 1) NOT NULL,
    nim      varchar(15)        NOT NULL,
    topik    nvarchar(100)      NOT NULL,
    CONSTRAINT PK_Topik_Skripsi PRIMARY KEY (id_topik),
    CONSTRAINT UQ_Topik_Skripsi_nim UNIQUE (nim),
    CONSTRAINT FK_Topik_Skripsi_Mahasiswa FOREIGN KEY (nim)
        REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE
);
```

**Kolom:**
- `id_topik` - Primary key (auto increment)
- `nim` - Foreign key ke Mahasiswa.nim (unique)
- `topik` - Nama kepakaran (NVARCHAR(100))

**Constraints:**
- 1 NIM hanya boleh punya 1 topik (UNIQUE constraint)
- Cascade delete: jika mahasiswa dihapus, topik ikut terhapus

---

## 🧪 Testing Guide

### Manual Testing Steps:

#### 1. **Test Load Mahasiswa**
- Login sebagai dosen
- Click menu "Kepakaran Skripsi"
- Verify: tabel muncul dengan data mahasiswa
- Verify: kolom NIM, Nama, Judul Skripsi, Kepakaran tampil dengan benar

#### 2. **Test Search**
- Ketik NIM di search bar → verify: filter berdasarkan NIM
- Ketik nama di search bar → verify: filter berdasarkan nama
- Clear search → verify: tampil semua mahasiswa lagi

#### 3. **Test Pagination**
- Jika mahasiswa > 15, verify: pagination button muncul
- Click "Next" → verify: data halaman 2 muncul
- Click "Prev" → verify: kembali ke halaman 1

#### 4. **Test Add Kepakaran (NIM belum punya topik)**
- Click button "Tambah Kepakaran" di row mahasiswa
- Verify: modal terbuka
- Verify: list kepakaran muncul
- Pilih 1 kepakaran → verify: radio button ter-check, background emerald
- Click "OK" → verify: modal close, button di tabel berubah jadi nama kepakaran

#### 5. **Test Update Kepakaran (NIM sudah punya topik)**
- Click button kepakaran yang sudah ada (e.g., "Machine Learning")
- Verify: modal terbuka, radio button kepakaran lama ter-check
- Pilih kepakaran lain → click "OK"
- Verify: button di tabel update ke kepakaran baru

#### 6. **Test Modal Cancel**
- Click button kepakaran
- Modal terbuka → click "Batal"
- Verify: modal close tanpa save

#### 7. **Test Constraint Penjadwalan**
- Pastikan ada mahasiswa dengan berkas pendaftaran status `approve` tapi **belum punya topik**
- Login sebagai Admin TA
- Go to menu jadwal → click "Generate Jadwal"
- Input parameter penjadwalan → submit
- Verify: mahasiswa tanpa topik **tidak muncul** di hasil penjadwalan
- Assign topik ke mahasiswa tersebut via menu "Kepakaran Skripsi"
- Generate jadwal lagi
- Verify: mahasiswa sekarang **muncul** di hasil penjadwalan

#### 8. **Test Error Handling**
- Test dengan network error (disable backend)
- Test dengan invalid data
- Verify: error message muncul dengan jelas

---

## 🔐 Authorization

**Role yang bisa akses:**
- ✅ `dosen`
- ✅ `staff`
- ✅ `admin`

**Role yang tidak bisa akses:**
- ❌ `mahasiswa`
- ❌ Unauthenticated user

**Middleware:**
```javascript
authenticateJWT, requireRole(['dosen', 'staff', 'admin'])
```

---

## 📝 Error Codes

| Code | Message | Trigger |
|------|---------|---------|
| `ERR-TOPIK-01` | Kepakaran tidak valid | Topik tidak ada di ALLOWED_KEPAKARAN |
| `ERR-TOPIK-02` | NIM mahasiswa tidak boleh kosong | NIM kosong/null |
| `ERR-TOPIK-03` | Topik kepakaran harus dipilih | Body request tanpa topik |
| `ERR-TOPIK-04` | Topik kepakaran belum diisi | GET by NIM tapi data tidak ada |

---

## 🚀 Deployment Checklist

- [ ] Backend routes terdaftar di `routes/index.js`
- [ ] Frontend API client created
- [ ] Component integrated ke dashboard
- [ ] Sidebar menu added
- [ ] Database constraint tested
- [ ] Manual testing passed
- [ ] Error handling verified
- [ ] Authorization tested
- [ ] Documentation completed

---

## 📌 Important Notes

### Constraint Penjadwalan
⚠️ **CRITICAL:** Mahasiswa yang belum memiliki topik kepakaran di tabel `Topik_Skripsi` akan **otomatis di-exclude** dari proses penjadwalan, meskipun:
- Berkas pendaftaran sudah `approve`
- Pembimbing sudah `Disetujui`
- Semua syarat lain terpenuhi

**Solusi:** Dosen harus mengisi topik kepakaran melalui menu "Kepakaran Skripsi" sebelum mahasiswa bisa dijadwalkan.

### Upsert Pattern
Sistem menggunakan **upsert pattern** (UPDATE jika ada, INSERT jika belum):
- Tidak error jika NIM sudah ada
- Tidak error jika NIM belum ada
- Atomik dan safe

### Kepakaran List
Daftar kepakaran yang diperbolehkan di-hardcode di `ALLOWED_KEPAKARAN` di service layer. Jika ingin menambah kepakaran baru:
1. Update array `ALLOWED_KEPAKARAN` di `topikSkripsi.service.js`
2. Restart backend
3. Kepakaran baru akan otomatis tersedia di modal

---

## 🔗 Related Files

### Backend
- `backend/src/repositories/topikSkripsi.repository.js` ✅
- `backend/src/services/topikSkripsi.service.js` ✅
- `backend/src/controllers/topikSkripsi.controller.js` ✅
- `backend/src/routes/topikSkripsi.routes.js` ✅
- `backend/src/routes/index.js` ✅ (modified)
- `backend/src/repositories/jadwal.repository.js` ✅ (modified - constraint added)

### Frontend
- `frontend/src/api/topikSkripsi.js` ✅
- `frontend/src/components/staff/KepakaranSkripsiView.jsx` ✅
- `frontend/src/components/staff/StaffSidebar.jsx` ✅ (modified)
- `frontend/src/components/staff/StaffDashboard.jsx` ✅ (modified)

### Database
- Table: `Topik_Skripsi` (already exists)

---

## ✅ Implementation Status

**Backend:** ✅ Complete
- Repository ✅
- Service ✅
- Controller ✅
- Routes ✅
- Constraint ✅

**Frontend:** ✅ Complete
- API Client ✅
- Component ✅
- Modal ✅
- Integration ✅

**Testing:** ⏳ Pending
- Manual testing
- Edge cases
- Error scenarios

---

**Dibuat:** 10 Desember 2026  
**Versi:** 1.0.0  
**Status:** Ready for Testing 🚀
