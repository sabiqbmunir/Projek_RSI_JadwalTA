# Integrasi Constraint Jadwal Dosen dengan Backend

## Ringkasan

Dokumen ini menjelaskan implementasi integrasi constraint jadwal dosen dari frontend (dashboard superadmin) dengan backend sistem penjadwalan. Sebelumnya, constraint jadwal dosen hanya disimpan di state frontend dan tidak tersimpan ke database. Sekarang constraint tersebut terintegrasi penuh dengan backend dan dapat digunakan oleh algoritma penjadwalan otomatis.

## Perubahan yang Dilakukan

### 1. Backend - Repository Layer

**File:** `backend/src/repositories/constraint.repository.js`

Repository baru yang mengelola akses ke tabel `Jadwal_Kosong_Dosen` dan `Jadwal_Kosong_Sesi` di database.

**Fungsi utama:**
- `simpanConstraint(data)` - Menyimpan constraint baru ke database
- `getConstraintList(filters)` - Mengambil daftar constraint dengan filter opsional
- `hapusConstraint(idJadwalKosong)` - Menghapus constraint berdasarkan ID
- `updateConstraint(idJadwalKosong, data)` - Update constraint yang sudah ada
- `getDosenKepakaran(nip)` - Mengambil kepakaran dosen
- `hapusConstraintByTanggalRange(tanggalMulai, tanggalAkhir)` - Hapus constraint dalam rentang tanggal

**Struktur data constraint:**
```javascript
{
  nip: "198005152005011002",
  tanggal: "2026-12-14",
  sesiIds: [1, 2, 3, 4] // Array sesi yang tersedia (1-9)
}
```

### 2. Backend - Service Layer

**File:** `backend/src/services/constraint.service.js`

Service layer yang menangani business logic dan validasi.

**Validasi yang diterapkan:**
- NIP dosen wajib diisi
- Tanggal harus berformat YYYY-MM-DD
- SesiIds harus array integer 1-9
- Jika statusKetersediaan = 'diblokir' dan blokirSeharian = true, maka sesiIds dikosongkan

**Audit logging:**
- Setiap create, update, dan delete constraint dicatat di audit log
- Menyimpan informasi user, IP address, dan detail perubahan

### 3. Backend - Controller Layer

**File:** `backend/src/controllers/constraint.controller.js`

Controller yang menangani HTTP request dan response.

**Endpoints:**
- `GET /api/v1/constraint` - Ambil daftar constraint
- `POST /api/v1/constraint` - Simpan constraint baru
- `PUT /api/v1/constraint/:id` - Update constraint
- `DELETE /api/v1/constraint/:id` - Hapus constraint
- `DELETE /api/v1/constraint/range/bulk` - Hapus constraint berdasarkan rentang tanggal

### 4. Backend - Validator

**File:** `backend/src/validators/constraint.validator.js`

Validasi request menggunakan Joi schema:
- `createConstraintSchema` - Validasi untuk create
- `updateConstraintSchema` - Validasi untuk update
- `deleteRangeSchema` - Validasi untuk delete by range

### 5. Backend - Routes

**File:** `backend/src/routes/constraint.routes.js`

Routing dengan middleware authentication dan authorization:
- Semua endpoint memerlukan authentication (JWT)
- GET endpoint bisa diakses oleh SuperAdmin, Admin_Dosen_TA, dan Dosen
- POST, PUT, DELETE hanya bisa diakses oleh SuperAdmin

**File:** `backend/src/routes/index.js`

Menambahkan route constraint ke routing utama:
```javascript
router.use('/constraint', constraintRoutes);
```

### 6. Frontend - API Integration

**File:** `frontend/src/api/auth.js`

Menambahkan method API untuk constraint:
```javascript
// Get list constraint
authApi.getConstraintList({ nip, tanggal_mulai, tanggal_akhir })

// Create constraint
authApi.createConstraint(data)

// Update constraint
authApi.updateConstraint(idJadwalKosong, data)

// Delete constraint
authApi.deleteConstraint(idJadwalKosong)

// Delete by range
authApi.deleteConstraintByRange(tanggal_mulai, tanggal_akhir)
```

### 7. Frontend - Komponen UI Terintegrasi

**File:** `frontend/src/components/staff/AdminConstraintDosenViewIntegrated.jsx`

Komponen React baru yang terintegrasi penuh dengan backend:

**Fitur:**
- Fetch constraint dari backend saat komponen dimount
- Form input constraint dengan validasi
- Edit dan hapus constraint dengan konfirmasi
- Loading state saat fetching dan saving
- Error handling yang proper
- Real-time update setelah CRUD operation
- Badge "Terintegrasi dengan Backend" di header

**File:** `frontend/src/components/staff/StaffDashboard.jsx`

Update komponen utama dashboard:
- Import `AdminConstraintDosenViewIntegrated` menggantikan `AdminConstraintDosenView`
- Hapus local state `dosenConstraints` (tidak diperlukan lagi)
- Hapus props `onSaveConstraint`, `onDeleteConstraint`, `onResetConstraints`
- Komponen sekarang mengelola datanya sendiri dari backend

## Struktur Database

Constraint disimpan ke 2 tabel:

### Tabel: Jadwal_Kosong_Dosen
```sql
CREATE TABLE Jadwal_Kosong_Dosen (
  id_jadwal_kosong INT IDENTITY(1,1) PRIMARY KEY,
  nip VARCHAR(25) NOT NULL,
  hari_tanggal DATE NOT NULL,
  id_jadwal INT NULL,
  FOREIGN KEY (nip) REFERENCES Dosen(nip),
  FOREIGN KEY (id_jadwal) REFERENCES Jadwal(id_jadwal)
)
```

### Tabel: Jadwal_Kosong_Sesi
```sql
CREATE TABLE Jadwal_Kosong_Sesi (
  id_jadwal_kosong INT NOT NULL,
  sesi_jam NVARCHAR(30) NOT NULL,
  PRIMARY KEY (id_jadwal_kosong, sesi_jam),
  FOREIGN KEY (id_jadwal_kosong) REFERENCES Jadwal_Kosong_Dosen(id_jadwal_kosong)
)
```

## Alur Data

### 1. Input Constraint (Create)

```
User Input Form
  ↓
Frontend: authApi.createConstraint(data)
  ↓
POST /api/v1/constraint
  ↓
Backend: constraint.controller.createConstraint()
  ↓
Backend: constraint.service.simpanConstraint()
  ↓
Backend: constraint.repository.simpanConstraint()
  ↓
Database: INSERT INTO Jadwal_Kosong_Dosen & Jadwal_Kosong_Sesi
  ↓
Audit Log: CONSTRAINT_CREATED
  ↓
Response ke Frontend
  ↓
Frontend: Refresh data dari backend
```

### 2. Ambil Constraint (Read)

```
Component Mount / Refresh Button
  ↓
Frontend: authApi.getConstraintList()
  ↓
GET /api/v1/constraint
  ↓
Backend: constraint.controller.getConstraintList()
  ↓
Backend: constraint.service.getConstraintList()
  ↓
Backend: constraint.repository.getConstraintList()
  ↓
Database: SELECT dengan JOIN ke tabel Dosen & Dosen_Kepakaran
  ↓
Enrich dengan kepakaran dosen
  ↓
Response ke Frontend
  ↓
Frontend: Tampilkan di tabel
```

### 3. Update Constraint (Update)

```
User klik Edit → Ubah data → Submit
  ↓
Frontend: authApi.updateConstraint(id, data)
  ↓
PUT /api/v1/constraint/:id
  ↓
Backend: constraint.controller.updateConstraint()
  ↓
Backend: constraint.service.updateConstraint()
  ↓
Backend: constraint.repository.updateConstraint()
  ↓
Database: UPDATE Jadwal_Kosong_Dosen, DELETE & INSERT Jadwal_Kosong_Sesi
  ↓
Audit Log: CONSTRAINT_UPDATED
  ↓
Response ke Frontend
  ↓
Frontend: Refresh data dari backend
```

### 4. Hapus Constraint (Delete)

```
User klik Hapus → Konfirmasi
  ↓
Frontend: authApi.deleteConstraint(id)
  ↓
DELETE /api/v1/constraint/:id
  ↓
Backend: constraint.controller.deleteConstraint()
  ↓
Backend: constraint.service.hapusConstraint()
  ↓
Backend: constraint.repository.hapusConstraint()
  ↓
Database: DELETE FROM Jadwal_Kosong_Dosen (CASCADE ke Sesi)
  ↓
Audit Log: CONSTRAINT_DELETED
  ↓
Response ke Frontend
  ↓
Frontend: Refresh data dari backend
```

## Integrasi dengan Scheduler

Scheduler yang ada di `backend/src/utils/scheduler.js` dan `backend/src/repositories/jadwal.repository.js` **sudah menggunakan** data dari tabel `Jadwal_Kosong_Dosen` dan `Jadwal_Kosong_Sesi`.

**File:** `backend/src/repositories/jadwal.repository.js`

Fungsi `ambilData()` sudah mengambil constraint dari database:

```javascript
const kosong = await q(`
  SELECT d.nip, d.hari_tanggal, s.sesi_jam
  FROM dbo.Jadwal_Kosong_Dosen d
  JOIN dbo.Jadwal_Kosong_Sesi s ON s.id_jadwal_kosong = d.id_jadwal_kosong
  WHERE d.hari_tanggal BETWEEN CAST(@a AS DATE) AND CAST(@b AS DATE)
`, { a: tanggalAwal, b: tanggalAkhir });
```

Data constraint ini kemudian digunakan oleh scheduler untuk:
1. Menentukan dosen mana yang tersedia di tanggal dan sesi tertentu
2. Memastikan dosen tidak dijadwalkan di luar jam kosongnya
3. Menghindari konflik jadwal antar dosen

## Testing

### 1. Test Manual - Create Constraint

```bash
# Login sebagai SuperAdmin
POST /api/v1/auth/login
{
  "email": "admin@example.com",
  "password": "password123"
}

# Create constraint
POST /api/v1/constraint
Authorization: Bearer <token>
{
  "nip": "198005152005011002",
  "tanggal": "2026-12-14",
  "sesiIds": [1, 2, 3, 4],
  "statusKetersediaan": "tersedia",
  "blokirSeharian": false,
  "tahap": "keduanya",
  "maksSesiPerHari": 3,
  "catatan": "Tersedia menguji di sesi pagi"
}
```

### 2. Test Manual - Get Constraints

```bash
# Get all constraints
GET /api/v1/constraint
Authorization: Bearer <token>

# Get constraints by NIP
GET /api/v1/constraint?nip=198005152005011002
Authorization: Bearer <token>

# Get constraints by date range
GET /api/v1/constraint?tanggal_mulai=2026-12-01&tanggal_akhir=2026-12-31
Authorization: Bearer <token>
```

### 3. Test Manual - Update Constraint

```bash
PUT /api/v1/constraint/1
Authorization: Bearer <token>
{
  "tanggal": "2026-12-15",
  "sesiIds": [2, 3, 4, 5]
}
```

### 4. Test Manual - Delete Constraint

```bash
DELETE /api/v1/constraint/1
Authorization: Bearer <token>
```

### 5. Test dari UI

1. Login sebagai SuperAdmin
2. Buka menu "Constraint Jadwal Dosen"
3. Pilih dosen, tanggal, dan sesi
4. Klik "Tambah Constraint"
5. Verifikasi data muncul di tabel
6. Coba edit constraint
7. Coba hapus constraint
8. Coba generate jadwal dan lihat constraint diterapkan

## Fitur Tambahan yang Bisa Dikembangkan

### 1. Bulk Import Constraint
Memungkinkan import constraint dari file Excel/CSV

### 2. Constraint Template
Menyimpan template constraint yang bisa digunakan ulang

### 3. Validasi Konflik
Cek apakah ada konflik antara constraint dengan jadwal yang sudah ada

### 4. Notifikasi
Kirim notifikasi ke dosen ketika constraint mereka digunakan dalam jadwal

### 5. Dashboard Statistik
Tampilkan statistik constraint per dosen, per tanggal, per sesi

### 6. Export Constraint
Export constraint ke Excel/PDF untuk dokumentasi

## Troubleshooting

### Error: "Constraint tidak ditemukan"
**Penyebab:** ID constraint tidak valid atau sudah dihapus
**Solusi:** Refresh data dan pastikan ID masih ada di database

### Error: "Gagal menyimpan constraint"
**Penyebab:** 
- NIP dosen tidak ditemukan
- Tanggal tidak valid
- Koneksi database bermasalah

**Solusi:**
- Pastikan dosen ada di database
- Gunakan format tanggal YYYY-MM-DD
- Cek koneksi database

### Error: "Unauthorized" / "Forbidden"
**Penyebab:** User tidak memiliki akses
**Solusi:** Login sebagai SuperAdmin

### Constraint tidak digunakan saat generate jadwal
**Penyebab:** 
- Constraint belum disimpan ke database
- Tanggal constraint di luar rentang generate
- Format sesi_jam tidak sesuai

**Solusi:**
- Verifikasi constraint ada di database
- Pastikan tanggal constraint dalam rentang generate
- Gunakan format "Sesi 1", "Sesi 2", dst.

## Kesimpulan

Integrasi constraint jadwal dosen dengan backend telah berhasil diimplementasikan dengan:

✅ **Backend API** yang lengkap dengan validation dan authorization
✅ **Repository pattern** untuk akses database yang terstruktur
✅ **Service layer** dengan business logic yang proper
✅ **Frontend terintegrasi** dengan loading state dan error handling
✅ **Audit logging** untuk tracking perubahan
✅ **Kompatibilitas** dengan scheduler yang sudah ada

Sistem sekarang dapat:
- Menyimpan constraint secara persisten ke database
- Menggunakan constraint dalam algoritma penjadwalan otomatis
- Mengelola constraint melalui UI yang user-friendly
- Tracking semua perubahan constraint melalui audit log

## Dokumentasi Terkait

- `CARA_MENJALANKAN_PROGRAM.md` - Cara menjalankan aplikasi
- `README.md` - Dokumentasi umum proyek
- `database/06_setup_penjadwalan_tugas_akhir_lengkap.sql` - Schema database
