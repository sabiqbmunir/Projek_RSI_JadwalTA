/**
 * Debug generate jadwal untuk tanggal 07-11 Desember 2026
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const repo = require('../src/repositories/jadwal.repository');
const { daftarHariKerja } = require('../src/utils/scheduler');

(async () => {
  try {
    console.log('=== DEBUG GENERATE JADWAL (07-11 DES 2026) ===\n');
    
    const tanggalMulai = '2026-12-07';
    const jumlahHari = 5;
    const hari = daftarHariKerja(tanggalMulai, jumlahHari);
    
    console.log('📅 Rentang tanggal:');
    console.log(`   ${hari[0].tanggal} s/d ${hari[hari.length - 1].tanggal}`);
    console.log(`   Hari: ${hari.map(h => `${h.hari} (${h.tanggal})`).join(', ')}\n`);
    
    // Ambil data dari database
    const data = await repo.ambilData({
      tanggalAwal: hari[0].tanggal,
      tanggalAkhir: hari[hari.length - 1].tanggal,
    });
    
    console.log('📊 STATISTIK:\n');
    console.log(`   Mahasiswa eligible: ${data.mahasiswa.length}`);
    console.log(`   Dosen total: ${data.dosen.length}`);
    console.log(`   Ruangan total: ${data.ruangan.length}`);
    console.log(`   Sesi total: ${data.sesi.length}`);
    console.log(`   Constraint dosen: ${data.ketersediaan.size} entries\n`);
    
    // Detail constraint untuk rentang ini
    if (data.ketersediaan.size === 0) {
      console.log('❌ TIDAK ADA CONSTRAINT untuk tanggal 07-11 Desember 2026!');
      console.log('   Solusi: Input constraint dosen untuk tanggal ini.\n');
    } else {
      console.log('✅ Constraint dosen ditemukan:\n');
      const grouped = new Map();
      for (const [key, sesiSet] of data.ketersediaan.entries()) {
        const [nip, tanggal] = key.split('|');
        if (!grouped.has(nip)) grouped.set(nip, []);
        grouped.get(nip).push({ tanggal, sesi: Array.from(sesiSet).sort((a,b) => a-b) });
      }
      
      let count = 0;
      for (const [nip, entries] of grouped.entries()) {
        const dosen = data.dosen.find(d => d.nip === nip);
        if (count < 5) {
          console.log(`   ${dosen?.nama || nip}:`);
          entries.forEach(e => {
            console.log(`     ${e.tanggal}: Sesi ${e.sesi.join(', ')}`);
          });
          console.log('');
        }
        count++;
      }
      if (grouped.size > 5) {
        console.log(`   ... dan ${grouped.size - 5} dosen lainnya\n`);
      }
    }
    
    // Mahasiswa dengan masalah
    console.log('📋 MAHASISWA ELIGIBLE:\n');
    const bermasalah = [];
    data.mahasiswa.forEach((m, idx) => {
      console.log(`${idx + 1}. ${m.nama} (${m.nim}) - ${m.jenis_sidang}`);
      console.log(`   Topik: ${m.topik || 'KOSONG'}`);
      console.log(`   Kepakaran: ${m.kepakaran || 'TIDAK DIKENALI'}`);
      console.log(`   Pembimbing: ${m.pembimbing.length} orang (${m.pembimbing.join(', ') || 'TIDAK ADA'})`);
      
      const issues = [];
      if (!m.kepakaran || m.kepakaran === '-') issues.push('Kepakaran tidak dikenali');
      if (m.pembimbing.length < 2) issues.push('Pembimbing kurang dari 2');
      
      if (issues.length > 0) {
        console.log(`   ❌ MASALAH: ${issues.join(', ')}`);
        bermasalah.push({ nim: m.nim, nama: m.nama, issues });
      }
      console.log('');
    });
    
    if (bermasalah.length > 0) {
      console.log(`⚠️  ${bermasalah.length} mahasiswa bermasalah:\n`);
      bermasalah.forEach(m => {
        console.log(`   - ${m.nama}: ${m.issues.join(', ')}`);
      });
      console.log('');
    }
    
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
