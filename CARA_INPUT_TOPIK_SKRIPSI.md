# Cara Input Topik_Skripsi (Judul Penelitian/Skripsi)

## 📋 Ringkasan

Sistem penjadwalan TA UNS memiliki **DUA cara** untuk menyimpan judul/topik skripsi mahasiswa:

1. **Kolom `judul` di tabel `Mahasiswa`** - untuk judul penelitian/skripsi lengkap
2. **Tabel `Topik_Skripsi`** - untuk topik/kepakaran singkat (seperti "Enterprise Architecture", "Cyber Security", dll)

---

## ✅ 1. Input Judul Melalui Frontend (Saat Registrasi)

### Lokasi: Halaman Registrasi Mahasiswa
**File:** `frontend/src/pages/RegisterMahasiswa.jsx`

### Cara Kerja:
- Mahasiswa mengisi field **"Judul Penelitian / Skripsi (Judul)"** saat registrasi
- Data disimpan ke kolom `Mahasiswa.judul` (NVARCHAR(MAX))
- Judul bisa panjang dan detail
- Judul ditampilkan di halaman profil mahasiswa

### Contoh Input:
```
"Implementasi Machine Learning untuk Prediksi Harga Saham Menggunakan LSTM dan Random Forest"
```

### Backend Flow:
```
RegisterMahasiswa.jsx (form)
  ↓
auth.js (API call)
  ↓
auth.service.js → registerMahasiswa()
  ↓
auth.repository.js → registerMahasiswaViaSP()
  ↓
Stored Procedure: sp_RegisterMahasiswa
  ↓
INSERT INTO Mahasiswa (nim, nama, email, password, prodi, tahun_masuk, judul)
```

### Validation:
- **Required**: Ya
- **Min length**: 5 karakter (validators.js)
- **Error message**: "Judul terlalu singkat, tulis rencana judul usulan Anda."

---

## ❌ 2. Input Topik_Skripsi (TIDAK ADA UI FRONTEND)

### Tabel Database: `Topik_Skripsi`

**Schema:**
```sql
CREATE TABLE dbo.Topik_Skripsi (
    id_topik int IDENTITY(1, 1) NOT NULL,
    nim      varchar(15)        NOT NULL,
    topik    nvarchar(100)      NOT NULL,  -- Topik singkat/kepakaran
    CONSTRAINT PK_Topik_Skripsi PRIMARY KEY (id_topik),
    CONSTRAINT UQ_Topik_Skripsi_nim UNIQUE (nim),
    CONSTRAINT FK_Topik_Skripsi_Mahasiswa FOREIGN KEY (nim)
        REFERENCES dbo.Mahasiswa(nim) ON DELETE CASCADE
);
```

### Cara Input: **MANUAL VIA SQL SERVER**

**Belum ada UI di frontend untuk input/edit tabel `Topik_Skripsi`**

#### Contoh Query Insert:
```sql
-- Insert topik untuk mahasiswa baru
INSERT INTO [Penjadwalan Tugas Akhir].dbo.Topik_Skripsi (nim, topik)
VALUES ('M0521088', N'Enterprise Architecture');

-- atau

INSERT INTO [Penjadwalan Tugas Akhir].dbo.Topik_Skripsi (nim, topik)
VALUES ('M0523007', N'CSE');
```

#### Contoh Query Update:
```sql
-- Update topik mahasiswa yang sudah ada
UPDATE [Penjadwalan Tugas Akhir].dbo.Topik_Skripsi
SET topik = N'Machine Learning'
WHERE nim = 'M0521088';
```

---

## 🔍 Perbedaan Antara `Mahasiswa.judul` dan `Topik_Skripsi.topik`

| Aspek | `Mahasiswa.judul` | `Topik_Skripsi.topik` |
|-------|-------------------|----------------------|
| **Input via Frontend** | ✅ Ya (saat registrasi) | ❌ Tidak ada UI |
| **Tipe Data** | NVARCHAR(MAX) | NVARCHAR(100) |
| **Contoh** | "Implementasi ML untuk Prediksi..." | "Machine Learning" atau "CSE" |
| **Digunakan untuk** | Profil mahasiswa | Penjadwalan (matching kepakaran dosen) |
| **Ditampilkan di UI** | ✅ Ya (halaman profil) | ❌ Tidak |
| **Required** | Ya (validasi form) | Tidak wajib |

---

## 🎯 Penggunaan di Sistem

### 1. Mahasiswa.judul
**Digunakan di:**
- `MahasiswaProfil.jsx` - ditampilkan di halaman profil
- API Login response - disertakan dalam user object
- Registrasi mahasiswa

**Query:**
```javascript
// Di auth.repository.js
const user = {
  ...
  judul: row.judul || null,
  ...
};
```

### 2. Topik_Skripsi.topik
**Digunakan di:**
- `jadwal.repository.js` - untuk penjadwalan sidang (matching dengan kepakaran dosen)

**Query:**
```javascript
// Di jadwal.repository.js
LEFT JOIN dbo.Topik_Skripsi t ON t.nim = m.nim
```

---

## 📌 Rekomendasi

### Jika Ingin Menambah Fitur Edit Topik_Skripsi di Frontend:

1. **Buat endpoint API baru** di backend:
   ```javascript
   // routes: PUT /api/mahasiswa/topik
   // controller: mahasiswaController.updateTopikSkripsi()
   // service: mahasiswaService.updateTopikSkripsi(nim, topik)
   // repository: mahasiswaRepository.updateTopikSkripsi(nim, topik)
   ```

2. **Buat form di frontend**:
   - Tambahkan button "Edit Topik" di `MahasiswaProfil.jsx`
   - Modal dengan dropdown pilihan topik kepakaran:
     - Machine Learning
     - Cyber Security
     - Enterprise Architecture
     - CSE (Computer Science Education)
     - DIKE (Digital Knowledge Engineering)
     - ISHC (Information Systems and Human Computer)

3. **Validasi**:
   - Topik harus dari daftar yang sudah ditentukan
   - Max 100 karakter
   - Unique per NIM

### Atau: Gunakan `Mahasiswa.judul` Saja

Jika tabel `Topik_Skripsi` tidak terlalu penting, pertimbangkan untuk:
- Menggunakan `Mahasiswa.judul` untuk semua keperluan
- Menambahkan field `Mahasiswa.kategori_topik` untuk kepakaran singkat
- Menghapus dependency ke `Topik_Skripsi` di `jadwal.repository.js`

---

## 🔧 Status Saat Ini

✅ **Sudah ada:**
- Input judul via frontend (registrasi mahasiswa)
- Display judul di profil mahasiswa
- Tabel `Topik_Skripsi` di database

❌ **Belum ada:**
- UI untuk input/edit `Topik_Skripsi.topik`
- API endpoint untuk update topik
- Validasi topik di backend

---

## 📝 Kesimpulan

**Untuk input judul penelitian/skripsi lengkap:**
- ✅ Sudah bisa via frontend saat registrasi
- ✅ Disimpan di `Mahasiswa.judul`
- ✅ Ditampilkan di profil mahasiswa

**Untuk input topik kepakaran singkat (`Topik_Skripsi`):**
- ❌ Harus manual via SQL Server
- ❌ Belum ada UI di frontend
- 💡 Rekomendasi: Buat fitur baru atau gunakan `Mahasiswa.judul` saja

---

**File terkait:**
- Frontend: `frontend/src/pages/RegisterMahasiswa.jsx`
- Frontend: `frontend/src/components/mahasiswa/MahasiswaProfil.jsx`
- Backend: `backend/src/services/auth.service.js`
- Backend: `backend/src/repositories/jadwal.repository.js`
- Database: `database/06_setup_penjadwalan_tugas_akhir_lengkap.sql`
