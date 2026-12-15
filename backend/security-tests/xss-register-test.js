/**
 * Uji Stored XSS pada registrasi (hanya untuk program sendiri di lingkungan lokal/uji).
 *
 * Alur:
 *  1. Mendaftarkan akun mahasiswa & dosen uji yang field teksnya (nama, judul, prodi, nim)
 *     berisi payload XSS. Semua akun uji memakai email  xss-<runId>-<n>@xss-test.local
 *  2. Login sebagai admin, mengambil data dari endpoint yang dipakai dashboard admin
 *     (/users/mahasiswa, /users/dosen, /admin/audit-logs) lalu memeriksa:
 *       - respons berupa JSON (browser tidak mengeksekusi JSON sebagai HTML)
 *       - payload tersimpan apa adanya (berarti keamanan bergantung pada escape di frontend)
 *  3. Pemeriksaan render di browser dilakukan manual: buka dashboard admin dan pastikan
 *     payload tampil sebagai teks, tanpa popup alert / gambar rusak.
 *
 * Cara pakai (dari folder backend, backend harus aktif):
 *   node security-tests/xss-register-test.js            -> jalankan uji
 *   node security-tests/xss-register-test.js --cleanup  -> hapus SEMUA akun uji @xss-test.local
 *
 * Kredensial admin default memakai akun demo dari skrip seed; bisa diganti lewat env:
 *   XSS_ADMIN_EMAIL, XSS_ADMIN_PASSWORD, XSS_BASE_URL
 */

const BASE = (process.env.XSS_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
const ADMIN_EMAIL = process.env.XSS_ADMIN_EMAIL || 'admin.ta@uns.ac.id';
const ADMIN_PASSWORD = process.env.XSS_ADMIN_PASSWORD || 'password123';
const TEST_DOMAIN = 'xss-test.local';
const RUN_ID = Date.now().toString(36).slice(-5);

const PAYLOADS = [
    `<script>alert('XSS-${RUN_ID}')</script>`,
    `<img src=x onerror=alert('XSS-${RUN_ID}')>`,
    `<svg onload=alert('XSS-${RUN_ID}')>`,
    `"><iframe src=javascript:alert('XSS-${RUN_ID}')>`,
    `{{constructor.constructor('alert(1)')()}} XSS-${RUN_ID}`,
];

async function api(method, path, body, token) {
    const res = await fetch(`${API}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* bukan JSON */ }
    return { status: res.status, ctype: res.headers.get('content-type') || '', text, json };
}

async function cleanup() {
    const sql = require('mssql');
    const { getPool } = require('../src/config/database');
    const pool = await getPool();
    const like = `xss-%@${TEST_DOMAIN}`;
    // Tabel anak mahasiswa/dosen memakai ON DELETE CASCADE
    const m = await pool.request().input('like', sql.NVarChar, like)
        .query('DELETE FROM dbo.Mahasiswa WHERE email LIKE @like');
    const d = await pool.request().input('like', sql.NVarChar, like)
        .query('DELETE FROM dbo.Dosen WHERE email LIKE @like');
    console.log(`Akun uji dihapus: ${m.rowsAffected[0]} mahasiswa, ${d.rowsAffected[0]} dosen.`);
    console.log('Catatan: baris Log_audit tidak dihapus (tabel append-only).');
    await pool.close();
}

async function run() {
    console.log(`Target : ${API}`);
    console.log(`Run ID : ${RUN_ID}\n`);

    const health = await api('GET', '/health').catch(() => null);
    if (!health || health.status !== 200) {
        console.error('Backend tidak dapat dihubungi. Jalankan backend dulu.');
        process.exit(1);
    }

    const created = [];
    // --- Registrasi mahasiswa: payload di nama, judul, prodi ---
    for (let i = 0; i < PAYLOADS.length; i++) {
        const p = PAYLOADS[i];
        const body = {
            nim: `X${RUN_ID}${i}`.slice(0, 15),
            nama: `Uji ${p}`.slice(0, 100),
            email: `xss-${RUN_ID}-${i}@${TEST_DOMAIN}`,
            password: 'UjiXss12345!',
            prodi: `S1 ${p}`.slice(0, 100),
            tahun_masuk: 2024,
            judul: `Judul ${p}`.slice(0, 300),
        };
        const r = await api('POST', '/auth/register/mahasiswa', body);
        const ok = r.status === 201;
        if (ok) created.push({ jenis: 'mahasiswa', id: body.nim, email: body.email, payload: p });
        console.log(`[register mahasiswa] HTTP ${r.status} ${ok ? 'DITERIMA' : 'ditolak'} | ${p}`);
        if (!ok) console.log(`    ${r.text.slice(0, 160)}`);
    }

    // --- NIM berisi tag HTML (maks 15 karakter) ---
    {
        const nim = `<b>${RUN_ID}</b>`;
        const body = {
            nim, nama: 'Uji NIM HTML', email: `xss-${RUN_ID}-nim@${TEST_DOMAIN}`,
            password: 'UjiXss12345!', prodi: 'S1 Informatika', tahun_masuk: 2024,
        };
        const r = await api('POST', '/auth/register/mahasiswa', body);
        if (r.status === 201) created.push({ jenis: 'mahasiswa', id: nim, email: body.email, payload: nim });
        console.log(`[register mahasiswa] HTTP ${r.status} ${r.status === 201 ? 'DITERIMA' : 'ditolak'} | nim=${nim}`);
    }

    // --- Registrasi dosen: payload di nama ---
    {
        const p = PAYLOADS[1];
        const body = {
            nip: `9${Date.now()}`.slice(0, 18),
            nama: `Dosen ${p}`.slice(0, 100),
            email: `xss-${RUN_ID}-dsn@${TEST_DOMAIN}`,
            password: 'UjiXss12345!',
        };
        const r = await api('POST', '/auth/register/dosen', body);
        if (r.status === 201) created.push({ jenis: 'dosen', id: body.nip, email: body.email, payload: p });
        console.log(`[register dosen    ] HTTP ${r.status} ${r.status === 201 ? 'DITERIMA' : 'ditolak'} | ${p}`);
        if (r.status !== 201) console.log(`    ${r.text.slice(0, 160)}`);
    }

    // --- Ambil data sebagai admin ---
    const login = await api('POST', '/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const token = login.json?.data?.token || login.json?.data?.accessToken;
    if (!token) {
        console.log(`\nLogin admin gagal (HTTP ${login.status}); lewati pemeriksaan endpoint admin.`);
    } else {
        console.log('\nPemeriksaan endpoint yang dibaca dashboard admin:');
        for (const path of ['/users/mahasiswa?per_page=500', '/users/dosen?per_page=500', '/admin/audit-logs?per_page=200']) {
            const r = await api('GET', path, null, token);
            const found = created.filter((c) => r.text.includes(JSON.stringify(c.payload).slice(1, -1)));
            console.log(`  GET ${path.padEnd(32)} HTTP ${r.status}  ${r.ctype.split(';')[0].padEnd(18)} payload tersimpan mentah: ${found.length}`);
            if (!r.ctype.includes('application/json')) {
                console.log('    PERINGATAN: respons bukan JSON, berpotensi dieksekusi browser.');
            }
        }
    }

    console.log(`\nAkun uji dibuat: ${created.length}`);
    created.forEach((c) => console.log(`  - ${c.jenis.padEnd(9)} ${c.id.padEnd(18)} ${c.email}`));
    console.log('\nLangkah manual (render di browser):');
    console.log(`  1. Login sebagai admin, buka menu data mahasiswa/dosen dan Riwayat Audit Log.`);
    console.log(`  2. Cari "XSS-${RUN_ID}". AMAN bila payload tampil sebagai teks biasa,`);
    console.log('     tanpa popup alert, tanpa gambar rusak, dan tanpa iframe.');
    console.log('  3. Login sebagai salah satu akun uji (kata sandi UjiXss12345!) untuk melihat dashboard mahasiswa.');
    console.log('  4. Hapus akun uji:  node security-tests/xss-register-test.js --cleanup');
}

(process.argv.includes('--cleanup') ? cleanup() : run())
    .then(() => process.exit(0))
    .catch((e) => { console.error(e); process.exit(1); });
