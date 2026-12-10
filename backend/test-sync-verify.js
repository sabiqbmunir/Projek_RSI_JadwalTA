/**
 * test-sync-verify.js
 * Script untuk verifikasi hasil sync Google Sheets ke database
 * 
 * Usage:
 *   node test-sync-verify.js
 */

require('dotenv').config();
const { getPool } = require('./src/config/database');

async function verifySync() {
  console.log('═════════════════════════════════════════════════════════');
  console.log('  Verifikasi Hasil Sync Google Sheets');
  console.log('═════════════════════════════════════════════════════════\n');

  try {
    const pool = await getPool();

    // 1. Cek total jadwal kosong ruangan
    console.log('1️⃣  Memeriksa total jadwal kosong ruangan...');
    const totalResult = await pool.request().query(`
      SELECT COUNT(*) AS total 
      FROM dbo.Jadwal_Kosong_Ruangan
    `);
    const totalSlot = totalResult.recordset[0].total;
    console.log(`   ✓ Total jadwal kosong: ${totalSlot} row\n`);

    // 2. Cek total sesi
    console.log('2️⃣  Memerikkan total sesi...');
    const sesiResult = await pool.request().query(`
      SELECT COUNT(*) AS total 
      FROM dbo.Jadwal_Kosong_Ruangan_Sesi
    `);
    const totalSesi = sesiResult.recordset[0].total;
    console.log(`   ✓ Total sesi: ${totalSesi} row\n`);

    // 3. Cek distribusi per ruangan
    console.log('3️⃣  Distribusi slot per ruangan:');
    const distribusiResult = await pool.request().query(`
      SELECT 
        r.nama_ruangan,
        COUNT(DISTINCT kr.id_jadwal_kosong_ruangan) AS total_slot,
        COUNT(s.id_sesi_ruangan) AS total_sesi
      FROM dbo.Ruangan r
      LEFT JOIN dbo.Jadwal_Kosong_Ruangan kr ON kr.id_ruangan = r.id_ruangan
      LEFT JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
      GROUP BY r.id_ruangan, r.nama_ruangan
      ORDER BY total_sesi DESC, r.nama_ruangan
    `);

    console.log('   ┌─────────────────────────────────┬──────────┬────────────┐');
    console.log('   │ Nama Ruangan                    │ Slot     │ Sesi       │');
    console.log('   ├─────────────────────────────────┼──────────┼────────────┤');
    
    distribusiResult.recordset.forEach(row => {
      const nama = (row.nama_ruangan || '').padEnd(31);
      const slot = String(row.total_slot || 0).padStart(8);
      const sesi = String(row.total_sesi || 0).padStart(10);
      console.log(`   │ ${nama} │ ${slot} │ ${sesi} │`);
    });
    
    console.log('   └─────────────────────────────────┴──────────┴────────────┘\n');

    // 4. Cek sample data
    console.log('4️⃣  Sample data (5 row pertama):');
    const sampleResult = await pool.request().query(`
      SELECT TOP 5
        r.nama_ruangan,
        kr.hari_tanggal,
        s.sesi_jam,
        kr.keterangan
      FROM dbo.Jadwal_Kosong_Ruangan kr
      JOIN dbo.Ruangan r ON r.id_ruangan = kr.id_ruangan
      JOIN dbo.Jadwal_Kosong_Ruangan_Sesi s ON s.id_jadwal_kosong_ruangan = kr.id_jadwal_kosong_ruangan
      ORDER BY kr.hari_tanggal, r.nama_ruangan, s.sesi_jam
    `);

    if (sampleResult.recordset.length === 0) {
      console.log('   ⚠️  Tidak ada data (tabel kosong)\n');
    } else {
      sampleResult.recordset.forEach((row, idx) => {
        console.log(`   ${idx + 1}. ${row.nama_ruangan}`);
        console.log(`      Tanggal: ${new Date(row.hari_tanggal).toISOString().slice(0, 10)}`);
        console.log(`      Sesi: ${row.sesi_jam}`);
        console.log(`      Keterangan: ${row.keterangan || '-'}\n`);
      });
    }

    // 5. Cek status sync terakhir dari audit log
    console.log('5️⃣  Status sync terakhir (dari audit log):');
    const auditResult = await pool.request().query(`
      SELECT TOP 1
        user_email,
        jenis_aksi,
        new_values,
        waktu_dibuat
      FROM dbo.Log_audit
      WHERE jenis_aksi IN ('SYNC_GOOGLE_SHEETS', 'SYNC_GOOGLE_SHEETS_ERROR')
      ORDER BY waktu_dibuat DESC
    `);

    if (auditResult.recordset.length === 0) {
      console.log('   ⚠️  Belum pernah sync (tidak ada audit log)\n');
    } else {
      const log = auditResult.recordset[0];
      const isError = log.jenis_aksi === 'SYNC_GOOGLE_SHEETS_ERROR';
      const detail = log.new_values ? JSON.parse(log.new_values) : {};

      console.log(`   Status: ${isError ? '❌ ERROR' : '✅ SUCCESS'}`);
      console.log(`   Waktu: ${new Date(log.waktu_dibuat).toLocaleString('id-ID')}`);
      console.log(`   User: ${log.user_email}`);
      
      if (!isError) {
        console.log(`   Detail:`);
        console.log(`     - Total slot: ${detail.total_slot || 0}`);
        console.log(`     - Dimasukkan: ${detail.dimasukkan || 0}`);
        console.log(`     - Ruang tidak cocok: ${detail.ruang_tidak_cocok || 0}`);
        console.log(`     - Ruang baru: ${detail.ruang_baru || 0}`);
      } else {
        console.log(`   Error: ${detail.error || 'Unknown error'}`);
      }
      console.log('');
    }

    // 6. Kesimpulan
    console.log('═════════════════════════════════════════════════════════');
    console.log('  KESIMPULAN');
    console.log('═════════════════════════════════════════════════════════');
    
    if (totalSlot === 0) {
      console.log('⚠️  PERINGATAN: Tidak ada data jadwal kosong ruangan!');
      console.log('   Kemungkinan penyebab:');
      console.log('   1. Belum pernah sync dari Google Sheets');
      console.log('   2. Google Sheets tidak memiliki slot kosong (semua terisi)');
      console.log('   3. Sync gagal (cek audit log untuk error)');
      console.log('');
      console.log('   Solusi:');
      console.log('   - Jalankan: node test-sync.js');
      console.log('   - Atau trigger sync via API: POST /api/v1/sync/google-sheets');
    } else {
      console.log(`✅ Data sync berhasil!`);
      console.log(`   Total ruangan: ${distribusiResult.recordset.length}`);
      console.log(`   Total slot: ${totalSlot}`);
      console.log(`   Total sesi: ${totalSesi}`);
      console.log('');
      console.log('   Generate Jadwal Otomatis sekarang akan:');
      console.log('   ✓ Hanya jadwalkan mahasiswa di ruangan + sesi yang tersedia');
      console.log('   ✓ Skip slot yang tidak ada di Google Sheets');
      console.log('   ✓ Optimal scheduling berdasarkan constraint ruangan');
    }

    console.log('═════════════════════════════════════════════════════════\n');

  } catch (err) {
    console.error('❌ Error:', err.message);
    console.error('Stack:', err.stack);
    process.exit(1);
  }

  process.exit(0);
}

// Run verification
verifySync();
