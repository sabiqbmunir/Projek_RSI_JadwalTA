/**
 * Menjalankan satu file migrasi SQL (dipisah per "GO") ke database di backend/.env
 * memakai SATU koneksi, sehingga BEGIN/COMMIT TRANSACTION di dalam file berlaku untuk
 * seluruh batch. Bila ada batch gagal, transaksi yang masih terbuka di-ROLLBACK.
 *
 * Pemakaian (dari folder proyek):
 *   node backend/scripts/run-sql-file.js database/12_rapikan_penjadwalan.sql
 */
const path = require('path');
const fs = require('fs');

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('Pemakaian: node backend/scripts/run-sql-file.js <file.sql>');
  process.exit(1);
}
const sqlFile = path.resolve(process.cwd(), fileArg);

process.chdir(path.join(__dirname, '..'));
require('dotenv').config();
const sql = require('mssql');

(async () => {
  const raw = fs.readFileSync(sqlFile, 'utf8');
  const batches = raw
    .split(/^\s*GO\s*$/gim)
    .map((b) => b.trim())
    .filter((b) => b && !/^\/\*[\s\S]*\*\/$/.test(b));

  const pool = await new sql.ConnectionPool({
    server: process.env.DB_SERVER,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT || '1433', 10),
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    },
    pool: { min: 1, max: 1 },
    requestTimeout: 120000,
  }).connect();

  try {
    for (const [i, batch] of batches.entries()) {
      const req = pool.request();
      req.on('info', (m) => console.log(`  ${m.message}`));
      const res = await req.batch(batch);
      for (const rs of res.recordsets || []) if (rs.length) console.table(rs);
      console.log(`Batch ${i + 1}/${batches.length} OK`);
    }
    console.log(`Selesai: ${path.basename(sqlFile)}`);
    await pool.close();
    process.exit(0);
  } catch (err) {
    console.error(`GAGAL: ${err.message}`);
    if (err.precedingErrors) err.precedingErrors.forEach((e) => console.error(`  ${e.message}`));
    await pool.request().batch('IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;').catch(() => {});
    console.error('Transaksi dibatalkan: tidak ada perubahan yang disimpan.');
    await pool.close().catch(() => {});
    process.exit(1);
  }
})().catch((err) => {
  console.error('Koneksi gagal:', err.message);
  process.exit(1);
});
