/**
 * Test sync dengan auto-create ruangan baru
 */
require('dotenv').config();
const service = require('./src/services/googleSheetSync.service');

async function test() {
  console.log('Starting sync test with buatRuangBaru: true...');
  console.log('GOOGLE_SHEET_ID:', process.env.GOOGLE_SHEET_ID);
  console.log('GOOGLE_SHEET_RANGE:', process.env.GOOGLE_SHEET_RANGE);
  console.log('');
  
  try {
    const result = await service.syncJadwalKosongRuangan({
      buatRuangBaru: true, // Auto-create ruangan baru
      userEmail: 'test-auto-create@example.com',
      ip: '127.0.0.1',
    });

    console.log('');
    console.log('='.repeat(60));
    console.log('SYNC BERHASIL!');
    console.log('='.repeat(60));
    console.log('');
    console.log('Detail Hasil:');
    console.log('- Total slot di Google Sheets:', result.dimasukkan + (result.ruangTidakCocok?.length || 0));
    console.log('- Berhasil dimasukkan ke DB:', result.dimasukkan);
    console.log('- Ruangan yang tidak cocok:', result.ruangTidakCocok?.length || 0);
    console.log('- Ruangan baru dibuat:', result.ruangBaru?.length || 0);
    console.log('');
    
    if (result.ruangBaru && result.ruangBaru.length > 0) {
      console.log('Ruangan yang baru dibuat:');
      result.ruangBaru.forEach(r => {
        console.log(`  - ${r.nama} (ID: ${r.id_ruangan})`);
      });
      console.log('');
    }
    
    if (result.ruangTidakCocok && result.ruangTidakCocok.length > 0) {
      console.log('Ruangan yang masih tidak cocok:');
      result.ruangTidakCocok.forEach(r => {
        console.log(`  - ${r}`);
      });
      console.log('');
    }
    
    console.log('Message:', result.message);
    console.log('');
    console.log('='.repeat(60));
    
    process.exit(0);
  } catch (error) {
    console.error('');
    console.error('='.repeat(60));
    console.error('ERROR SAAT SYNC!');
    console.error('='.repeat(60));
    console.error('Error:', error.message);
    console.error('');
    
    if (error.stack) {
      console.error('Stack trace:');
      console.error(error.stack);
    }
    
    process.exit(1);
  }
}

test();
