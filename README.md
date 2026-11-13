# Sistem Informasi Penjadwalan Tugas Akhir (SI-Penjadwalan TA)
**Fokus Implementasi: Autentikasi Login, Registrasi (Mahasiswa & Dosen), & Dashboard Profil Mahasiswa**

Sistem ini dibangun dengan **Clean Architecture (Route → Controller → Service → Repository)** dan terhubung langsung ke basis data **Microsoft SQL Server (`PenjadwalanTA`)** menggunakan driver `mssql` dan Stored Procedure atomik.

---

## 📁 Struktur Direktori Bersih

```
C:\PROJEK_RSI_PENJADWALAN\
├── database/                          # Skrip Basis Data SQL Server
│   ├── Database_Penjadwalan_TA.sql   # DDL 14 tabel utama
│   ├── 01_audit_log_and_triggers.sql # Log_audit, Trigger append-only, Trigger audit, SP
│   └── 03_seed_data.sql              # Akun awal demo (Mahasiswa & Dosen)
├── backend/                           # RESTful API (Node.js + Express)
│   ├── .env                           # Konfigurasi koneksi SQL Server (DBeaver), JWT, BCrypt
│   ├── .env.example
│   ├── package.json
│   ├── server.js                      # Entry point Express API (/api/v1/...)
│   └── src/
│       ├── config/                    # database.js & jwt.js
│       ├── controllers/               # auth.controller.js
│       ├── middlewares/               # auth.middleware.js, validate.middleware.js, rbac.middleware.js, error.middleware.js
│       ├── repositories/              # auth.repository.js (Parameterized SQL & Stored Procedures)
│       ├── routes/                    # auth.routes.js & index.js
│       ├── services/                  # auth.service.js (Pure Business Logic)
│       ├── utils/                     # response.js (JSON Envelope baku)
│       └── validators/                # auth.validator.js (Zod Schema)
└── frontend/                          # React 19 + Vite + Tailwind CSS
    ├── .env                           # VITE_API_BASE_URL
    ├── .env.example
    ├── package.json
    ├── vite.config.js                 # Proxy konfigurasi ke port 3000
    ├── index.html
    └── src/
        ├── api/                       # auth.js (API client & token storage)
        ├── components/                # Button, FormControls, icons, RegisterLayout, StatusMessage, RouteGuards
        │   └── mahasiswa/             # MahasiswaProfil.jsx, MahasiswaSidebar.jsx, MahasiswaTopbar.jsx
        ├── hooks/                     # useRegisterForm.js, useFormState.js
        ├── lib/                       # Form validators
        └── pages/                     # Login.jsx, RegisterMahasiswa.jsx, RegisterDosen.jsx, Dashboard.jsx
```

---

## 🎯 Fitur & Fungsionalitas yang Aktif

1. **Dashboard Login (`/`)**:
   - Autentikasi email dan kata sandi untuk akun Mahasiswa dan Dosen.
   - Pengecekan keamanan kata sandi menggunakan **bcrypt (cost factor = 12)**.
   - Mengeluarkan token **JWT Bearer Token** (masa aktif 24 jam).
   - Pengalihan langsung ke **Dashboard Mahasiswa (`/dashboard`)** setelah login sukses.
   - Tautan navigasi cepat ke **Daftar Mahasiswa** dan **Daftar Dosen**.

2. **Dashboard Registrasi Mahasiswa (`/register/mahasiswa`)**:
   - Field input: **NIM**, **Nama Lengkap**, **Email**, **Kata Sandi**, **Program Studi (Prodi)**, **Tahun Masuk**, dan **Judul Penelitian/Skripsi**.
   - Validasi data input menggunakan Zod schema.
   - Penyimpanan data secara atomik ke basis data melalui Stored Procedure `sp_registrasi_mahasiswa`.
   - Otomatis mencatat riwayat ke tabel `Log_audit` via Database Trigger.

3. **Dashboard Registrasi Dosen (`/register/dosen`)**:
   - Field input: **Nama Lengkap**, **NIP**, **Email**, **Kata Sandi**, dan **Bidang Kepakaran**.
   - Penyimpanan atomik ke tabel `Dosen` dan `Dosen_Kepakaran` melalui Stored Procedure `sp_registrasi_dosen`.
   - Otomatis mencatat riwayat ke tabel `Log_audit` via Database Trigger.

4. **Dashboard Mahasiswa (`/dashboard`)**:
   - **Hanya menampilkan Dashboard Profil**: Menampilkan data profil akademik mahasiswa (Nama Lengkap, NIM, Email, Program Studi, Tahun Masuk/Angkatan, dan Judul Penelitian/Skripsi) yang diambil langsung dari database SQL Server.
   - **Menu Sidebar Lain Dinonaktifkan**: Menu *Upload Berkas*, *Jadwal TA*, *Rekognisi*, *Dosen Pembimbing*, dan *Pesan* dikunci/dinonaktifkan sesuai spesifikasi dan tidak menampilkan dashboard lain.
   - **Tombol Keluar Akun (Logout)**: Menghapus token autentikasi dan mengembalikan pengguna ke halaman Login.
   - **Bebas Notifikasi RBAC**: Tidak ada pop-up atau layar peringatan pembatasan RBAC yang mengganggu antarmuka pengguna.

---

## 👥 Akun Demo untuk Pengujian

Kata sandi untuk semua akun demo: **`Password123!`**

| Nama Pengguna | Email | NIM / NIP | Peran |
|---|---|---|---|
| M. Sabiq Badrul Munir | `sabiq@student.uns.ac.id` | L0225036 | Mahasiswa |
| Rafa Khrisna Daneshwara | `rafa@student.uns.ac.id` | M0521088 | Mahasiswa |
| Dr. Budi Santoso, M.Kom. | `budi.santoso@staff.uns.ac.id` | 198005152005011002 | Dosen |

---

## 🚀 Cara Menjalankan

### Backend:
```powershell
cd C:\PROJEK_RSI_PENJADWALAN\backend
npm start
```
*API aktif di `http://localhost:3000/api/v1`*

### Frontend:
```powershell
cd C:\PROJEK_RSI_PENJADWALAN\frontend
npm run dev
```
*Website aktif di `http://localhost:5173`*
