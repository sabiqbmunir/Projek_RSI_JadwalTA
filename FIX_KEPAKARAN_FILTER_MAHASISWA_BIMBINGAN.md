# Fix: Kepakaran Skripsi - Filter Mahasiswa Bimbingan

## 🐛 Bug yang Ditemukan

**Screenshot Error:**
```
localhost:5173 says
Gagal memuat daftar mahasiswa
```

**Masalah:**
- Dashboard "Kepakaran Skripsi" menampilkan **SEMUA mahasiswa** di database
- Dosen seharusnya hanya melihat **mahasiswa yang dia bimbing** saja
- Tidak ada filter berdasarkan relasi dosen-mahasiswa

**Expected Behavior:**
- **Dosen**: Hanya melihat mahasiswa yang dia bimbing (status Pembimbing = 'Disetujui')
- **Admin/Staff**: Melihat semua mahasiswa (untuk keperluan administrasi)

---

## ✅ Perbaikan yang Dilakukan

### **Commit:** `5970f49`

### 1. **Logic Perubahan**

#### **Before (❌ SALAH):**
```sql
SELECT m.nim, m.nama, m.judul, ts.topik
FROM Mahasiswa m
LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
WHERE m.nama LIKE '%search%' OR m.nim LIKE '%search%'
```
→ Menampilkan **SEMUA mahasiswa**, tidak ada filter

#### **After (✅ BENAR):**

**Untuk DOSEN:**
```sql
SELECT m.nim, m.nama, m.judul, ts.topik
FROM Mahasiswa m
LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
WHERE EXISTS (
    SELECT 1 FROM Pembimbing p 
    WHERE p.nim = m.nim 
    AND p.nip = @nip 
    AND LOWER(LTRIM(RTRIM(p.[status]))) = 'disetujui'
)
AND (m.nama LIKE '%search%' OR m.nim LIKE '%search%')
```
→ Hanya mahasiswa bimbingan yang statusnya **'Disetujui'**

**Untuk ADMIN/STAFF:**
```sql
SELECT m.nim, m.nama, m.judul, ts.topik
FROM Mahasiswa m
LEFT JOIN Topik_Skripsi ts ON ts.nim = m.nim
WHERE m.nama LIKE '%search%' OR m.nim LIKE '%search%'
```
→ Tetap menampilkan **SEMUA mahasiswa** (tidak ada filter)

---

### 2. **Implementation Details**

#### **Controller: `topikSkripsi.controller.js`**

**Perubahan:**
```javascript
async getMahasiswaWithTopik(req, res, next) {
    try {
        const filters = {
            page: req.query.page,
            per_page: req.query.per_page,
            search: req.query.search,
            nip: req.user?.nip || null,    // ✅ NIP dari JWT token
            role: req.user?.role || null   // ✅ Role dari JWT token
        };

        const result = await topikSkripsiService.getMahasiswaWithTopik(filters);
        // ...
    }
}
```

**Key Points:**
- ✅ Ambil `nip` dari `req.user.nip` (JWT token)
- ✅ Ambil `role` dari `req.user.role` (JWT token)
- ✅ Pass ke service layer

---

#### **Service: `topikSkripsi.service.js`**

**Perubahan:**
```javascript
async getMahasiswaWithTopik(filters) {
    const page = parseInt(filters.page) || 1;
    const per_page = parseInt(filters.per_page) || 15;
    const search = filters.search || '';
    const nip = filters.nip || null;      // ✅ NIP dosen
    const role = filters.role || null;    // ✅ Role user

    const result = await topikSkripsiRepository.getMahasiswaWithTopik({
        page, per_page, search, nip, role  // ✅ Pass ke repository
    });
    // ...
}
```

**Key Points:**
- ✅ Receive `nip` dan `role` dari controller
- ✅ Pass ke repository layer

---

#### **Repository: `topikSkripsi.repository.js`**

**Perubahan:**
```javascript
async getMahasiswaWithTopik({ page, per_page, search, nip, role }) {
    // Normalize role
    const normalizedRole = String(role || '').toLowerCase();
    const isDosen = normalizedRole.includes('dosen') 
                    && !normalizedRole.includes('admin') 
                    && !normalizedRole.includes('staff');

    // Build WHERE clause
    let whereConditions = [];
    
    // ✅ Filter untuk dosen: hanya mahasiswa bimbingan
    if (isDosen && nip) {
        whereConditions.push(`
            EXISTS (
                SELECT 1 FROM Pembimbing p 
                WHERE p.nim = m.nim 
                AND p.nip = @nip 
                AND LOWER(LTRIM(RTRIM(p.[status]))) = 'disetujui'
            )
        `);
    }

    // ✅ Filter search (if provided)
    if (search) {
        whereConditions.push('(m.nama LIKE @q OR m.nim LIKE @q)');
    }

    const whereClause = whereConditions.length > 0 
        ? 'WHERE ' + whereConditions.join(' AND ')
        : '';

    // Execute query...
}
```

**Key Points:**
- ✅ Detect apakah user adalah dosen (normalize role)
- ✅ Jika dosen: tambahkan filter `EXISTS` dengan join ke tabel `Pembimbing`
- ✅ Check status pembimbing harus `'disetujui'` (case-insensitive)
- ✅ Dynamic WHERE clause building

---

### 3. **Role Detection Logic**

```javascript
const normalizedRole = String(role || '').toLowerCase();
const isDosen = normalizedRole.includes('dosen') 
                && !normalizedRole.includes('admin') 
                && !normalizedRole.includes('staff');
```

**Contoh Role:**
- `"dosen"` → ✅ **isDosen = true** (filter mahasiswa bimbingan)
- `"Dosen"` → ✅ **isDosen = true** (filter mahasiswa bimbingan)
- `"admin_dosen_ta"` → ❌ **isDosen = false** (tampilkan semua mahasiswa)
- `"staff"` → ❌ **isDosen = false** (tampilkan semua mahasiswa)
- `"admin"` → ❌ **isDosen = false** (tampilkan semua mahasiswa)

---

### 4. **Database Query Logic**

#### **Tabel yang Digunakan:**

1. **`Mahasiswa`** - Data mahasiswa
2. **`Topik_Skripsi`** - Kepakaran mahasiswa (LEFT JOIN)
3. **`Pembimbing`** - Relasi dosen-mahasiswa (EXISTS subquery)

#### **Filter Logic:**

**Dosen:**
```sql
WHERE EXISTS (
    SELECT 1 FROM Pembimbing p 
    WHERE p.nim = m.nim 
    AND p.nip = @nip                              -- NIP dosen dari JWT
    AND LOWER(LTRIM(RTRIM(p.[status]))) = 'disetujui'  -- Status disetujui
)
```

**Status Pembimbing yang Valid:**
- `'Disetujui'` ✅
- `'disetujui'` ✅
- `' DiSeTuJuI '` ✅ (dengan trim dan lowercase)
- `'Menunggu'` ❌
- `'Ditolak'` ❌
- `NULL` ❌

---

## 📊 Testing Scenarios

### **Scenario 1: Login sebagai Dosen (NIP: D001)**

**Setup:**
```sql
-- Dosen D001 membimbing 3 mahasiswa
INSERT INTO Pembimbing (nim, nip, status) VALUES
  ('M0521088', 'D001', 'Disetujui'),
  ('M0522014', 'D001', 'Disetujui'),
  ('L0225036', 'D001', 'Menunggu');  -- Status belum disetujui
```

**Expected Result:**
- ✅ Mahasiswa M0521088 muncul (status Disetujui)
- ✅ Mahasiswa M0522014 muncul (status Disetujui)
- ❌ Mahasiswa L0225036 **TIDAK muncul** (status Menunggu)
- ❌ Mahasiswa lain yang tidak dibimbing D001 **TIDAK muncul**

---

### **Scenario 2: Login sebagai Admin TA**

**Expected Result:**
- ✅ **SEMUA mahasiswa** muncul di tabel
- ✅ Tidak ada filter berdasarkan pembimbing
- ✅ Admin bisa assign kepakaran untuk semua mahasiswa

---

### **Scenario 3: Dosen Tanpa Mahasiswa Bimbingan**

**Setup:**
```sql
-- Dosen D002 tidak memiliki mahasiswa dengan status 'Disetujui'
```

**Expected Result:**
- ⚠️ Tabel kosong dengan pesan "Tidak ada data mahasiswa"
- ℹ️ Ini behavior yang benar (dosen belum punya mahasiswa bimbingan)

---

### **Scenario 4: Search dengan Filter**

**Login:** Dosen D001 (punya 2 mahasiswa: M0521088 dan M0522014)

**Action:** Search "M0521"

**Expected Result:**
- ✅ Mahasiswa M0521088 muncul (match search + mahasiswa bimbingan)
- ❌ Mahasiswa M0522014 **TIDAK muncul** (tidak match search)
- ❌ Mahasiswa lain **TIDAK muncul** (bukan mahasiswa bimbingan)

---

## 🔄 Data Flow

### **Request Flow:**

```
1. Frontend: Call getMahasiswaWithTopik()
   ↓
2. API: GET /api/topik-skripsi/mahasiswa
   Headers: Authorization: Bearer <JWT_TOKEN>
   ↓
3. Middleware: authenticateJWT
   → Decode JWT token
   → Set req.user = { nip: 'D001', role: 'dosen', ... }
   ↓
4. Controller: topikSkripsiController.getMahasiswaWithTopik()
   → Extract nip dan role dari req.user
   → Pass ke service
   ↓
5. Service: topikSkripsiService.getMahasiswaWithTopik()
   → Forward nip dan role ke repository
   ↓
6. Repository: topikSkripsiRepository.getMahasiswaWithTopik()
   → Detect isDosen = true (from role)
   → Build WHERE clause dengan EXISTS filter
   → Execute SQL query dengan @nip parameter
   ↓
7. Database: SQL Server
   → Filter mahasiswa berdasarkan Pembimbing.nip dan status 'Disetujui'
   → Return recordset
   ↓
8. Response: { status: 'success', data: [...], pagination: {...} }
   ↓
9. Frontend: Display filtered mahasiswa di tabel
```

---

## 🧪 Manual Testing Steps

### **1. Test Dosen Filter**

```bash
# Login sebagai dosen (get JWT token)
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"dosen@uns.ac.id","password":"password123"}'

# Get mahasiswa list (dengan JWT token)
curl -X GET "http://localhost:3000/api/v1/topik-skripsi/mahasiswa?page=1&per_page=15" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**Expected:**
- Response hanya berisi mahasiswa yang dibimbing dosen tersebut
- Status pembimbing = 'Disetujui'

---

### **2. Test Admin Filter**

```bash
# Login sebagai admin
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@uns.ac.id","password":"password123"}'

# Get mahasiswa list
curl -X GET "http://localhost:3000/api/v1/topik-skripsi/mahasiswa?page=1&per_page=15" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**Expected:**
- Response berisi SEMUA mahasiswa
- Tidak ada filter pembimbing

---

### **3. Test Search with Filter**

```bash
# Login sebagai dosen
# Search mahasiswa dengan kata kunci "Ahmad"
curl -X GET "http://localhost:3000/api/v1/topik-skripsi/mahasiswa?search=Ahmad" \
  -H "Authorization: Bearer <JWT_TOKEN>"
```

**Expected:**
- Hanya mahasiswa bimbingan yang namanya mengandung "Ahmad"
- Mahasiswa lain tidak muncul meski namanya match

---

## 📋 Files Changed

### **Backend:**
- ✅ `backend/src/controllers/topikSkripsi.controller.js`
  - Add `nip` dan `role` extraction from `req.user`
  
- ✅ `backend/src/services/topikSkripsi.service.js`
  - Forward `nip` dan `role` parameters to repository
  
- ✅ `backend/src/repositories/topikSkripsi.repository.js`
  - Implement role detection logic
  - Build dynamic WHERE clause with EXISTS subquery
  - Filter mahasiswa bimbingan untuk dosen

---

## ✅ Git Status

**Commit:** `5970f49`  
**Branch:** `main`  
**Status:** ✅ Pushed to GitHub

**Commit Message:**
```
fix: kepakaran skripsi hanya menampilkan mahasiswa bimbingan untuk dosen

Logic Changes:
- Dosen: hanya melihat mahasiswa yang dia bimbing (status Pembimbing = 'Disetujui')
- Admin/Staff: melihat semua mahasiswa
- Filter berdasarkan NIP dosen dari JWT token (req.user.nip)
- Filter berdasarkan role dari JWT token (req.user.role)
- Query menggunakan EXISTS subquery ke tabel Pembimbing
```

---

## 🎉 Summary

### **Before Fix:**
- ❌ Semua mahasiswa ditampilkan
- ❌ Tidak ada filter berdasarkan pembimbing
- ❌ Dosen bisa assign kepakaran ke mahasiswa yang bukan bimbingannya

### **After Fix:**
- ✅ Dosen hanya melihat mahasiswa bimbingan (status 'Disetujui')
- ✅ Admin/Staff melihat semua mahasiswa
- ✅ Filter otomatis berdasarkan JWT token
- ✅ Security: dosen tidak bisa akses data mahasiswa lain
- ✅ Maintainable: role detection logic yang robust

---

## 📌 Notes

**JWT Token Structure:**
```javascript
{
  user_id: 1,
  email: "dosen@uns.ac.id",
  nama: "Dr. Ahmad",
  role: "dosen",         // ← Used for filtering
  nip: "198001012005011001",  // ← Used for JOIN
  // ...
}
```

**Tabel Pembimbing:**
```sql
CREATE TABLE Pembimbing (
    id_pembimbing int PRIMARY KEY,
    nim varchar(15),
    nip varchar(50),
    status nvarchar(50),  -- 'Disetujui', 'Menunggu', 'Ditolak'
    // ...
)
```

---

**Dibuat:** 10 Desember 2026  
**Status:** ✅ Fixed & Deployed  
**Commit:** 5970f49
