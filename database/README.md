# Skrip Database — Penjadwalan Tugas Akhir

Database: **`[Penjadwalan Tugas Akhir]`** (SQL Server).

## File

| File | Isi |
|------|-----|
| `00_skema_lengkap.sql` | Skema lengkap database terkini (tabel, kunci, index, trigger, view; tanpa data). Dihasilkan otomatis oleh `ekspor-skema.ps1` **dari database bersama**, karena di sana ada objek yang tidak tercatat di skrip mana pun (mis. trigger `trg_Detail_Nilai_ValidasiDosen`, view `vw_Rekap_Nilai`). Pakai ini untuk membuat database baru dari nol. *(Belum ada: dibuat setelah migrasi 12 dijalankan di DB bersama, lihat bawah.)* |
| `04_` – `14_*.sql` | Riwayat migrasi bernomor. Jalankan berurutan pada database yang sudah ada. |
| `ekspor-skema.ps1` | Mengekspor ulang `00_skema_lengkap.sql` dari database. |
| `arsip/` | Skrip lama untuk database `PenjadwalanTA` (skema awal). **Tidak dipakai lagi.** |

## Membuat database baru

1. Jalankan `00_skema_lengkap.sql` (SSMS, atau `sqlcmd -S <server> -E -I -i 00_skema_lengkap.sql`).
2. Isi data contoh (opsional): `07_seed_data_lengkap.sql`.

Bila membangun ulang dari riwayat migrasi, urutannya **06 → 08 → 09 → 10 → 11 → 12 → 13 → 14**, lalu seed **07**
(06–12 + 07 sudah diuji dari database kosong, 13 dan 14 diuji pada DB bersama dengan rollback, 14 sudah dipasang di sana; seed aman dijalankan ulang). Skrip 07 memakai skema terbaru
(tabel `Sesi`, `Menguji.peran`, dll.), jadi dijalankan paling akhir. 09 perlu
`QUOTED_IDENTIFIER ON` (`sqlcmd -I`).

## Menjalankan migrasi pada database yang sudah ada

```powershell
node backend/scripts/run-sql-file.js database/12_rapikan_penjadwalan.sql
```

- Memakai koneksi dari `backend/.env`.
- Seluruh isi file berjalan dalam **satu transaksi**. Bila ada yang gagal, tidak ada perubahan yang disimpan.
- Skrip aman dijalankan ulang.

Setelah migrasi, ekspor ulang skema agar file di repo sama dengan database:

```powershell
$env:DB_PASSWORD = '<password>'; powershell -ExecutionPolicy Bypass -File database/ekspor-skema.ps1 -Server <server> -User sa
```

## Aturan

- Jangan mengubah tabel langsung dari DBeaver/SSMS tanpa skrip migrasi bernomor baru.
- Setiap migrasi baru: buat `NN_nama.sql` yang idempoten, jalankan, lalu ekspor ulang `00_skema_lengkap.sql`.
- `Log_audit` dan `Password_Reset_Tokens` terhubung ke `Mahasiswa`, `Dosen`, dan `Admin_Dosen_TA` (enam relasi biner) lewat migrasi 13. Jalankan 13 lagi bila skrip 04 atau 06 dijalankan ulang, karena keduanya mengembalikan trigger append-only versi lama.
- Migrasi 12 sudah dipasang di DB bersama (16 Desember 2026). Yang perlu diketahui bila menjalankannya di database lain:
  - Jadwal yang mulai di tengah sesi (mis. 10:30) digeser ke awal sesi itu bila ruangan dan dosennya kosong; bila bentrok, migrasi berhenti.
  - Jadwal kosong dosen berlabel jam, mis. `Sesi 2 (10:00-11:30)`, dicocokkan lewat jamnya, bukan nomor sesinya.
  - `sp_TambahJadwal` dan `sp_AjukanReschedule` kini menerima `@id_sesi`, bukan jam. `sp_AmbilJadwalKosong` dihapus.
  - Backup dulu: migrasi ini menghapus kolom dan tabel lama.
- `Jadwal_Rekognisi` (migrasi 14) menyimpan dosen penilai, tanggal mulai, dan deadline rekognisi, tanpa jam dan ruangan. Migrasi ini tidak bergantung pada 12 dan 13. Sebelum dijalankan, menu Jadwal Rekognisi dan tombol Approve rekognisi menampilkan pesan bahwa migrasi 14 belum ada.
- Alur & relasi tabel penjadwalan: lihat `docs/ALUR_PENJADWALAN.md`.
