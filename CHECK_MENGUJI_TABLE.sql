-- Query untuk mengecek apakah NIP Anda ada di tabel Menguji
SELECT 
    mg.nip,
    d.nama AS nama_dosen,
    j.nim,
    m.nama AS nama_mahasiswa,
    j.jenis_sidang,
    j.tanggal
FROM Menguji mg
JOIN Jadwal j ON j.id_jadwal = mg.id_jadwal
JOIN Dosen d ON d.nip = mg.nip
JOIN Mahasiswa m ON m.nim = j.nim
WHERE mg.nip = '0909098088766'
ORDER BY j.tanggal DESC;

-- Jika query di atas mengembalikan 0 rows, berarti NIP Anda TIDAK ADA di Menguji
-- Artinya halaman 'Input Nilai' HARUS KOSONG setelah fix
