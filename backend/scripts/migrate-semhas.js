/**
 * Menjalankan database/11_tambah_semhas.sql ke database di backend/.env.
 * Pemakaian: node backend/scripts/migrate-semhas.js
 * Skrip SQL bersifat idempotent sehingga aman dijalankan ulang.
 */
const path = require('path');
const fs = require('fs');

process.chdir(path.join(__dirname, '..'));
require('dotenv').config();
const { getPool } = require('../src/config/database');

const SQL_FILE = path.join(__dirname, '..', '..', 'database', '11_tambah_semhas.sql');

(async () => {
    const raw = fs.readFileSync(SQL_FILE, 'utf8');
    // Pecah per batch "GO" (baris tersendiri), abaikan blok rollback yang dikomentari.
    const batches = raw
        .split(/^\s*GO\s*$/gim)
        .map((b) => b.trim())
        .filter((b) => b && !/^\/\*[\s\S]*\*\/$/.test(b));

    const pool = await getPool();
    for (const [i, batch] of batches.entries()) {
        await pool.request().batch(batch);
        console.log(`Batch ${i + 1}/${batches.length} OK`);
    }

    const cek = await pool.request().query(`
        SELECT name, definition FROM sys.check_constraints
        WHERE name IN ('CK_Jadwal_jenis', 'CK_Status_Sidang_Jenis')
    `);
    console.table(cek.recordset);
    console.log('Tabel Semhas:', (await pool.request().query(`
        SELECT name FROM sys.tables WHERE name LIKE '%Pendaftaran_Semhas'
    `)).recordset.map((r) => r.name).join(', '));
    process.exit(0);
})().catch((err) => {
    console.error('Migrasi gagal:', err.message);
    process.exit(1);
});
