/**
 * publicUrl.js - Menentukan alamat publik aplikasi (frontend) untuk tautan di email.
 *
 * Tautan di email harus memakai alamat yang dibuka pengguna (mis. https://xxx.trycloudflare.com),
 * BUKAN http://localhost:3000, karena "localhost" di perangkat orang lain berarti perangkat mereka sendiri.
 *
 * Urutan:
 *   1. PUBLIC_APP_URL di .env (jika diisi) - dipakai apa adanya, untuk deployment dengan domain tetap.
 *   2. Header X-App-Host / X-App-Proto yang dipasang proxy Vite (frontend/vite.config.js).
 *      Hanya dipercaya jika request datang dari mesin ini sendiri (proxy Vite) DAN host-nya
 *      ada di daftar yang diizinkan, agar tautan reset password tidak bisa diarahkan ke domain penyerang
 *      (serangan "password reset poisoning" lewat header Host palsu).
 *   3. CLIENT_URL di .env (default http://localhost:5173).
 */

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const HOST_RE = /^[a-z0-9.-]+(:\d{1,5})?$/i;

function trimSlash(url) {
    return String(url).replace(/\/+$/, '');
}

function clientUrl() {
    return trimSlash(process.env.CLIENT_URL || 'http://localhost:5173');
}

function isAllowedHost(host) {
    const name = host.toLowerCase().replace(/:\d+$/, '');
    if (name === 'localhost' || name === '127.0.0.1') return true;
    if (name.endsWith('.trycloudflare.com')) return true;
    try {
        if (new URL(clientUrl()).hostname.toLowerCase() === name) return true;
    } catch (_) { /* CLIENT_URL tidak valid: abaikan */ }
    const extra = String(process.env.PUBLIC_APP_HOSTS || '')
        .split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
    return extra.some((h) => name === h || (h.startsWith('.') && name.endsWith(h)));
}

/**
 * @param {import('express').Request} req
 * @returns {string} contoh: https://abc.trycloudflare.com (tanpa garis miring di akhir)
 */
function resolvePublicAppUrl(req) {
    if (process.env.PUBLIC_APP_URL) return trimSlash(process.env.PUBLIC_APP_URL);

    const remote = req.socket && req.socket.remoteAddress;
    const host = String(req.headers['x-app-host'] || '').trim();
    if (host && LOOPBACK.has(remote) && HOST_RE.test(host) && isAllowedHost(host)) {
        const proto = String(req.headers['x-app-proto'] || '').trim().toLowerCase() === 'https' ? 'https' : 'http';
        return `${proto}://${host}`;
    }
    return clientUrl();
}

module.exports = { resolvePublicAppUrl };
