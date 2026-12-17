/**
 * transaksi.js - menjalankan beberapa perintah database sebagai satu kesatuan.
 *
 *   BEGIN TRANSACTION
 *     fn(tx)      semua query memakai `new sql.Request(tx)`
 *   COMMIT        bila fn selesai tanpa error
 *   ROLLBACK      bila ada error: tidak ada perubahan yang tersimpan
 */
const { getPool, getSql } = require('../config/database');

async function jalankanTransaksi(fn) {
  const sql = getSql();
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const hasil = await fn(tx);
    await tx.commit();
    return hasil;
  } catch (err) {
    await tx.rollback().catch(() => {}); // jangan sampai menutupi error asli
    throw err;
  }
}

module.exports = { jalankanTransaksi };
