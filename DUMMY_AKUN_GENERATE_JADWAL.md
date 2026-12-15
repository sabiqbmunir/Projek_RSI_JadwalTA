# Akun Dummy Uji Generate Jadwal

Dibuat oleh `backend/scripts/dummy-generate-jadwal.js`. **Kata sandi semua akun: `Dummy@2026`**

Gunakan rentang tanggal **4 - 15 Januari 2027** saat Generate Jadwal (jadwal kosong dosen dummy hanya tersedia di tanggal tersebut, hari kerja). Sesi 1-9 dimulai 08:00, durasi 60 menit.

Hapus seluruh data dummy: `node scripts/dummy-generate-jadwal.js --cleanup` (dari folder backend).

## Admin Divisi TA (1)

| Email | Password | Keterangan |
|---|---|---|
| admin.uji@dummy-ta.test | Dummy@2026 | Admin Uji TA (Dummy), menjabat sebagai dosen10; untuk menu khusus Admin (Generate Jadwal, Constraint, Berkas, Nilai) |

## Dosen (10)

| No | Email | Password | NIP | Nama | Kepakaran | Sesi kosong |
|---|---|---|---|---|---|---|
| 1 | dosen01@dummy-ta.test | Dummy@2026 | 199901012026011001 | Dr. Andi Prasetyo, M.Kom. (Dummy) | ISHC | 1,2,3,4,5,6,7,8,9 |
| 2 | dosen02@dummy-ta.test | Dummy@2026 | 199901012026011002 | Dr. Bunga Lestari, M.T. (Dummy) | CSE, ISHC | 1,2,3,4,5,6,7,8,9 |
| 3 | dosen03@dummy-ta.test | Dummy@2026 | 199901012026011003 | Cahyo Nugroho, S.Kom., M.Cs. (Dummy) | CSE | 1,2,3,4,5,6,7,8,9 |
| 4 | dosen04@dummy-ta.test | Dummy@2026 | 199901012026011004 | Dewi Anggraini, M.Kom. (Dummy) | CSE, DIKE | 1,2,3,4,5,6,7,8,9 |
| 5 | dosen05@dummy-ta.test | Dummy@2026 | 199901012026011005 | Dr. Eko Saputra, M.Eng. (Dummy) | DIKE | 1,2,3,4,5,6,7,8,9 |
| 6 | dosen06@dummy-ta.test | Dummy@2026 | 199901012026011006 | Fitri Handayani, M.Cs. (Dummy) | Cyber Security, DIKE | 1,2,3,4,5,6,7,8,9 |
| 7 | dosen07@dummy-ta.test | Dummy@2026 | 199901012026011007 | Gilang Ramadhan, M.Kom. (Dummy) | Cyber Security | 1,2,3,4,5,6,7,8,9 |
| 8 | dosen08@dummy-ta.test | Dummy@2026 | 199901012026011008 | Dr. Hana Kusuma, M.T. (Dummy) | Cyber Security, Enterprise Architecture | 1,2,3,4,5,6,7,8,9 |
| 9 | dosen09@dummy-ta.test | Dummy@2026 | 199901012026011009 | Irfan Hakim, M.Sc. (Dummy) | Enterprise Architecture | 1,2,3,4,5 |
| 10 | dosen10@dummy-ta.test | Dummy@2026 | 199901012026011010 | Jihan Maharani, M.Kom. (Dummy) | Enterprise Architecture, ISHC | 1,2,3,4,5 |

## Mahasiswa (50)

Kelompok A (DMY26001-DMY26025) siap dijadwalkan **Sempro**. Kelompok B (DMY26026-DMY26050) sudah Lulus Sempro dan siap dijadwalkan **Sidang TA**. Kolom Pembimbing berisi 2 digit terakhir NIP dosen dummy (mis. 01 = dosen01).

| No | Email | Password | NIM | Nama | Topik | Pembimbing | Status Sempro | Status Sidang TA |
|---|---|---|---|---|---|---|---|---|
| 1 | mhs01@dummy-ta.test | Dummy@2026 | DMY26001 | Adit Pratama (Dummy) | ISHC | 01 & 03 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 2 | mhs02@dummy-ta.test | Dummy@2026 | DMY26002 | Bella Pratama (Dummy) | CSE | 03 & 05 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 3 | mhs03@dummy-ta.test | Dummy@2026 | DMY26003 | Candra Pratama (Dummy) | DIKE | 05 & 07 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 4 | mhs04@dummy-ta.test | Dummy@2026 | DMY26004 | Dinda Pratama (Dummy) | Cyber Security | 07 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 5 | mhs05@dummy-ta.test | Dummy@2026 | DMY26005 | Erlangga Pratama (Dummy) | Enterprise Architecture | 01 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 6 | mhs06@dummy-ta.test | Dummy@2026 | DMY26006 | Farah Pratama (Dummy) | ISHC | 02 & 04 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 7 | mhs07@dummy-ta.test | Dummy@2026 | DMY26007 | Galang Pratama (Dummy) | CSE | 04 & 06 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 8 | mhs08@dummy-ta.test | Dummy@2026 | DMY26008 | Hesti Pratama (Dummy) | DIKE | 06 & 08 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 9 | mhs09@dummy-ta.test | Dummy@2026 | DMY26009 | Ilham Pratama (Dummy) | Cyber Security | 08 & 10 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 10 | mhs10@dummy-ta.test | Dummy@2026 | DMY26010 | Jasmine Pratama (Dummy) | Enterprise Architecture | 02 & 10 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 11 | mhs11@dummy-ta.test | Dummy@2026 | DMY26011 | Adit Wulandari (Dummy) | ISHC | 01 & 03 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 12 | mhs12@dummy-ta.test | Dummy@2026 | DMY26012 | Bella Wulandari (Dummy) | CSE | 03 & 05 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 13 | mhs13@dummy-ta.test | Dummy@2026 | DMY26013 | Candra Wulandari (Dummy) | DIKE | 05 & 07 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 14 | mhs14@dummy-ta.test | Dummy@2026 | DMY26014 | Dinda Wulandari (Dummy) | Cyber Security | 07 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 15 | mhs15@dummy-ta.test | Dummy@2026 | DMY26015 | Erlangga Wulandari (Dummy) | Enterprise Architecture | 01 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 16 | mhs16@dummy-ta.test | Dummy@2026 | DMY26016 | Farah Wulandari (Dummy) | ISHC | 02 & 04 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 17 | mhs17@dummy-ta.test | Dummy@2026 | DMY26017 | Galang Wulandari (Dummy) | CSE | 04 & 06 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 18 | mhs18@dummy-ta.test | Dummy@2026 | DMY26018 | Hesti Wulandari (Dummy) | DIKE | 06 & 08 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 19 | mhs19@dummy-ta.test | Dummy@2026 | DMY26019 | Ilham Wulandari (Dummy) | Cyber Security | 08 & 10 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 20 | mhs20@dummy-ta.test | Dummy@2026 | DMY26020 | Jasmine Wulandari (Dummy) | Enterprise Architecture | 02 & 10 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 21 | mhs21@dummy-ta.test | Dummy@2026 | DMY26021 | Adit Saputra (Dummy) | ISHC | 01 & 03 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 22 | mhs22@dummy-ta.test | Dummy@2026 | DMY26022 | Bella Saputra (Dummy) | CSE | 03 & 05 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 23 | mhs23@dummy-ta.test | Dummy@2026 | DMY26023 | Candra Saputra (Dummy) | DIKE | 05 & 07 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 24 | mhs24@dummy-ta.test | Dummy@2026 | DMY26024 | Dinda Saputra (Dummy) | Cyber Security | 07 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 25 | mhs25@dummy-ta.test | Dummy@2026 | DMY26025 | Erlangga Saputra (Dummy) | Enterprise Architecture | 01 & 09 | Sedang Mengikuti Sempro | Belum Mengikuti Sidang |
| 26 | mhs26@dummy-ta.test | Dummy@2026 | DMY26026 | Farah Saputra (Dummy) | ISHC | 02 & 04 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 27 | mhs27@dummy-ta.test | Dummy@2026 | DMY26027 | Galang Saputra (Dummy) | CSE | 04 & 06 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 28 | mhs28@dummy-ta.test | Dummy@2026 | DMY26028 | Hesti Saputra (Dummy) | DIKE | 06 & 08 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 29 | mhs29@dummy-ta.test | Dummy@2026 | DMY26029 | Ilham Saputra (Dummy) | Cyber Security | 08 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 30 | mhs30@dummy-ta.test | Dummy@2026 | DMY26030 | Jasmine Saputra (Dummy) | Enterprise Architecture | 02 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 31 | mhs31@dummy-ta.test | Dummy@2026 | DMY26031 | Adit Permata (Dummy) | ISHC | 01 & 03 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 32 | mhs32@dummy-ta.test | Dummy@2026 | DMY26032 | Bella Permata (Dummy) | CSE | 03 & 05 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 33 | mhs33@dummy-ta.test | Dummy@2026 | DMY26033 | Candra Permata (Dummy) | DIKE | 05 & 07 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 34 | mhs34@dummy-ta.test | Dummy@2026 | DMY26034 | Dinda Permata (Dummy) | Cyber Security | 07 & 09 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 35 | mhs35@dummy-ta.test | Dummy@2026 | DMY26035 | Erlangga Permata (Dummy) | Enterprise Architecture | 01 & 09 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 36 | mhs36@dummy-ta.test | Dummy@2026 | DMY26036 | Farah Permata (Dummy) | ISHC | 02 & 04 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 37 | mhs37@dummy-ta.test | Dummy@2026 | DMY26037 | Galang Permata (Dummy) | CSE | 04 & 06 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 38 | mhs38@dummy-ta.test | Dummy@2026 | DMY26038 | Hesti Permata (Dummy) | DIKE | 06 & 08 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 39 | mhs39@dummy-ta.test | Dummy@2026 | DMY26039 | Ilham Permata (Dummy) | Cyber Security | 08 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 40 | mhs40@dummy-ta.test | Dummy@2026 | DMY26040 | Jasmine Permata (Dummy) | Enterprise Architecture | 02 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 41 | mhs41@dummy-ta.test | Dummy@2026 | DMY26041 | Adit Hidayat (Dummy) | ISHC | 01 & 03 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 42 | mhs42@dummy-ta.test | Dummy@2026 | DMY26042 | Bella Hidayat (Dummy) | CSE | 03 & 05 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 43 | mhs43@dummy-ta.test | Dummy@2026 | DMY26043 | Candra Hidayat (Dummy) | DIKE | 05 & 07 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 44 | mhs44@dummy-ta.test | Dummy@2026 | DMY26044 | Dinda Hidayat (Dummy) | Cyber Security | 07 & 09 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 45 | mhs45@dummy-ta.test | Dummy@2026 | DMY26045 | Erlangga Hidayat (Dummy) | Enterprise Architecture | 01 & 09 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 46 | mhs46@dummy-ta.test | Dummy@2026 | DMY26046 | Farah Hidayat (Dummy) | ISHC | 02 & 04 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 47 | mhs47@dummy-ta.test | Dummy@2026 | DMY26047 | Galang Hidayat (Dummy) | CSE | 04 & 06 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 48 | mhs48@dummy-ta.test | Dummy@2026 | DMY26048 | Hesti Hidayat (Dummy) | DIKE | 06 & 08 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 49 | mhs49@dummy-ta.test | Dummy@2026 | DMY26049 | Ilham Hidayat (Dummy) | Cyber Security | 08 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
| 50 | mhs50@dummy-ta.test | Dummy@2026 | DMY26050 | Jasmine Hidayat (Dummy) | Enterprise Architecture | 02 & 10 | Lulus Sidang Sempro | Sedang Mengikuti Sidang Akhir |
