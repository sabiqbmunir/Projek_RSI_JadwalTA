/**
 * Script debugging untuk generate jadwal
 * Cek kenapa mahasiswa gagal dijadwalkan
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const repo = require('../src/repositories/jadwal.repository');
const { daftarHariKerja } = require('../src/utils/scheduler');

(async () => {
  try {
    console.log('=== DEBUG GENERATE JADWAL ===\n');
    
    const tanggalMulai = '2027-01-07';
    const jumlahHari = 6;
    const hari = daftarHariKerja(tanggalMulai, jumlahHari);
    
    console.log('📅 Rentang tanggal:');
    console.log(`   ${hari[0].tanggal} s/d ${hari[hari.length - 1].tanggal}`);
    console.log(`   Hari kerja: ${hari.map(h => `${h.hari} (${h.tanggal})`).join(', ')}\n`);
    
    // Ambil data dari database
    const data = await repo.ambilData({
      tanggalAwal: hari[0].tanggal,
      tanggalAkhir: hari[hari.length - 1].tanggal,
    });
    
    console.log('📊 STATISTIK DATA:\n');
    console.log(`   Mahasiswa eligible: ${data.mahasiswa.length}`);
    console.log(`   Dosen total: ${data.dosen.length}`);
    console.log(`   Ruangan total: ${data.ruangan.length}`);
    console.log(`   Sesi total: ${data.sesi.length}`);
    console.log(`   Constraint dosen (entries): ${data.ketersediaan.size}`);
    console.log(`   Ruangan terpakai (slot): ${data.ruanganTerpakai.size}`);
    console.log(`   Dosen terpakai (slot): ${data.dosenTerpakai.size}\n`);
    
    // Detail mahasiswa
    if (data.mahasiswa.length > 0) {
      console.log('📋 MAHASISWA ELIGIBLE:\n');
      data.mahasiswa.forEach((m, idx) => {
        console.log(`${idx + 1}. ${m.nama} (${m.nim})`);
        console.log(`   Jenis: ${m.jenis_sidang}`);
        console.log(`   Topik: ${m.topik || '-'}`);
        console.log(`   Kepakaran: ${m.kepakaran || '-'}`);
        console.log(`   Pembimbing: ${m.pembimbing.join(', ') || 'TIDAK ADA'}\n`);
      });
    }
    
    // Detail dosen dengan kepakaran
    console.log('👥 DOSEN & KEPAKARAN:\n');
    data.dosen.forEach((d, idx) => {
      if (idx < 10) { // Tampilkan 10 dosen pertama saja
        console.log(`${idx + 1}. ${d.nama} (${d.nip})`);
        console.log(`   Kepakaran: ${d.kepakaran.join(', ') || 'TIDAK ADA'}\n`);
      }
    });
    if (data.dosen.length > 10) {
      console.log(`   ... dan ${data.dosen.length - 10} dosen lainnya\n`);
    }
    
    // Detail constraint dosen
    console.log('⏰ CONSTRAINT JADWAL KOSONG DOSEN:\n');
    if (data.ketersediaan.size === 0) {
      console.log('   ❌ TIDAK ADA CONSTRAINT DOSEN YANG TERSIMPAN!');
      console.log('   ❌ Ini penyebab semua mahasiswa gagal dijadwalkan!');
      console.log('   ➡️  Solusi: SuperAdmin harus input jadwal kosong dosen dulu.\n');
    } else {
      const grouped = new Map();
      for (const [key, sesiSet] of data.ketersediaan.entries()) {
        const [nip, tanggal] = key.split('|');
        if (!grouped.has(nip)) grouped.set(nip, []);
        grouped.get(nip).push({ tanggal, sesi: Array.from(sesiSet).sort((a,b) => a-b) });
      }
      
      let count = 0;
      for (const [nip, entries] of grouped.entries()) {
        const dosen = data.dosen.find(d => d.nip === nip);
        if (count < 5) { // Tampilkan 5 dosen pertama
          console.log(`   ${dosen?.nama || nip}:`);
          entries.forEach(e => {
            console.log(`     - ${e.tanggal}: Sesi ${e.sesi.join(', ')}`);
          });
          console.log('');
        }
        count++;
      }
      if (grouped.size > 5) {
        console.log(`   ... dan ${grouped.size - 5} dosen lainnya\n`);
      }
    }
    
    // Detail ruangan
    console.log('🏢 RUANGAN:\n');
    data.ruangan.forEach((r, idx) => {
      console.log(`   ${idx + 1}. ${r.nama_ruangan || `Ruangan ${r.id_ruangan}`} (ID: ${r.id_ruangan})`);
    });
    console.log('');
    
    // Ketersediaan ruangan (pola mingguan)
    console.log('🔓 KETERSEDIAAN RUANGAN (Pola Mingguan dari Google Sheets):\n');
    if (!data.ketersediaanRuangan || !data.ketersediaanRuangan.adaData) {
      console.log('   ⚠️  TIDAK ADA DATA KETERSEDIAAN RUANGAN!');
      console.log('   ⚠️  Semua ruangan dianggap tersedia (belum sync Google Sheets).\n');
    } else {
      const grouped = new Map();
      for (const [key, intervals] of data.ketersediaanRuangan.perHari.entries()) {
        const [idRuangan, hari] = key.split('|');
        if (!grouped.has(idRuangan)) grouped.set(idRuangan, []);
        grouped.get(idRuangan).push({ hari, intervals });
      }
      
      let count = 0;
      for (const [idRuangan, entries] of grouped.entries()) {
        const ruangan = data.ruangan.find(r => r.id_ruangan === Number(idRuangan));
        if (count < 3) { // Tampilkan 3 ruangan pertama
          console.log(`   ${ruangan?.nama_ruangan || `Ruangan ${idRuangan}`}:`);
          entries.forEach(e => {
            const jamRanges = e.intervals.map(([m, s]) => {
              const hh1 = Math.floor(m/60).toString().padStart(2,'0');
              const mm1 = (m%60).toString().padStart(2,'0');
              const hh2 = Math.floor(s/60).toString().padStart(2,'0');
              const mm2 = (s%60).toString().padStart(2,'0');
              return `${hh1}:${mm1}-${hh2}:${mm2}`;
            }).join(', ');
            console.log(`     ${e.hari}: ${jamRanges}`);
          });
          console.log('');
        }
        count++;
      }
      if (grouped.size > 3) {
        console.log(`   ... dan ${grouped.size - 3} ruangan lainnya\n`);
      }
    }
    
    // Kesimpulan
    console.log('=' .repeat(60));
    console.log('🔍 DIAGNOSIS MASALAH:\n');
    
    const issues = [];
    
    if (data.mahasiswa.length === 0) {
      issues.push('❌ Tidak ada mahasiswa yang eligible (cek syarat: berkas approve, topik terisi, pembimbing disetujui)');
    }
    
    if (data.sesi.length === 0) {
      issues.push('❌ Tabel Sesi kosong (sudah diperbaiki sebelumnya)');
    }
    
    if (data.ruangan.length === 0) {
      issues.push('❌ Tidak ada ruangan tersedia');
    }
    
    if (data.dosen.length === 0) {
      issues.push('❌ Tidak ada dosen di database');
    }
    
    const dosenTanpaKepakaran = data.dosen.filter(d => d.kepakaran.length === 0);
    if (dosenTanpaKepakaran.length > 0) {
      issues.push(`⚠️  ${dosenTanpaKepakaran.length} dosen tidak punya kepakaran (tidak bisa jadi penguji)`);
    }
    
    if (data.ketersediaan.size === 0) {
      issues.push('❌ TIDAK ADA CONSTRAINT DOSEN! Ini penyebab utama gagal generate.');
    }
    
    const mhsTanpaPembimbing = data.mahasiswa.filter(m => m.pembimbing.length < 2);
    if (mhsTanpaPembimbing.length > 0) {
      issues.push(`❌ ${mhsTanpaPembimbing.length} mahasiswa pembimbingnya kurang dari 2`);
    }
    
    if (issues.length === 0) {
      console.log('✅ Semua data sudah lengkap.');
      console.log('   Kemungkinan masalah: constraint dosen tidak mencakup tanggal yang dipilih,');
      console.log('   atau tidak ada kombinasi dosen yang cocok dengan kepakaran mahasiswa.\n');
    } else {
      issues.forEach(issue => console.log(issue));
      console.log('');
    }
    
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err.message);
    console.error(err);
    process.exit(1);
  }
})();
