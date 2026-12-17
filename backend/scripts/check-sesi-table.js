/**
 * Script untuk mengecek isi tabel Sesi
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { getPool } = require('../src/config/database');

(async () => {
  try {
    console.log('=== CEK ISI TABEL SESI ===\n');
    
    const pool = await getPool();
    
    // Cek jumlah rows
    const countResult = await pool.request().query('SELECT COUNT(*) AS total FROM dbo.Sesi');
    const totalRows = countResult.recordset[0].total;
    console.log(`Total rows di tabel Sesi: ${totalRows}\n`);
    
    if (totalRows === 0) {
      console.log('❌ TABEL SESI KOSONG! Ini penyebab bug constraint tidak tersimpan.');
      console.log('   Solusi: Jalankan migration untuk mengisi tabel Sesi.');
    } else {
      // Tampilkan isi tabel
      const sesiResult = await pool.request().query(`
        SELECT id_sesi, nama_sesi, 
               CONVERT(VARCHAR(5), jam_mulai, 108) AS jam_mulai,
               CONVERT(VARCHAR(5), jam_selesai, 108) AS jam_selesai
        FROM dbo.Sesi 
        ORDER BY id_sesi
      `);
      
      console.log('Isi tabel Sesi:');
      console.table(sesiResult.recordset);
    }
    
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
