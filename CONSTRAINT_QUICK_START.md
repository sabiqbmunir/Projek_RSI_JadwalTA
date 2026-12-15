# Quick Start - Constraint Jadwal Dosen

## 🚀 Langkah Cepat Menggunakan Fitur Constraint

### 1. Jalankan Backend & Frontend

```bash
# Terminal 1 - Backend
cd C:\PROJEK_RSI_PENJADWALAN\backend
npm start

# Terminal 2 - Frontend
cd C:\PROJEK_RSI_PENJADWALAN\frontend
npm run dev
```

### 2. Login sebagai SuperAdmin

- Buka browser: http://localhost:5173
- Login dengan akun SuperAdmin
- Email: `admin@example.com` (atau sesuai data seed)
- Password: `password123`

### 3. Buka Menu Constraint Jadwal Dosen

Sidebar → **Constraint Jadwal Dosen**

### 4. Input Constraint Baru

**Form Input:**
1. Pilih **Dosen** dari dropdown
2. Pilih **Tanggal** menggunakan date picker
3. Pilih **Sesi** yang tersedia (klik tombol sesi 1-9)
   - Gunakan preset: Pagi (1-4), Siang (6-9), atau Pilih Semua
4. (Opsional) Atur **Maks. Sesi Menguji/Hari** (default: 3)
5. (Opsional) Isi **Catatan**
6. Klik **"Tambah Constraint"**

**Contoh:**
- Dosen: Dr. Budi Santoso
- Tanggal: 2026-12-14
- Sesi: 1, 2, 3, 4 (Sesi Pagi)
- Maks: 3 sesi/hari
- Catatan: "Tersedia menguji di pagi hari"

### 5. Lihat Constraint di Tabel

Constraint yang baru ditambahkan akan langsung muncul di tabel di bawah form.

**Kolom Tabel:**
- Dosen & Kepakaran
- Tanggal
- Sesi Tersedia
- Aksi (Edit / Hapus)

### 6. Edit Constraint

1. Klik tombol **"Edit"** pada constraint yang ingin diubah
2. Form akan terisi dengan data constraint tersebut
3. Ubah tanggal atau sesi
4. Klik **"Simpan Perubahan"**

### 7. Hapus Constraint

1. Klik tombol **"Hapus"** pada constraint yang ingin dihapus
2. Konfirmasi penghapusan
3. Constraint akan hilang dari tabel dan database

### 8. Generate Jadwal dengan Constraint

1. Buka menu **"Jadwal TA & Sidang Akhir"**
2. Klik **"Generate Jadwal Otomatis"**
3. Isi form generate:
   - Tanggal Mulai
   - Jumlah Hari
   - Jam Mulai Pertama
   - Durasi Menit
   - Jumlah Sesi
4. Klik **"Generate"**

**Sistem akan otomatis:**
- Membaca constraint dari database
- Hanya menjadwalkan dosen di sesi yang tersedia
- Menghindari konflik dengan constraint yang sudah ada

### 9. Verifikasi Hasil

Setelah generate jadwal:
- Buka **"Daftar Jadwal"**
- Verifikasi bahwa dosen hanya dijadwalkan di sesi yang ada di constraint
- Cek audit log di menu **"Audit Log"** untuk tracking

## 📝 Tips & Best Practices

### Input Constraint yang Baik

✅ **DO:**
- Input constraint minimal 1 minggu sebelum generate jadwal
- Pastikan setiap dosen punya minimal 3-4 sesi tersedia per hari
- Gunakan catatan untuk menjelaskan alasan constraint
- Refresh data sebelum edit untuk memastikan data terbaru

❌ **DON'T:**
- Jangan input constraint dengan 0 sesi (kecuali memang dosen tidak tersedia)
- Jangan lupa cek kembali tanggal yang dipilih
- Jangan hapus constraint yang sudah digunakan dalam jadwal aktif

### Strategi Input Constraint

**Scenario 1: Dosen Tersedia Penuh**
- Tanggal: 2026-12-14
- Sesi: 1-9 (semua sesi)
- Maks: 3 sesi/hari
- → Dosen bisa menguji di semua sesi, max 3 mahasiswa

**Scenario 2: Dosen Tersedia Pagi Saja**
- Tanggal: 2026-12-15
- Sesi: 1, 2, 3, 4
- Maks: 2 sesi/hari
- → Dosen hanya menguji di pagi hari

**Scenario 3: Dosen Tersedia Siang Saja**
- Tanggal: 2026-12-16
- Sesi: 6, 7, 8, 9
- Maks: 2 sesi/hari
- → Dosen hanya menguji di siang hari

## 🔍 Troubleshooting Cepat

### "Constraint tidak muncul di tabel"
**Solusi:** Klik tombol **"Refresh Data"** di kanan atas

### "Gagal menyimpan constraint"
**Solusi:** 
1. Pastikan minimal 1 sesi dipilih
2. Cek format tanggal (YYYY-MM-DD)
3. Pastikan login sebagai SuperAdmin

### "Constraint tidak digunakan saat generate"
**Solusi:**
1. Pastikan tanggal constraint dalam rentang generate
2. Verifikasi constraint tersimpan di database (cek tabel)
3. Pastikan format sesi_jam: "Sesi 1", "Sesi 2", dst

### "Authorization error"
**Solusi:** 
1. Logout dan login kembali
2. Pastikan login sebagai SuperAdmin (bukan Dosen atau Mahasiswa)

## 📊 Melihat Statistik

**Di Dashboard Constraint:**
- **Total Aturan Constraint:** Jumlah constraint di database
- **Jadwal Kosong/Tersedia:** Jumlah constraint dengan sesi tersedia
- **Tanggal/Sesi Diblokir:** (Future feature)

## 🎯 Workflow Lengkap

```
1. Input Constraint Dosen
   ↓
2. Verifikasi di Tabel
   ↓
3. Generate Jadwal Otomatis
   ↓
4. Sistem Baca Constraint
   ↓
5. Jadwal Dibuat Sesuai Constraint
   ↓
6. Verifikasi Hasil di Daftar Jadwal
   ↓
7. Cek Audit Log untuk Tracking
```

## 📱 Screenshots Reference

**Halaman Constraint:**
```
┌─────────────────────────────────────────┐
│ Constraint Jadwal Dosen [Terintegrasi]  │
│ [Refresh Data]                          │
├─────────────────────────────────────────┤
│ Total: 10 | Tersedia: 10 | Diblokir: 0 │
├─────────────────────────────────────────┤
│ ┌── Form Input ──┐                      │
│ │ Dosen: [v]     │                      │
│ │ Tanggal: [__]  │                      │
│ │ Sesi: [1][2][3]│                      │
│ │ [Tambah]       │                      │
│ └────────────────┘                      │
├─────────────────────────────────────────┤
│ Daftar Constraint (10)                  │
│ [Search] [Filter]                       │
│ ┌────────────────────────────────────┐  │
│ │ Dosen | Tanggal | Sesi | Aksi     │  │
│ │ Budi  | 12/14   | 1-4  |[Edit][X] │  │
│ └────────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

## 💡 Pro Tips

1. **Gunakan Preset Sesi** untuk input cepat
2. **Isi Catatan** untuk dokumentasi
3. **Refresh Data** sebelum edit
4. **Verifikasi di Audit Log** untuk tracking
5. **Generate Simulasi** (dry run) sebelum generate final

## 🔗 Dokumentasi Lengkap

- Detail implementasi: `INTEGRASI_CONSTRAINT_JADWAL_DOSEN.md`
- Ringkasan lengkap: `RINGKASAN_INTEGRASI_CONSTRAINT.md`
- API reference: Lihat endpoint di dokumentasi

---

**Happy Scheduling! 🎓**
