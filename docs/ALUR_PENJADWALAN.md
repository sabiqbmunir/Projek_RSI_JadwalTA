# Alur & Relasi Tabel Penjadwalan Sidang TA

Dokumen ini menjelaskan alur penjadwalan dan relasi tabel setelah migrasi
`database/12_rapikan_penjadwalan.sql` hingga `database/23_sidang_ta_rekognisi.sql`.

## 1. Apa yang diperbaiki

| No | Masalah sebelumnya | Perbaikan |
|----|--------------------|-----------|
| 1 | Jam "sesi" tidak punya sumber tunggal. Dosen memilih teks `Sesi 3` (08:00 + 60 menit di frontend), admin mengetik jam mulai & durasi sendiri saat generate, ruangan memakai jam kuliah dari Google Sheets. Sesi 3 milik dosen bisa berbeda jam dengan Sesi 3 saat generate. | Tabel master **`Sesi`** (id, nama, jam mulai, jam selesai). Constraint dosen, jadwal, dan reschedule menyimpan `id_sesi` (FK). Form generate tidak lagi meminta jam/durasi/jumlah sesi. |
| 2 | `Jadwal` menyimpan `jam_mulai`/`jam_selesai` bebas. Bentrok ruangan hanya dicegah oleh aplikasi. | `Jadwal.id_sesi` → `Sesi`, kunci unik **`UQ_Jadwal_ruangan_slot (id_ruangan, tanggal, id_sesi)`**: database menolak dua sidang di ruangan & sesi yang sama. |
| 3 | `Jadwal` tidak terhubung ke tahap sidang mahasiswa. | FK **`(nim, jenis_sidang)` → `Status_Sidang`**. Jadwal pasti milik tahap (Sempro/Semhas/Sidang TA) yang ada untuk mahasiswa itu. |
| 4 | `Menguji` tidak mencatat peran dosen. Peran ditebak dengan JOIN ke `Pembimbing`. | Kolom **`peran`** (Pembimbing/Penguji) dan **`urutan`** (1–4), unik per jadwal. |
| 5 | Kolom & tabel sisa yang tidak pernah dipakai: `Jadwal_Kosong_Dosen.id_jadwal`, `Jadwal_Kosong_Ruangan.id_jadwal`, `Ruangan.hari`, `Ruangan.jam`, `Berkas_Pendaftaran_old`, `Dokumen_Pendaftaran_old`, view & prosedur lama dari skrip 09. | Dihapus. |
| 6 | Ketersediaan ruangan dari Sheets berupa pola **mingguan**, tetapi disimpan sebagai "tanggal minggu depan" + label teks `Sesi n (hh:mm-hh:mm)` di tabel terpisah. | `Jadwal_Kosong_Ruangan (id_ruangan, hari, jam_mulai, jam_selesai)`, unik per ruangan + hari + jam mulai. Tabel `Jadwal_Kosong_Ruangan_Sesi` dihapus. |
| 7 | Satu dosen bisa punya beberapa baris jadwal kosong di tanggal yang sama. | Kunci unik **`UQ_JKD_nip_tanggal`**. Menyimpan sesi baru di tanggal yang sama menggabungkannya ke baris yang ada. |
| 8 | File SQL tidak sinkron. `Database_Penjadwalan_TA.sql`, `01`, dan `03` memakai database lain (`PenjadwalanTA`) dan tabel lama (`Jadwal_Penguji`, `Berkas_pendaftaran`). Skrip 07 bergantung pada tabel yang baru dibuat di 08. | Skrip lama dipindah ke `database/arsip/`. Urutan eksekusi didokumentasikan di `database/README.md`. Skema lengkap diekspor langsung dari database bersama ke `database/00_skema_lengkap.sql` dengan `database/ekspor-skema.ps1`, sehingga objek yang selama ini hanya ada di DB (mis. `trg_Detail_Nilai_ValidasiDosen`, `vw_Rekap_Nilai`) ikut tercatat. |

## 2. Alur penjadwalan

```
 Mahasiswa                  Admin Divisi TA                 Dosen
 ─────────                  ───────────────                 ─────
 1. Ajukan topik & 2 pembimbing ──► Pembimbing (status Disetujui)
 2. Upload berkas pendaftaran + Turnitin (Sempro / Semhas / Sidang TA reguler),
    ATAU upload bukti rekognisi tanpa Turnitin (SidangTA_Rekognisi) — mahasiswa hanya boleh memilih 1 jalur sidang akhir.
                        3. Approve berkas (Semhas tidak dijadwalkan, tetap butuh approve & Lulus Semhas)
                           └─► Status_Sidang = "Sedang Mengikuti <tahap>"
                                                            4. Isi halangan dosen (Halangan_Dosen)
                                                               bila berhalangan pada tanggal/sesi tertentu
                        5. Sync / input pemakaian ruangan
                           └─► Pemakaian_Ruangan (hari / rentang tanggal + jam)
                        6. Generate jadwal (Sempro, Sidang TA, SidangTA_Rekognisi bersamaan)
                           untuk tiap hari kerja → tiap ruangan → tiap Sesi:
                             - Sempro: 1 sesi (1 jam), 1 pembimbing + 2 penguji = 3 dosen
                             - Sidang TA & SidangTA_Rekognisi: 2 sesi berurutan (2 jam), 2 pembimbing + 2 penguji = 4 dosen
                             - ruangan kosong pada jam sesi & belum terpakai (id_sesi..id_sesi_selesai)
                           └─► Jadwal (id_sesi, id_sesi_selesai) + Menguji (peran, urutan)
 7. Lihat jadwal (Sempro, Sidang TA, SidangTA_Rekognisi)   7. Lihat jadwal, reschedule & input nilai
                        8. Tetapkan Lulus / Tidak Lulus
                           └─► Status_Sidang = "Lulus <tahap>" → tahap berikutnya terbuka
```

Syarat tahap: Semhas dan Sidang TA (Reguler / Rekognisi) hanya bisa dijadwalkan / dilalui setelah
`Status_Sidang` Sempro = `Lulus Sidang Sempro`, serta untuk Sidang TA / `SidangTA_Rekognisi` harus sudah berstatus `Lulus Semhas` dan berkas `Semhas` berstatus `approve`.

## 3. ERD tabel penjadwalan

```mermaid
erDiagram
    Mahasiswa ||--o{ Status_Sidang : "punya tahap"
    Mahasiswa ||--o{ Pembimbing : "dibimbing"
    Mahasiswa ||--o| Topik_Skripsi : "topik"
    Dosen ||--o{ Pembimbing : "membimbing"
    Dosen ||--o{ Dosen_Kepakaran : "kepakaran"
    Dosen ||--o{ Jadwal_Kosong_Dosen : "jadwal kosong"
    Jadwal_Kosong_Dosen ||--o{ Jadwal_Kosong_Sesi : "sesi"
    Sesi ||--o{ Jadwal_Kosong_Sesi : ""
    Ruangan ||--o{ Jadwal_Kosong_Ruangan : "pola kosong mingguan"
    Status_Sidang ||--o| Jadwal : "dijadwalkan"
    Ruangan ||--o{ Jadwal : "tempat"
    Sesi ||--o{ Jadwal : "waktu"
    Jadwal ||--|{ Menguji : "4 dosen"
    Dosen ||--o{ Menguji : "menguji"
    Jadwal ||--o{ Reschedule : "diajukan ulang"
    Sesi ||--o{ Reschedule : ""

    Sesi {
        tinyint id_sesi PK
        nvarchar nama_sesi UK
        time jam_mulai UK
        time jam_selesai
    }
    Status_Sidang {
        varchar nim PK, FK
        nvarchar jenis_sidang PK "Sempro | Semhas | Sidang TA | SidangTA_Rekognisi"
        nvarchar status
        datetime2 tanggal_diperbarui
    }
    Jadwal {
        int id_jadwal PK
        varchar nim FK "UK(nim, jenis_sidang)"
        nvarchar jenis_sidang FK
        int id_ruangan FK
        date tanggal
        tinyint id_sesi FK
        tinyint id_sesi_selesai FK
    }
    Menguji {
        int id_jadwal PK, FK
        varchar nip PK, FK
        nvarchar peran "Pembimbing | Penguji"
        tinyint urutan "1-4, UK(id_jadwal, urutan)"
    }
    Jadwal_Kosong_Dosen {
        int id_jadwal_kosong PK
        varchar nip FK "UK(nip, hari_tanggal)"
        date hari_tanggal
    }
    Jadwal_Kosong_Sesi {
        int id_jadwal_kosong PK, FK
        tinyint id_sesi PK, FK
    }
    Jadwal_Kosong_Ruangan {
        int id_jadwal_kosong_ruangan PK
        int id_ruangan FK "UK(id_ruangan, hari, jam_mulai)"
        nvarchar hari "Senin..Minggu"
        time jam_mulai
        time jam_selesai
    }
    Ruangan {
        int id_ruangan PK
        nvarchar nama_ruangan UK
    }
    Reschedule {
        int id_reschedule PK
        int id_jadwal FK
        varchar nip FK
        date tanggal
        tinyint id_sesi FK
        int id_ruangan FK
        nvarchar alasan
    }
```

Rantai hapus (ON DELETE CASCADE): `Mahasiswa → Status_Sidang → Jadwal → Menguji / Reschedule`,
`Dosen → Jadwal_Kosong_Dosen → Jadwal_Kosong_Sesi`, `Ruangan → Jadwal_Kosong_Ruangan`.

View bantu: **`vw_Jadwal_Sidang`** (jadwal + nama mahasiswa + status tahap + jam sesi + ruangan).

## 4. Sidang TA Rekognisi (Migrasi 23)

Tabel `Rekognisi` dan `Jadwal_Rekognisi` telah dihapus dan digantikan oleh `Berkas_Pendaftaran_SidangTA_Rekognisi` serta `Dokumen_Pendaftaran_SidangTA_Rekognisi` (berstruktur sama dengan `Berkas_Pendaftaran_Sempro` dan `Dokumen_Pendaftaran_Sempro`).

1. Mahasiswa memilih **hanya satu jalur sidang akhir**: `Sidang TA` reguler (mengunggah berkas pendaftaran + Turnitin) **atau** `SidangTA_Rekognisi` (mengunggah bukti rekognisi tanpa Turnitin).
2. Di dashboard Admin TA -> **Berkas Mahasiswa**, berkas `SidangTA_Rekognisi` tampil pada tabel **File Berkas Pendaftaran** dengan kategori `SidangTA_Rekognisi` (tidak masuk ke **File Berkas Turnitin**).
3. Ketika Admin TA menekan **Approve**, status berkas `SidangTA_Rekognisi` menjadi `'approve'` dan `Status_Sidang` tahap `SidangTA_Rekognisi` menjadi `'Sedang Mengikuti Sidang Akhir Rekognisi'`.
4. **Generate Jadwal** menyusun `Sempro` (1 jam, 3 dosen), `Sidang TA` (2 jam, 4 dosen), dan `SidangTA_Rekognisi` (2 jam, 4 dosen) secara bersamaan menggunakan constraint yang sama (`Pembimbing`, `Dosen_Kepakaran`, `Halangan_Dosen`, `Pemakaian_Ruangan`, dan bebas bentrok). `Semhas` tidak dijadwalkan, tetapi berkas dan kelulusan `Semhas` tetap menjadi prasyarat kedua jalur sidang akhir.

## 5. Catatan Implementasi

- Pengajuan `Reschedule` sudah mendukung perpindahan slot (1 sesi untuk `Sempro`, 2 sesi berurutan untuk `Sidang TA` & `SidangTA_Rekognisi`) serta penggantian dosen penguji.
- Trigger `trg_Detail_Nilai_ValidasiDosen` memvalidasi penguji berdasarkan `Menguji` untuk `Sempro`/`Sidang TA`/`SidangTA_Rekognisi`, dan pembimbing untuk `Semhas`.
