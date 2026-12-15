/**
 * Uji XSS pada endpoint login (hanya untuk program sendiri di lingkungan lokal/uji).
 *
 * Yang diuji:
 *  1. Reflected XSS  : apakah payload di field email/password dipantulkan mentah
 *                      (tanpa escape) di respons POST /api/v1/auth/login.
 *  2. Header keamanan: Content-Type JSON, X-Content-Type-Options, CSP (dari helmet).
 *  3. Stored XSS     : email yang gagal login dicatat ke Log_audit (LOGIN_FAILED) dan
 *                      tampil di menu "Riwayat Audit Log" admin. Skrip ini mencetak
 *                      penanda unik; buka menu itu di browser untuk memastikan tidak
 *                      ada alert/popup yang muncul.
 *
 * Catatan: setiap percobaan menambah baris LOGIN_FAILED di Log_audit (append-only).
 *
 * Cara pakai (dari folder backend, backend harus aktif):
 *   node security-tests/xss-login-test.js
 *   node security-tests/xss-login-test.js http://localhost:3000
 */

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const LOGIN_URL = `${BASE}/api/v1/auth/login`;
const RUN_ID = Date.now().toString(36);

// Payload XSS klasik + varian yang tetap berbentuk "email" agar lolos validasi format
const PAYLOADS = [
    `<script>alert('XSS-${RUN_ID}')</script>`,
    `"><img src=x onerror=alert('XSS-${RUN_ID}')>`,
    `<svg/onload=alert('XSS-${RUN_ID}')>`,
    `javascript:alert('XSS-${RUN_ID}')`,
    `'"--></style></script><script>alert('XSS-${RUN_ID}')</script>`,
    `<iframe src="javascript:alert('XSS-${RUN_ID}')">`,
    `&lt;script&gt;alert('XSS-${RUN_ID}')&lt;/script&gt;`,
    // Bentuk email: bagian lokal berisi karakter khusus
    `"<script>alert(1)</script>"@xss-${RUN_ID}.test`,
    `xss-${RUN_ID}+<img/src=x/onerror=alert(1)>@test.com`,
    `xss-${RUN_ID}@test.com<script>alert(1)</script>`,
    `xss-${RUN_ID}'"onmouseover="alert(1)@test.com`,
];

const DANGEROUS = [/<script/i, /onerror\s*=/i, /onload\s*=/i, /onmouseover\s*=/i, /<svg/i, /<iframe/i, /<img/i, /javascript:/i];

async function attempt(field, payload) {
    const body = field === 'email'
        ? { email: payload, password: 'SalahSengaja123!' }
        : { email: `xss-${RUN_ID}@test.com`, password: payload };

    const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    const ctype = res.headers.get('content-type') || '';

    // Payload dianggap "terpantul mentah" bila string aslinya muncul utuh di respons
    // dan respons bukan JSON (browser hanya mengeksekusi HTML, bukan JSON).
    const reflected = text.includes(payload);
    const dangerousInBody = DANGEROUS.some((re) => re.test(text));
    const risky = reflected && dangerousInBody && !ctype.includes('application/json');

    return { field, payload, status: res.status, ctype, reflected, risky, snippet: text.slice(0, 160) };
}

async function checkHeaders() {
    const res = await fetch(LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: `xss-${RUN_ID}@test.com`, password: 'x' }),
    });
    const h = (n) => res.headers.get(n);
    return {
        'content-type': h('content-type'),
        'x-content-type-options': h('x-content-type-options'),
        'content-security-policy': h('content-security-policy') ? 'ada' : 'TIDAK ADA',
        'x-frame-options': h('x-frame-options'),
    };
}

(async () => {
    console.log(`Target : ${LOGIN_URL}`);
    console.log(`Run ID : ${RUN_ID}  (cari teks ini di menu Riwayat Audit Log admin)\n`);

    try {
        await fetch(`${BASE}/api/v1/health`);
    } catch (e) {
        console.error(`Backend tidak dapat dihubungi di ${BASE}. Jalankan backend dulu.`);
        process.exit(1);
    }

    const results = [];
    for (const field of ['email', 'password']) {
        for (const p of PAYLOADS) {
            results.push(await attempt(field, p));
        }
    }

    for (const r of results) {
        const tag = r.risky ? 'RENTAN ' : 'AMAN   ';
        console.log(`[${tag}] ${r.field.padEnd(8)} HTTP ${r.status}  terpantul=${r.reflected ? 'ya' : 'tidak'}  ${r.payload}`);
        if (r.reflected) console.log(`          respons: ${r.snippet}`);
    }

    console.log('\nHeader keamanan respons login:');
    console.table(await checkHeaders());

    const vuln = results.filter((r) => r.risky);
    const accepted = results.filter((r) => r.field === 'email' && r.status !== 400 && r.status !== 422);
    console.log(`\nRingkasan: ${results.length} percobaan, ${vuln.length} berpotensi reflected XSS.`);
    console.log(`Payload email yang lolos validasi format (tersimpan ke Log_audit): ${accepted.length}`);
    accepted.forEach((r) => console.log(`  - ${r.payload}`));
    console.log('\nLangkah manual (stored XSS):');
    console.log('  1. Login sebagai admin (admin.ta@uns.ac.id) di frontend.');
    console.log('  2. Buka menu "Riwayat Audit Log" dan cari Run ID di atas.');
    console.log('  3. AMAN bila payload tampil sebagai teks biasa dan tidak ada popup alert.');
    process.exit(vuln.length ? 2 : 0);
})();
