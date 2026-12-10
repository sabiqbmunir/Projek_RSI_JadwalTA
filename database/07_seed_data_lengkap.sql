/* =====================================================================
   SEED DATA LENGKAP SEMUA FITUR WEB (MAHASISWA, DOSEN, ADMIN)
   Target Database: [Penjadwalan Tugas Akhir]
   ---------------------------------------------------------------------
   Mengisi seluruh fitur pada web secara konsisten & idempoten:
     1. Mahasiswa tambahan + Topik_Skripsi (password: password123)
     2. Ruangan tambahan
     3. Pembimbing (status 'Disetujui' untuk Tabel 1 & 'Menunggu' untuk Tabel 2)
     4. Berkas_Pendaftaran_Sempro / Berkas_Pendaftaran_SidangTA + Dokumen_Pendaftaran_Sempro / Dokumen_Pendaftaran_SidangTA (Sempro, Semhas, Sidang TA, Turnitin)
     5. Rekognisi (status 'approve' dan NULL/Menunggu)
     6. Jadwal & Menguji (Sempro & Sidang TA, masing-masing 4 dosen)
     7. Jadwal_Kosong_Dosen & Jadwal_Kosong_Sesi (untuk Generate Jadwal Otomatis)
     8. Nilai, Detail_Nilai & Status_Sidang (Sempro & Sidang Akhir)
     9. Pesan dua arah (Mahasiswa <-> Dosen <-> Admin)
    10. Reschedule & Log_audit contoh
   ===================================================================== */

USE [Penjadwalan Tugas Akhir];
GO

SET NOCOUNT ON;
GO

DECLARE @pw_hash NVARCHAR(255) = N'$2a$12$iY4HPfrvp8mD02XlUtwyYes6eP.FC6eyHVSzwo2scTd0BfzJYOpnm'; -- password123

/* ==========================================================
   1. MAHASISWA TAMBAHAN + TOPIK_SKRIPSI
   ========================================================== */
IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = 'M0522014')
BEGIN
    INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
    VALUES (
        'M0522014',
        N'Alya Putri Maharani',
        N'alya@student.uns.ac.id',
        @pw_hash,
        N'S1 Informatika',
        2022,
        N'Deteksi Serangan Intrusi Jaringan Kampus Berbasis Machine Learning',
        N'Mahasiswa'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = 'L0224019')
BEGIN
    INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
    VALUES (
        'L0224019',
        N'Dimas Pratama Putra',
        N'dimas@student.uns.ac.id',
        @pw_hash,
        N'S1 Ilmu Komputer',
        2024,
        N'Evaluasi Usability Aplikasi Penjadwalan Akademik Menggunakan Metode SUS dan UEQ',
        N'Mahasiswa'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = 'M0523007')
BEGIN
    INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
    VALUES (
        'M0523007',
        N'Nadia Kusuma Dewi',
        N'nadia@student.uns.ac.id',
        @pw_hash,
        N'S1 Ilmu Komputer',
        2023,
        N'Simulasi Optimasi Penjadwalan Ruang Sidang Berbasis Constraint Satisfaction',
        N'Mahasiswa'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'M0521088')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('M0521088', N'Enterprise Architecture');
IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'L0225036')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('L0225036', N'DIKE');
IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'M0522014')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('M0522014', N'Cyber Security');
IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'L0224019')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('L0224019', N'ISHC');
IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = 'M0523007')
    INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES ('M0523007', N'CSE');

/* ==========================================================
   2. RUANGAN TAMBAHAN
   ========================================================== */
IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 1')
    INSERT INTO dbo.Ruangan (nama_ruangan, hari, jam) VALUES (N'Ruang Sidang 1', N'Senin', CAST('08:00:00' AS TIME(0)));
IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 2')
    INSERT INTO dbo.Ruangan (nama_ruangan, hari, jam) VALUES (N'Ruang Sidang 2', N'Selasa', CAST('08:00:00' AS TIME(0)));
IF NOT EXISTS (SELECT 1 FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang Informatika A')
    INSERT INTO dbo.Ruangan (nama_ruangan, hari, jam) VALUES (N'Ruang Sidang Informatika A', N'Rabu', CAST('08:00:00' AS TIME(0)));

/* ==========================================================
   3. PEMBIMBING (TABEL 1: Disetujui, TABEL 2: Menunggu)
   ========================================================== */
-- M0521088 (Rafa): 2 pembimbing Disetujui
IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0521088' AND nip = '198005152005011002')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0521088', '198005152005011002', N'Disetujui', '2026-10-01');

IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0521088' AND nip = '197501012000011001')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0521088', '197501012000011001', N'Disetujui', '2026-10-02');

-- L0225036 (Sabiq): 1 pembimbing Disetujui (sisa 1 slot agar mahasiswa tetap bisa uji Ajukan Bimbingan)
IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'L0225036' AND nip = '198005152005011002')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('L0225036', '198005152005011002', N'Disetujui', '2026-10-05');

-- M0522014 (Alya): 2 pembimbing Disetujui (siap untuk Generate Jadwal Otomatis)
IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0522014' AND nip = '197501012000011001')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0522014', '197501012000011001', N'Disetujui', '2026-10-08');

IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0522014' AND nip = '198503122010121003')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0522014', '198503122010121003', N'Disetujui', '2026-10-09');

-- L0224019 (Dimas): status Menunggu (mengisi Tabel 2 Antrean Persetujuan untuk Dr. Budi & Hendra)
IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'L0224019' AND nip = '198005152005011002')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('L0224019', '198005152005011002', N'Menunggu', '2026-11-15');

IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'L0224019' AND nip = '198807202014041004')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('L0224019', '198807202014041004', N'Menunggu', '2026-11-16');

-- M0523007 (Nadia): 1 Disetujui (Hendra) + 1 Menunggu (Bambang)
IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0523007' AND nip = '198807202014041004')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0523007', '198807202014041004', N'Disetujui', '2026-11-10');

IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = 'M0523007' AND nip = '197501012000011001')
    INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan)
    VALUES ('M0523007', '197501012000011001', N'Menunggu', '2026-11-18');

/* ==========================================================
   4. BERKAS PENDAFTARAN & DOKUMEN PENDAFTARAN (PER JENIS SIDANG)
   ========================================================== */
-- 4.1 Rafa (M0521088) - Sempro & Semhas (approve -> Berkas_Pendaftaran_Sempro)
IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'M0521088')
    INSERT INTO dbo.Berkas_Pendaftaran_Sempro (nim, [status]) VALUES ('M0521088', 'approve');

DECLARE @brk_rafa_sempro INT = (SELECT TOP 1 id_berkas FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'M0521088' ORDER BY id_berkas ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_sempro_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_sempro, N'Berkas Pendaftaran', N'Berkas_Pendaftaran_Sempro_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_sempro_M0521088.pdf', 'pdf', 801, '2026-11-05 09:15:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_sempro, N'Turnitin', N'Laporan_Turnitin_Sempro_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_M0521088.pdf', 'pdf', 811, '2026-11-05 09:17:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_semhas_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_sempro, N'Berkas Pendaftaran (Semhas)', N'Berkas_Pendaftaran_Semhas_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_semhas_M0521088.pdf', 'pdf', 809, '2026-11-22 10:10:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_semhas_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_sempro, N'Turnitin (Semhas)', N'Laporan_Turnitin_Semhas_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_semhas_M0521088.pdf', 'pdf', 819, '2026-11-22 10:12:00', N'approve');

-- 4.2 Rafa (M0521088) - Sidang TA (approve -> Berkas_Pendaftaran_SidangTA)
IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_SidangTA WHERE nim = 'M0521088')
    INSERT INTO dbo.Berkas_Pendaftaran_SidangTA (nim, [status]) VALUES ('M0521088', 'approve');

DECLARE @brk_rafa_ta INT = (SELECT TOP 1 id_berkas FROM dbo.Berkas_Pendaftaran_SidangTA WHERE nim = 'M0521088' ORDER BY id_berkas ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_SidangTA WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_sidang_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_SidangTA (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_ta, N'Berkas Pendaftaran', N'Berkas_Pendaftaran_SidangTA_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_sidang_M0521088.pdf', 'pdf', 803, '2026-11-29 13:20:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_SidangTA WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_sidang_M0521088.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_SidangTA (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_rafa_ta, N'Turnitin', N'Laporan_Turnitin_SidangTA_Rafa.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_sidang_M0521088.pdf', 'pdf', 812, '2026-11-29 13:25:00', N'approve');

-- 4.3 Sabiq (L0225036) - Sempro (approve -> Berkas_Pendaftaran_Sempro)
IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'L0225036')
    INSERT INTO dbo.Berkas_Pendaftaran_Sempro (nim, [status]) VALUES ('L0225036', 'approve');

DECLARE @brk_sabiq_sempro INT = (SELECT TOP 1 id_berkas FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'L0225036' ORDER BY id_berkas ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_sempro_L0225036.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_sabiq_sempro, N'Berkas Pendaftaran', N'Berkas_Pendaftaran_Sempro_Sabiq.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_sempro_L0225036.pdf', 'pdf', 799, '2026-11-25 11:00:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_L0225036.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_sabiq_sempro, N'Turnitin', N'Laporan_Turnitin_Sempro_Sabiq.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_L0225036.pdf', 'pdf', 809, '2026-11-25 11:05:00', N'approve');

-- 4.4 Alya (M0522014) - Sempro (approve, belum dijadwalkan -> siap Generate Jadwal Otomatis)
IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'M0522014')
    INSERT INTO dbo.Berkas_Pendaftaran_Sempro (nim, [status]) VALUES ('M0522014', 'approve');

DECLARE @brk_alya_sempro INT = (SELECT TOP 1 id_berkas FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'M0522014' ORDER BY id_berkas ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_sempro_M0522014.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_alya_sempro, N'Berkas Pendaftaran', N'Berkas_Pendaftaran_Sempro_Alya.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_sempro_M0522014.pdf', 'pdf', 797, '2026-12-01 09:00:00', N'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_M0522014.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_alya_sempro, N'Turnitin', N'Laporan_Turnitin_Sempro_Alya.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_M0522014.pdf', 'pdf', 807, '2026-12-01 09:05:00', N'approve');

-- 4.5 Dimas (L0224019) - Sempro (masih Diproses / reject agar Admin punya contoh dokumen untuk di-approve/reject)
IF NOT EXISTS (SELECT 1 FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'L0224019')
    INSERT INTO dbo.Berkas_Pendaftaran_Sempro (nim, [status]) VALUES ('L0224019', 'reject');

DECLARE @brk_dimas_sempro INT = (SELECT TOP 1 id_berkas FROM dbo.Berkas_Pendaftaran_Sempro WHERE nim = 'L0224019' ORDER BY id_berkas ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_berkas_sempro_L0224019.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_dimas_sempro, N'Berkas Pendaftaran', N'Berkas_Pendaftaran_Sempro_Dimas.pdf', N'uploads/dokumen_mahasiswa/seed_berkas_sempro_L0224019.pdf', 'pdf', 791, '2026-12-03 14:15:00', N'Diproses');

IF NOT EXISTS (SELECT 1 FROM dbo.Dokumen_Pendaftaran_Sempro WHERE lokasi_file = N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_L0224019.pdf')
    INSERT INTO dbo.Dokumen_Pendaftaran_Sempro (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES (@brk_dimas_sempro, N'Turnitin', N'Laporan_Turnitin_Sempro_Dimas.pdf', N'uploads/dokumen_mahasiswa/seed_turnitin_sempro_L0224019.pdf', 'pdf', 779, '2026-12-03 14:18:00', N'Diproses');

/* ==========================================================
   5. REKOGNISI
   ========================================================== */
IF NOT EXISTS (SELECT 1 FROM dbo.Rekognisi WHERE lokasi_file = N'uploads/dokumen_rekognisi/seed_rekognisi_prestasi_M0521088.pdf')
    INSERT INTO dbo.Rekognisi (nim, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES ('M0521088', N'Sertifikat_Prestasi_Nasional_Rafa.pdf', N'uploads/dokumen_rekognisi/seed_rekognisi_prestasi_M0521088.pdf', 'pdf', 804, '2026-11-18 10:00:00', 'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Rekognisi WHERE lokasi_file = N'uploads/dokumen_rekognisi/seed_rekognisi_publikasi_M0521088.pdf')
    INSERT INTO dbo.Rekognisi (nim, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES ('M0521088', N'LoA_Publikasi_SINTA2_Rafa.pdf', N'uploads/dokumen_rekognisi/seed_rekognisi_publikasi_M0521088.pdf', 'pdf', 797, '2026-12-02 15:30:00', NULL);

IF NOT EXISTS (SELECT 1 FROM dbo.Rekognisi WHERE lokasi_file = N'uploads/dokumen_rekognisi/seed_rekognisi_publikasi_L0225036.pdf')
    INSERT INTO dbo.Rekognisi (nim, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES ('L0225036', N'Surat_Penerimaan_Paper_Sabiq.pdf', N'uploads/dokumen_rekognisi/seed_rekognisi_publikasi_L0225036.pdf', 'pdf', 797, '2026-11-26 09:45:00', 'approve');

IF NOT EXISTS (SELECT 1 FROM dbo.Rekognisi WHERE lokasi_file = N'uploads/dokumen_rekognisi/seed_rekognisi_sertifikat_M0522014.pdf')
    INSERT INTO dbo.Rekognisi (nim, nama_file, lokasi_file, ekstensi_file, ukuran_file, tanggal_upload, [status])
    VALUES ('M0522014', N'Sertifikat_CyberSecurity_Alya.pdf', N'uploads/dokumen_rekognisi/seed_rekognisi_sertifikat_M0522014.pdf', 'pdf', 786, '2026-12-03 11:20:00', NULL);

/* ==========================================================
   6. JADWAL & MENGUJI (SEMPRO & SIDANG TA)
   ========================================================== */
DECLARE @ruang1 INT = (SELECT TOP 1 id_ruangan FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 1');
DECLARE @ruang2 INT = (SELECT TOP 1 id_ruangan FROM dbo.Ruangan WHERE nama_ruangan = N'Ruang Sidang 2');

-- 6.1 Jadwal Sempro Rafa (M0521088)
IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = 'M0521088' AND jenis_sidang = N'Sempro')
BEGIN
    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, jam_mulai, jam_selesai)
    VALUES ('M0521088', @ruang1, N'Sempro', '2026-11-20', CAST('08:00:00' AS TIME(0)), CAST('09:00:00' AS TIME(0)));
END;

DECLARE @j_rafa_sempro INT = (SELECT TOP 1 id_jadwal FROM dbo.Jadwal WHERE nim = 'M0521088' AND jenis_sidang = N'Sempro');
IF @j_rafa_sempro IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_sempro AND nip = '198005152005011002')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_sempro, '198005152005011002');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_sempro AND nip = '197501012000011001')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_sempro, '197501012000011001');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_sempro AND nip = '198503122010121003')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_sempro, '198503122010121003');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_sempro AND nip = '198807202014041004')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_sempro, '198807202014041004');
END;

-- 6.2 Jadwal Sidang TA Rafa (M0521088)
IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = 'M0521088' AND jenis_sidang = N'Sidang TA')
BEGIN
    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, jam_mulai, jam_selesai)
    VALUES ('M0521088', @ruang1, N'Sidang TA', '2026-12-08', CAST('09:00:00' AS TIME(0)), CAST('10:00:00' AS TIME(0)));
END;

DECLARE @j_rafa_ta INT = (SELECT TOP 1 id_jadwal FROM dbo.Jadwal WHERE nim = 'M0521088' AND jenis_sidang = N'Sidang TA');
IF @j_rafa_ta IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_ta AND nip = '198005152005011002')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_ta, '198005152005011002');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_ta AND nip = '197501012000011001')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_ta, '197501012000011001');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_ta AND nip = '198503122010121003')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_ta, '198503122010121003');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_rafa_ta AND nip = '198807202014041004')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_rafa_ta, '198807202014041004');
END;

-- 6.3 Jadwal Sempro Sabiq (L0225036)
IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = 'L0225036' AND jenis_sidang = N'Sempro')
BEGIN
    INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, jam_mulai, jam_selesai)
    VALUES ('L0225036', @ruang2, N'Sempro', '2026-12-09', CAST('10:00:00' AS TIME(0)), CAST('11:00:00' AS TIME(0)));
END;

DECLARE @j_sabiq_sempro INT = (SELECT TOP 1 id_jadwal FROM dbo.Jadwal WHERE nim = 'L0225036' AND jenis_sidang = N'Sempro');
IF @j_sabiq_sempro IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_sabiq_sempro AND nip = '198005152005011002')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_sabiq_sempro, '198005152005011002');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_sabiq_sempro AND nip = '197501012000011001')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_sabiq_sempro, '197501012000011001');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_sabiq_sempro AND nip = '198503122010121003')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_sabiq_sempro, '198503122010121003');
    IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @j_sabiq_sempro AND nip = '198807202014041004')
        INSERT INTO dbo.Menguji (id_jadwal, nip) VALUES (@j_sabiq_sempro, '198807202014041004');
END;

/* ==========================================================
   7. JADWAL KOSONG DOSEN & SESI (UNTUK GENERATE JADWAL OTOMATIS)
   Rentang 2026-12-10 s.d. 2026-12-11 agar cocok dengan default
   modal Generate Jadwal (2026-12-07 + 5 hari)
   ========================================================== */
DECLARE @dosen_nips TABLE (nip VARCHAR(25));
INSERT INTO @dosen_nips (nip)
VALUES ('198005152005011002'), ('197501012000011001'), ('198503122010121003'), ('198807202014041004');

DECLARE @tgl_list TABLE (tgl DATE);
INSERT INTO @tgl_list (tgl) VALUES ('2026-12-10'), ('2026-12-11');

INSERT INTO dbo.Jadwal_Kosong_Dosen (nip, hari_tanggal, id_jadwal)
SELECT d.nip, t.tgl, NULL
FROM @dosen_nips d
CROSS JOIN @tgl_list t
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Jadwal_Kosong_Dosen jkd
    WHERE jkd.nip = d.nip AND jkd.hari_tanggal = t.tgl
);

INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, sesi_jam)
SELECT jkd.id_jadwal_kosong, s.sesi_jam
FROM dbo.Jadwal_Kosong_Dosen jkd
CROSS JOIN (
    VALUES
        (N'Sesi 1 (08:00-09:00)'),
        (N'Sesi 2 (09:00-10:00)'),
        (N'Sesi 3 (10:00-11:00)'),
        (N'Sesi 4 (11:00-12:00)')
) AS s(sesi_jam)
WHERE jkd.hari_tanggal IN ('2026-12-10', '2026-12-11')
  AND NOT EXISTS (
      SELECT 1 FROM dbo.Jadwal_Kosong_Sesi jks
      WHERE jks.id_jadwal_kosong = jkd.id_jadwal_kosong AND jks.sesi_jam = s.sesi_jam
  );

/* ==========================================================
   8. NILAI, DETAIL_NILAI, DAN STATUS_SIDANG
   ========================================================== */
DECLARE @adm_id INT = (SELECT TOP 1 id_admin FROM dbo.Admin_Dosen_TA ORDER BY id_admin ASC);

IF NOT EXISTS (SELECT 1 FROM dbo.Nilai WHERE nim = 'M0521088')
    INSERT INTO dbo.Nilai (nim, id_admin) VALUES ('M0521088', @adm_id);

IF NOT EXISTS (SELECT 1 FROM dbo.Nilai WHERE nim = 'L0225036')
    INSERT INTO dbo.Nilai (nim, id_admin) VALUES ('L0225036', @adm_id);

DECLARE @nilai_rafa INT = (SELECT TOP 1 id_nilai FROM dbo.Nilai WHERE nim = 'M0521088');
DECLARE @nilai_sabiq INT = (SELECT TOP 1 id_nilai FROM dbo.Nilai WHERE nim = 'L0225036');

-- Nilai Sempro & Sidang Akhir Rafa
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '198005152005011002' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '198005152005011002', 86.50, N'Sempro');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '197501012000011001' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '197501012000011001', 88.00, N'Sempro');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '198503122010121003' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '198503122010121003', 85.00, N'Sempro');

IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '198005152005011002' AND jenis_nilai = N'Sidang Akhir')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '198005152005011002', 89.00, N'Sidang Akhir');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '197501012000011001' AND jenis_nilai = N'Sidang Akhir')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '197501012000011001', 90.50, N'Sidang Akhir');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '198503122010121003' AND jenis_nilai = N'Sidang Akhir')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '198503122010121003', 88.00, N'Sidang Akhir');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_rafa AND nip = '198807202014041004' AND jenis_nilai = N'Sidang Akhir')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_rafa, '198807202014041004', 91.00, N'Sidang Akhir');

-- Nilai Sempro Sabiq
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_sabiq AND nip = '198005152005011002' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_sabiq, '198005152005011002', 87.00, N'Sempro');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_sabiq AND nip = '197501012000011001' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_sabiq, '197501012000011001', 85.50, N'Sempro');
IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @nilai_sabiq AND nip = '198503122010121003' AND jenis_nilai = N'Sempro')
    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@nilai_sabiq, '198503122010121003', 86.00, N'Sempro');

-- Pastikan seluruh mahasiswa memiliki baris Status_Sidang
INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
SELECT m.nim, js.jenis_sidang, N'Belum Mengikuti Sidang'
FROM dbo.Mahasiswa m
CROSS JOIN (VALUES (N'Sempro'), (N'Sidang TA')) AS js(jenis_sidang)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Status_Sidang ss
    WHERE ss.nim = m.nim AND ss.jenis_sidang = js.jenis_sidang
);

UPDATE dbo.Status_Sidang
SET [status] = N'Lulus Sidang Sempro', tanggal_diperbarui = SYSDATETIME()
WHERE nim = 'M0521088' AND jenis_sidang = N'Sempro';

UPDATE dbo.Status_Sidang
SET [status] = N'Sedang Mengikuti Sidang Akhir', tanggal_diperbarui = SYSDATETIME()
WHERE nim = 'M0521088' AND jenis_sidang = N'Sidang TA';

UPDATE dbo.Status_Sidang
SET [status] = N'Sedang Mengikuti Sempro', tanggal_diperbarui = SYSDATETIME()
WHERE nim IN ('L0225036', 'M0522014') AND jenis_sidang = N'Sempro';

/* ==========================================================
   9. PESAN DUA ARAH (MAHASISWA <-> DOSEN <-> ADMIN)
   ========================================================== */
IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Jadwal Sidang Tugas Akhir Telah Terbit')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (@adm_id, 'M0521088', NULL, N'Jadwal Sidang Tugas Akhir Telah Terbit', N'Halo Rafa, jadwal Sidang TA Anda telah ditetapkan pada 8 Desember 2026 pukul 09:00 WIB di Ruang Sidang 1. Harap hadir 15 menit sebelum sidang dimulai.', '2026-12-01 09:00:00', 'admin', CAST(@adm_id AS VARCHAR(30)), 'mahasiswa', 'M0521088', 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Revisi Bab 3 Metodologi Penelitian')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (NULL, 'M0521088', '198005152005011002', N'Revisi Bab 3 Metodologi Penelitian', N'Rafa, bagian diagram arsitektur pada Bab 3 sudah bagus. Silakan lengkapi tabel pengujian sebelum sidang akhir ya.', '2026-12-02 10:15:00', 'dosen', '198005152005011002', 'mahasiswa', 'M0521088', 1);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Konfirmasi Revisi Proposal Sempro')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (NULL, 'M0521088', '198005152005011002', N'Konfirmasi Revisi Proposal Sempro', N'Selamat pagi Pak Budi, berkas revisi dan laporan Turnitin sudah saya unggah melalui sistem. Mohon arahannya, terima kasih.', '2026-12-02 14:20:00', 'mahasiswa', 'M0521088', 'dosen', '198005152005011002', 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Permohonan Verifikasi Berkas Sempro')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (@adm_id, 'M0521088', NULL, N'Permohonan Verifikasi Berkas Sempro', N'Selamat siang Admin TA, saya sudah mengunggah dokumen LoA publikasi untuk rekognisi. Mohon bantuannya untuk verifikasi.', '2026-12-03 08:40:00', 'mahasiswa', 'M0521088', 'admin', CAST(@adm_id AS VARCHAR(30)), 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Undangan Menguji Sidang TA Desember 2026')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (@adm_id, NULL, '198005152005011002', N'Undangan Menguji Sidang TA Desember 2026', N'Yth. Dr. Budi Santoso, M.Kom., Anda terjadwal sebagai pembimbing sekaligus penguji pada tanggal 8 dan 9 Desember 2026. Detail dapat dilihat di menu Jadwal TA.', '2026-12-03 10:00:00', 'admin', CAST(@adm_id AS VARCHAR(30)), 'dosen', '198005152005011002', 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Konfirmasi Ketersediaan Jadwal Menguji')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (@adm_id, NULL, '198005152005011002', N'Konfirmasi Ketersediaan Jadwal Menguji', N'Baik Admin, jadwal menguji tanggal 8 dan 9 Desember 2026 sudah saya catat. Untuk tanggal 10-11 Desember saya juga tersedia.', '2026-12-03 11:30:00', 'dosen', '198005152005011002', 'admin', CAST(@adm_id AS VARCHAR(30)), 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Persetujuan Judul & Topik Sempro')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (NULL, 'L0225036', '198005152005011002', N'Persetujuan Judul & Topik Sempro', N'Sabiq, pengajuan bimbingan sudah saya setujui. Persiapkan slide presentasi untuk Sempro tanggal 9 Desember 2026.', '2026-12-03 16:00:00', 'dosen', '198005152005011002', 'mahasiswa', 'L0225036', 0);

IF NOT EXISTS (SELECT 1 FROM dbo.Pesan WHERE header = N'Penjadwalan Sempro Selesai Diverifikasi')
    INSERT INTO dbo.Pesan (id_admin, nim, nip, header, isi_pesan, tanggal_kirim, pengirim_role, pengirim_id, penerima_role, penerima_id, status_dibaca)
    VALUES (@adm_id, 'M0522014', NULL, N'Penjadwalan Sempro Selesai Diverifikasi', N'Halo Alya, berkas pendaftaran Sempro Anda sudah berstatus Approve dan siap dijadwalkan oleh sistem.', '2026-12-03 16:45:00', 'admin', CAST(@adm_id AS VARCHAR(30)), 'mahasiswa', 'M0522014', 0);

/* ==========================================================
   10. RESCHEDULE CONTOH & AUDIT LOG CONTOH
   ========================================================== */
IF @j_sabiq_sempro IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.Reschedule WHERE id_jadwal = @j_sabiq_sempro AND nip = '197501012000011001')
BEGIN
    INSERT INTO dbo.Reschedule (nip, id_jadwal, alasan, tanggal, jam)
    VALUES ('197501012000011001', @j_sabiq_sempro, N'Bentrok dengan rapat akreditasi fakultas, mohon penyesuaian ke sesi siang.', '2026-12-09', CAST('13:00:00' AS TIME(0)));
END;

IF NOT EXISTS (SELECT 1 FROM dbo.Log_audit WHERE jenis_aksi = 'DOKUMEN_PENDAFTARAN_APPROVED' AND id_target = 'M0521088')
BEGIN
    INSERT INTO dbo.Log_audit (user_email, jenis_aksi, tabel_target, id_target, old_values, new_values, alamat_ip)
    VALUES
        (N'rafa@student.uns.ac.id', 'LOGIN_SUCCESS', 'Pengguna', N'rafa@student.uns.ac.id', NULL, N'{"role":"User"}', '127.0.0.1'),
        (N'budi.santoso@staff.uns.ac.id', 'LOGIN_SUCCESS', 'Pengguna', N'budi.santoso@staff.uns.ac.id', NULL, N'{"role":"Admin"}', '127.0.0.1'),
        (N'admin.ta@uns.ac.id', 'DOKUMEN_PENDAFTARAN_APPROVED', 'Dokumen_Pendaftaran', N'M0521088', NULL, N'{"status":"approve","jenis_sidang":"Sempro"}', '127.0.0.1'),
        (N'admin.ta@uns.ac.id', 'JADWAL_GENERATED', 'Jadwal', N'M0521088', NULL, N'{"jenis_sidang":"Sidang TA","tanggal":"2026-12-08"}', '127.0.0.1');
END;
GO
