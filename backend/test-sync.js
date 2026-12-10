require('dotenv').config();
const service = require('./src/services/googleSheetSync.service');

async function test() {
  try {
    console.log('Starting sync test...');
    console.log('GOOGLE_SHEET_ID:', process.env.GOOGLE_SHEET_ID);
    console.log('GOOGLE_SHEET_RANGE:', process.env.GOOGLE_SHEET_RANGE);

    const result = await service.syncJadwalKosongRuangan({
      buatRuangBaru: false,
      userEmail: 'test@example.com',
      ip: '127.0.0.1',
    });

    console.log('Sync result:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

test();
