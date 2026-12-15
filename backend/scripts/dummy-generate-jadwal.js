/**
 * Data dummy untuk menguji fitur Generate Jadwal Otomatis.
 *
 * Membuat 10 dosen + 50 mahasiswa yang SELURUHNYA memenuhi constraint penjadwalan
 * (lihat src/repositories/jadwal.repository.js -> ambilData & src/utils/scheduler.js):
 *   - Topik_Skripsi berisi kepakaran yang dikenali (ISHC, CSE, DIKE, Cyber Security, Enterprise Architecture)
 *   - 2 pembimbing berstatus 'Disetujui' (kuota maksimal 10 per dosen tetap terpenuhi)
 *   - Dosen_Kepakaran untuk setiap dosen
 *   - Jadwal_Kosong_Dosen + Jadwal_Kosong_Sesi pada rentang tanggal uji
 *   - Kelompok A (DMY26001-DMY26025): calon SEMPRO
 *       Berkas_Pendaftaran_Sempro 'approve', dokumen Berkas Pendaftaran + Turnitin 'approve',
 *       Status_Sidang Sempro = 'Sedang Mengikuti Sempro'
 *   - Kelompok B (DMY26026-DMY26050): calon SIDANG TA
 *       Sempro sudah selesai (jadwal Sempro lampau + nilai + Status 'Lulus Sidang Sempro'),
 *       Berkas_Pendaftaran_SidangTA 'approve', dokumen Berkas Pendaftaran + Turnitin 'approve',
 *       Status_Sidang Sidang TA = 'Sedang Mengikuti Sidang Akhir'
 *
 * Semua akun dummy memakai domain email @dummy-ta.test dan kata sandi yang sama (lihat PASSWORD).
 *
 * Cara pakai (dari folder backend):
 *   node scripts/dummy-generate-jadwal.js                 -> buat data dummy (idempoten)
 *   node scripts/dummy-generate-jadwal.js --dry-run 2027-01-04 [jumlahHari]
 *                                                        -> simulasi generate (tanpa menyimpan)
 *   node scripts/dummy-generate-jadwal.js --cleanup       -> hapus SELURUH data dummy
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sql = require('mssql');
const { getPool } = require('../src/config/database');
const { UPLOADS_DIR } = require('../src/config/upload');

const PASSWORD = 'Dummy@2026';
const DOMAIN = 'dummy-ta.test';
const NIM_PREFIX = 'DMY26';
const NIP_PREFIX = '1999010120260110'; // + 2 digit -> 18 karakter
const TANGGAL_KOSONG = [
    '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08',
    '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15',
];
const TANGGAL_SEMPRO_LAMPAU = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'];
const KEPAKARAN = ['ISHC', 'CSE', 'DIKE', 'Cyber Security', 'Enterprise Architecture'];

const NAMA_DOSEN = [
    'Dr. Andi Prasetyo, M.Kom. (Dummy)', 'Dr. Bunga Lestari, M.T. (Dummy)',
    'Cahyo Nugroho, S.Kom., M.Cs. (Dummy)', 'Dewi Anggraini, M.Kom. (Dummy)',
    'Dr. Eko Saputra, M.Eng. (Dummy)', 'Fitri Handayani, M.Cs. (Dummy)',
    'Gilang Ramadhan, M.Kom. (Dummy)', 'Dr. Hana Kusuma, M.T. (Dummy)',
    'Irfan Hakim, M.Sc. (Dummy)', 'Jihan Maharani, M.Kom. (Dummy)',
];
const NAMA_DEPAN = ['Adit', 'Bella', 'Candra', 'Dinda', 'Erlangga', 'Farah', 'Galang', 'Hesti', 'Ilham', 'Jasmine'];
const NAMA_BELAKANG = ['Pratama', 'Wulandari', 'Saputra', 'Permata', 'Hidayat'];
const JUDUL = {
    ISHC: 'Sistem Informasi Rekam Medis Berbasis Web untuk Puskesmas',
    CSE: 'Penerapan Clean Architecture pada Aplikasi Manajemen Proyek',
    DIKE: 'Klasifikasi Sentimen Ulasan Produk Menggunakan Machine Learning',
    'Cyber Security': 'Deteksi Serangan Brute Force pada Aplikasi Web Berbasis Log',
    'Enterprise Architecture': 'Perancangan Arsitektur Enterprise Menggunakan TOGAF ADM',
};

const pad2 = (n) => String(n).padStart(2, '0');
const nipOf = (d) => `${NIP_PREFIX}${pad2(d + 1)}`;            // d = 0..9
const nimOf = (i) => `${NIM_PREFIX}${String(i + 1).padStart(3, '0')}`; // i = 0..49

function buildDosen() {
    return NAMA_DOSEN.map((nama, d) => {
        const k = Math.floor(d / 2);
        const kepakaran = [KEPAKARAN[k]];
        if (d % 2 === 1) kepakaran.push(KEPAKARAN[(k + 1) % 5]); // dosen ganjil punya 2 kepakaran
        // Dosen 9 & 10 hanya tersedia sesi pagi (1-5) untuk menguji constraint ketersediaan
        const sesi = d >= 8 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
        return { idx: d, nip: nipOf(d), nama, email: `dosen${pad2(d + 1)}@${DOMAIN}`, kepakaran, sesi };
    });
}

function buildMahasiswa() {
    const list = [];
    for (let i = 0; i < 50; i++) {
        const k = i % 5;
        const j = Math.floor(i / 5);
        const p1 = 2 * k + (j % 2);              // dosen dengan kepakaran topik
        const p2 = (2 * k + 2 + (j % 2)) % 10;   // dosen kedua (kepakaran berbeda)
        const kelompok = i < 25 ? 'A' : 'B';
        const topik = KEPAKARAN[k];
        list.push({
            idx: i,
            nim: nimOf(i),
            nama: `${NAMA_DEPAN[i % 10]} ${NAMA_BELAKANG[Math.floor(i / 10)]} (Dummy)`,
            email: `mhs${pad2(i + 1)}@${DOMAIN}`,
            topik,
            judul: `${JUDUL[topik]} (Dummy ${pad2(i + 1)})`,
            pembimbing: [p1, p2],
            kelompok,
        });
    }
    return list;
}

/** PDF 1 halaman yang valid (xref dihitung) agar preview/unduh berkas tidak error. */
function buildPdf(text) {
    const safe = text.replace(/[()\\]/g, '');
    const stream = `BT /F1 14 Tf 72 760 Td (${safe}) Tj 0 -24 Td (Dokumen dummy untuk uji Generate Jadwal) Tj ET`;
    const objs = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
        `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    let out = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((o, n) => {
        offsets.push(Buffer.byteLength(out));
        out += `${n + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = Buffer.byteLength(out);
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((o) => { out += `${String(o).padStart(10, '0')} 00000 n \n`; });
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
}

function tulisDokumen(nim, jenis, tipe) {
    const fileName = `dummy_${tipe}_${jenis}_${nim}.pdf`;
    const dir = path.join(UPLOADS_DIR, 'dokumen_mahasiswa');
    fs.mkdirSync(dir, { recursive: true });
    const buf = buildPdf(`${tipe === 'turnitin' ? 'Laporan Turnitin' : 'Berkas Pendaftaran'} ${jenis.toUpperCase()} - ${nim}`);
    fs.writeFileSync(path.join(dir, fileName), buf);
    return { nama_file: fileName, lokasi_file: `uploads/dokumen_mahasiswa/${fileName}`, ukuran: buf.length };
}

async function seed() {
    const pool = await getPool();
    const dosen = buildDosen();
    const mahasiswa = buildMahasiswa();
    const hash = await bcrypt.hash(PASSWORD, Number(process.env.BCRYPT_SALT_ROUNDS) || 12);

    // Ruangan untuk jadwal Sempro lampau kelompok B: ruangan pertama yang kosong di rentang tsb
    const rr = await pool.request().query(`
        SELECT TOP 1 r.id_ruangan, r.nama_ruangan FROM dbo.Ruangan r
        WHERE NOT EXISTS (SELECT 1 FROM dbo.Jadwal j WHERE j.id_ruangan = r.id_ruangan
                          AND j.tanggal BETWEEN '${TANGGAL_SEMPRO_LAMPAU[0]}' AND '${TANGGAL_SEMPRO_LAMPAU[4]}')
        ORDER BY r.id_ruangan`);
    if (!rr.recordset.length) throw new Error('Tidak ada ruangan kosong untuk jadwal Sempro lampau.');
    const ruangLampau = rr.recordset[0];
    const adm = await pool.request().query('SELECT TOP 1 id_admin FROM dbo.Admin_Dosen_TA ORDER BY id_admin');
    if (!adm.recordset.length) throw new Error('Tabel Admin_Dosen_TA kosong (dibutuhkan untuk Nilai).');
    const idAdmin = adm.recordset[0].id_admin;

    const tx = new sql.Transaction(pool);
    await tx.begin();
    const R = () => new sql.Request(tx);
    try {
        // ---------- Dosen ----------
        for (const d of dosen) {
            await R().input('nip', sql.VarChar(25), d.nip).input('nama', sql.NVarChar(100), d.nama)
                .input('email', sql.NVarChar(100), d.email).input('pw', sql.NVarChar(255), hash)
                .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Dosen WHERE nip = @nip)
                        INSERT INTO dbo.Dosen (nip, nama, email, [password], [role]) VALUES (@nip, @nama, @email, @pw, N'Dosen')`);
            for (const k of d.kepakaran) {
                await R().input('nip', sql.VarChar(25), d.nip).input('k', sql.NVarChar(50), k)
                    .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Dosen_Kepakaran WHERE nip = @nip AND kepakaran = @k)
                            INSERT INTO dbo.Dosen_Kepakaran (nip, kepakaran) VALUES (@nip, @k)`);
            }
            for (const tgl of TANGGAL_KOSONG) {
                const r = await R().input('nip', sql.VarChar(25), d.nip).input('tgl', sql.VarChar(10), tgl)
                    .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Dosen WHERE nip = @nip AND hari_tanggal = @tgl)
                              INSERT INTO dbo.Jadwal_Kosong_Dosen (nip, hari_tanggal) VALUES (@nip, @tgl);
                            SELECT id_jadwal_kosong FROM dbo.Jadwal_Kosong_Dosen WHERE nip = @nip AND hari_tanggal = @tgl`);
                const idK = r.recordset[0].id_jadwal_kosong;
                for (const s of d.sesi) {
                    await R().input('id', sql.Int, idK).input('s', sql.TinyInt, s)
                        .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal_Kosong_Sesi WHERE id_jadwal_kosong = @id AND id_sesi = @s)
                                INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi) VALUES (@id, @s)`);
                }
            }
        }

        // ---------- Admin Divisi TA uji (menjabat sebagai dosen10) ----------
        const a = await R().input('email', sql.NVarChar(100), `admin.uji@${DOMAIN}`).input('pw', sql.NVarChar(255), hash)
            .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Admin_Dosen_TA WHERE email = @email)
                      INSERT INTO dbo.Admin_Dosen_TA (nama, email, [password], [role]) VALUES (N'Admin Uji TA (Dummy)', @email, @pw, N'SuperAdmin');
                    SELECT id_admin FROM dbo.Admin_Dosen_TA WHERE email = @email`);
        await R().input('id', sql.Int, a.recordset[0].id_admin).input('nip', sql.VarChar(25), nipOf(9))
            .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Menjabat WHERE id_admin = @id)
                    INSERT INTO dbo.Menjabat (id_admin, nip) VALUES (@id, @nip)`);

        // ---------- Mahasiswa ----------
        let slotLampau = 0;
        for (const m of mahasiswa) {
            await R().input('nim', sql.VarChar(15), m.nim).input('nama', sql.NVarChar(100), m.nama)
                .input('email', sql.NVarChar(100), m.email).input('pw', sql.NVarChar(255), hash)
                .input('judul', sql.NVarChar(300), m.judul)
                .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Mahasiswa WHERE nim = @nim)
                        INSERT INTO dbo.Mahasiswa (nim, nama, email, [password], prodi, tahun_masuk, judul, [role])
                        VALUES (@nim, @nama, @email, @pw, N'S1 Informatika', 2022, @judul, N'Mahasiswa')`);
            await R().input('nim', sql.VarChar(15), m.nim).input('t', sql.NVarChar(200), m.topik)
                .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Topik_Skripsi WHERE nim = @nim)
                        INSERT INTO dbo.Topik_Skripsi (nim, topik) VALUES (@nim, @t)`);
            for (const [n, p] of m.pembimbing.entries()) {
                await R().input('nim', sql.VarChar(15), m.nim).input('nip', sql.VarChar(25), nipOf(p))
                    .input('tgl', sql.VarChar(10), n === 0 ? '2026-09-01' : '2026-09-02')
                    .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Pembimbing WHERE nim = @nim AND nip = @nip)
                            INSERT INTO dbo.Pembimbing (nim, nip, [status], tanggal_pengajuan) VALUES (@nim, @nip, N'Disetujui', @tgl)`);
            }

            // Berkas + dokumen Sempro (semua mahasiswa)
            const jenisList = m.kelompok === 'A' ? ['sempro'] : ['sempro', 'sidangta'];
            for (const jenis of jenisList) {
                const tBerkas = jenis === 'sempro' ? 'Berkas_Pendaftaran_Sempro' : 'Berkas_Pendaftaran_SidangTA';
                const tDok = jenis === 'sempro' ? 'Dokumen_Pendaftaran_Sempro' : 'Dokumen_Pendaftaran_SidangTA';
                const b = await R().input('nim', sql.VarChar(15), m.nim).query(`
                    IF NOT EXISTS (SELECT 1 FROM dbo.${tBerkas} WHERE nim = @nim)
                      INSERT INTO dbo.${tBerkas} (nim, [status]) VALUES (@nim, 'approve');
                    SELECT TOP 1 id_berkas FROM dbo.${tBerkas} WHERE nim = @nim ORDER BY id_berkas`);
                const idBerkas = b.recordset[0].id_berkas;
                for (const [tipe, label] of [['berkas', 'Berkas Pendaftaran'], ['turnitin', 'Turnitin']]) {
                    const f = tulisDokumen(m.nim, jenis, tipe);
                    await R().input('id', sql.Int, idBerkas).input('jenis', sql.NVarChar(50), label)
                        .input('nama', sql.NVarChar(255), f.nama_file).input('lok', sql.NVarChar(500), f.lokasi_file)
                        .input('size', sql.BigInt, f.ukuran)
                        .query(`IF NOT EXISTS (SELECT 1 FROM dbo.${tDok} WHERE lokasi_file = @lok)
                                INSERT INTO dbo.${tDok} (id_berkas, jenis_dokumen, nama_file, lokasi_file, ekstensi_file, ukuran_file, [status], tanggal_status_update)
                                VALUES (@id, @jenis, @nama, @lok, 'pdf', @size, N'approve', SYSDATETIME())`);
                }
            }

            // Status_Sidang
            const statusSempro = m.kelompok === 'A' ? 'Sedang Mengikuti Sempro' : 'Lulus Sidang Sempro';
            const statusTA = m.kelompok === 'A' ? 'Belum Mengikuti Sidang' : 'Sedang Mengikuti Sidang Akhir';
            for (const [jenis, status] of [['Sempro', statusSempro], ['Sidang TA', statusTA]]) {
                await R().input('nim', sql.VarChar(15), m.nim).input('j', sql.NVarChar(20), jenis).input('s', sql.NVarChar(50), status)
                    .query(`IF EXISTS (SELECT 1 FROM dbo.Status_Sidang WHERE nim = @nim AND jenis_sidang = @j)
                              UPDATE dbo.Status_Sidang SET [status] = @s, tanggal_diperbarui = SYSDATETIME() WHERE nim = @nim AND jenis_sidang = @j
                            ELSE
                              INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status]) VALUES (@nim, @j, @s)`);
            }

            // Kelompok B: jadwal Sempro lampau + 4 penguji + nilai Sempro
            if (m.kelompok === 'B') {
                const tgl = TANGGAL_SEMPRO_LAMPAU[Math.floor(slotLampau / 5)];
                const idSesi = 1 + (slotLampau % 5); // master Sesi: Sesi 1 = 08:00
                slotLampau += 1;
                const [p1, p2] = m.pembimbing;
                const penguji = [p1, p2, (p1 + 4) % 10, (p1 + 6) % 10].map(nipOf);
                const j = await R().input('nim', sql.VarChar(15), m.nim).input('r', sql.Int, ruangLampau.id_ruangan)
                    .input('tgl', sql.VarChar(10), tgl)
                    .input('sesi', sql.TinyInt, idSesi)
                    .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Jadwal WHERE nim = @nim AND jenis_sidang = N'Sempro')
                              INSERT INTO dbo.Jadwal (nim, id_ruangan, jenis_sidang, tanggal, id_sesi)
                              VALUES (@nim, @r, N'Sempro', @tgl, @sesi);
                            SELECT id_jadwal FROM dbo.Jadwal WHERE nim = @nim AND jenis_sidang = N'Sempro'`);
                const idJadwal = j.recordset[0].id_jadwal;
                const n = await R().input('nim', sql.VarChar(15), m.nim).input('adm', sql.Int, idAdmin).query(`
                    IF NOT EXISTS (SELECT 1 FROM dbo.Nilai WHERE nim = @nim)
                      INSERT INTO dbo.Nilai (nim, id_admin) VALUES (@nim, @adm);
                    SELECT TOP 1 id_nilai FROM dbo.Nilai WHERE nim = @nim ORDER BY id_nilai`);
                const idNilai = n.recordset[0].id_nilai;
                for (const [x, nip] of penguji.entries()) {
                    await R().input('id', sql.Int, idJadwal).input('nip', sql.VarChar(25), nip)
                        .input('peran', sql.NVarChar(20), x < 2 ? 'Pembimbing' : 'Penguji').input('urutan', sql.TinyInt, x + 1)
                        .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Menguji WHERE id_jadwal = @id AND nip = @nip)
                                INSERT INTO dbo.Menguji (id_jadwal, nip, peran, urutan) VALUES (@id, @nip, @peran, @urutan)`);
                    await R().input('id', sql.Int, idNilai).input('nip', sql.VarChar(25), nip)
                        .input('nilai', sql.Decimal(5, 2), 75 + ((m.idx + x * 3) % 16))
                        .query(`IF NOT EXISTS (SELECT 1 FROM dbo.Detail_Nilai WHERE id_nilai = @id AND nip = @nip AND jenis_nilai = N'Sempro')
                                INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai) VALUES (@id, @nip, @nilai, N'Sempro')`);
                }
            }
        }
        await tx.commit();
    } catch (e) {
        await tx.rollback().catch(() => {});
        throw e;
    }

    console.log('Data dummy berhasil dibuat / diperbarui.');
    console.log(`  Dosen      : ${dosen.length} (NIP ${nipOf(0)} - ${nipOf(9)})`);
    console.log(`  Mahasiswa  : ${mahasiswa.length} (NIM ${nimOf(0)} - ${nimOf(49)})`);
    console.log(`  Kelompok A : ${nimOf(0)}-${nimOf(24)} siap Generate SEMPRO`);
    console.log(`  Kelompok B : ${nimOf(25)}-${nimOf(49)} siap Generate SIDANG TA (Sempro lampau di ${ruangLampau.nama_ruangan})`);
    console.log(`  Jadwal kosong dosen: ${TANGGAL_KOSONG[0]} s.d. ${TANGGAL_KOSONG[TANGGAL_KOSONG.length - 1]} (hari kerja)`);
    console.log(`  Admin TA uji: admin.uji@${DOMAIN}`);
    console.log(`  Kata sandi semua akun dummy: ${PASSWORD}`);
}

async function cleanup() {
    const pool = await getPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
        const r = await new sql.Request(tx)
            .input('nim', sql.VarChar(20), `${NIM_PREFIX}%`)
            .input('nip', sql.VarChar(25), `${NIP_PREFIX}%`)
            .query(`
            DECLARE @out TABLE (item NVARCHAR(40), n INT);
            -- Jadwal milik mahasiswa dummy ATAU yang diuji dosen dummy (Menguji ikut terhapus via CASCADE)
            DELETE FROM dbo.Menguji WHERE nip LIKE @nip;
            INSERT INTO @out VALUES (N'Menguji (dosen dummy)', @@ROWCOUNT);
            DELETE FROM dbo.Jadwal WHERE nim LIKE @nim;
            INSERT INTO @out VALUES (N'Jadwal mahasiswa dummy', @@ROWCOUNT);
            DELETE FROM dbo.Detail_Nilai WHERE nip LIKE @nip;
            INSERT INTO @out VALUES (N'Detail_Nilai (dosen dummy)', @@ROWCOUNT);
            DELETE FROM dbo.Pembimbing WHERE nip LIKE @nip;
            INSERT INTO @out VALUES (N'Pembimbing (dosen dummy)', @@ROWCOUNT);
            DELETE FROM dbo.Reschedule WHERE nip LIKE @nip;
            INSERT INTO @out VALUES (N'Reschedule (dosen dummy)', @@ROWCOUNT);
            DELETE FROM dbo.Mahasiswa WHERE nim LIKE @nim;
            INSERT INTO @out VALUES (N'Mahasiswa', @@ROWCOUNT);
            DELETE FROM dbo.Menjabat WHERE nip LIKE @nip
               OR id_admin IN (SELECT id_admin FROM dbo.Admin_Dosen_TA WHERE email LIKE N'%@${DOMAIN}');
            DELETE FROM dbo.Nilai WHERE id_admin IN (SELECT id_admin FROM dbo.Admin_Dosen_TA WHERE email LIKE N'%@${DOMAIN}');
            DELETE FROM dbo.Admin_Dosen_TA WHERE email LIKE N'%@${DOMAIN}';
            INSERT INTO @out VALUES (N'Admin_Dosen_TA', @@ROWCOUNT);
            DELETE FROM dbo.Dosen WHERE nip LIKE @nip;
            INSERT INTO @out VALUES (N'Dosen', @@ROWCOUNT);
            SELECT * FROM @out;`);
        await tx.commit();
        console.table(r.recordset);
    } catch (e) {
        await tx.rollback().catch(() => {});
        throw e;
    }
    const dir = path.join(UPLOADS_DIR, 'dokumen_mahasiswa');
    let files = 0;
    if (fs.existsSync(dir)) {
        for (const f of fs.readdirSync(dir)) {
            if (/^dummy_(berkas|turnitin)_(sempro|sidangta)_DMY26\d{3}\.pdf$/.test(f)) {
                fs.unlinkSync(path.join(dir, f));
                files += 1;
            }
        }
    }
    console.log(`File PDF dummy dihapus: ${files}. Baris Log_audit tidak dihapus (append-only).`);
}

async function dryRun(tanggalMulai, jumlahHari) {
    const { generate } = require('../src/services/jadwal.service');
    const hasil = await generate({ tanggalMulai, jumlahHari, dryRun: true });
    const dummy = (x) => String(x.nim).startsWith(NIM_PREFIX);
    const jd = hasil.jadwal.filter(dummy);
    const gd = hasil.gagal.filter(dummy);
    console.log(`Simulasi generate ${tanggalMulai} (${jumlahHari} hari kerja), TIDAK disimpan:`);
    console.log(`  Total dijadwalkan: ${hasil.total_dijadwalkan} (dummy: ${jd.length}) | total gagal: ${hasil.total_gagal} (dummy: ${gd.length})`);
    const perJenis = jd.reduce((a, j) => ({ ...a, [j.jenis_sidang]: (a[j.jenis_sidang] || 0) + 1 }), {});
    console.log('  Dummy per jenis sidang:', perJenis);
    const perTgl = jd.reduce((a, j) => ({ ...a, [j.tanggal]: (a[j.tanggal] || 0) + 1 }), {});
    console.log('  Dummy per tanggal     :', perTgl);
    if (gd.length) console.table(gd.slice(0, 20));
    const nonDummyGagal = hasil.gagal.filter((x) => !dummy(x));
    if (nonDummyGagal.length) {
        console.log('  Mahasiswa non-dummy yang gagal (data lama):');
        console.table(nonDummyGagal);
    }
}

(async () => {
    const args = process.argv.slice(2);
    if (args[0] === '--cleanup') await cleanup();
    else if (args[0] === '--dry-run') await dryRun(args[1] || TANGGAL_KOSONG[0], Number(args[2]) || 10);
    else await seed();
    process.exit(0);
})().catch((e) => {
    console.error('Gagal:', e.message);
    process.exit(1);
});
