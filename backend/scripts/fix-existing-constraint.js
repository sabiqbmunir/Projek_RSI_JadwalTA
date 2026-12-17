/**
 * Script untuk memperbaiki constraint yang sudah ada (id_jadwal_kosong = 5003)
 * dengan menambahkan sesi yang seharusnya (1, 2, 3, 4)
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { getPool, getSql } = require('../src/config/database');

(async () => {
  try {
    console.log('=== MEMPERBAIKI CONSTRAINT YANG SUDAH ADA ===\n');
    
    const pool = await getPool();
    const sql = getSql();
    
    const idJadwalKosong = 5003;
    const sesiIds = [1, 2, 3, 4]; // Sesi 1-4 (pagi)
    
    // Cek apakah constraint masih ada
    const cek = await pool.request()
      .input('id', sql.Int, idJadwalKosong)
      .query(`
        SELECT jkd.id_jadwal_kosong, jkd.nip, d.nama, jkd.hari_tanggal
        FROM dbo.Jadwal_Kosong_Dosen jkd
        JOIN dbo.Dosen d ON d.nip = jkd.nip
        WHERE jkd.id_jadwal_kosong = @id
      `);
    
    if (cek.recordset.length === 0) {
      console.log(`❌ Constraint dengan id_jadwal_kosong = ${idJadwalKosong} tidak ditemukan.`);
      console.log('   Mungkin sudah dihapus. Silakan input constraint baru dari frontend.\n');
      process.exit(0);
    }
    
    const constraint = cek.recordset[0];
    console.log('Constraint yang akan diperbaiki:');
    console.log(`  ID: ${constraint.id_jadwal_kosong}`);
    console.log(`  Dosen: ${constraint.nama} (${constraint.nip})`);
    console.log(`  Tanggal: ${constraint.hari_tanggal.toISOString().slice(0, 10)}\n`);
    
    // Hapus sesi lama (jika ada)
    await pool.request()
      .input('id', sql.Int, idJadwalKosong)
      .query('DELETE FROM dbo.Jadwal_Kosong_Sesi WHERE id_jadwal_kosong = @id');
    
    // Insert sesi baru
    for (const idSesi of sesiIds) {
      await pool.request()
        .input('id', sql.Int, idJadwalKosong)
        .input('id_sesi', sql.TinyInt, idSesi)
        .query(`
          INSERT INTO dbo.Jadwal_Kosong_Sesi (id_jadwal_kosong, id_sesi)
          VALUES (@id, @id_sesi)
        `);
    }
    
    console.log(`✅ Berhasil menambahkan ${sesiIds.length} sesi ke constraint!`);
    console.log(`   Sesi: ${sesiIds.join(', ')}\n`);
    
    // Verifikasi
    const verify = await pool.request()
      .input('id', sql.Int, idJadwalKosong)
      .query(`
        SELECT jks.id_sesi, s.nama_sesi, 
               CONVERT(VARCHAR(5), s.jam_mulai, 108) AS jam_mulai,
               CONVERT(VARCHAR(5), s.jam_selesai, 108) AS jam_selesai
        FROM dbo.Jadwal_Kosong_Sesi jks
        JOIN dbo.Sesi s ON s.id_sesi = jks.id_sesi
        WHERE jks.id_jadwal_kosong = @id
        ORDER BY s.jam_mulai
      `);
    
    console.log('Verifikasi - Sesi yang tersimpan:');
    console.table(verify.recordset);
    
    console.log('\n✅ Sekarang refresh halaman frontend untuk melihat perubahan!');
    
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
