const { getPool } = require('./src/config/database');

async function fixBerkasStatus() {
    console.log('🔧 Fixing All Berkas Status (Sempro & Sidang TA)\n');
    
    try {
        const pool = await getPool();
        
        // Fix function for both Sempro and Sidang TA
        async function fixJenisSidang(jenisSidang) {
            const berkasTable = jenisSidang === 'Sempro' 
                ? 'Berkas_Pendaftaran_Sempro' 
                : 'Berkas_Pendaftaran_SidangTA';
            const dokumenTable = jenisSidang === 'Sempro' 
                ? 'Dokumen_Pendaftaran_Sempro' 
                : 'Dokumen_Pendaftaran_SidangTA';
            
            console.log(`\n${'='.repeat(70)}`);
            console.log(`📋 Processing ${jenisSidang}`);
            console.log(`${'='.repeat(70)}\n`);
            
            // Get all berkas
            const berkasQuery = `
                SELECT 
                    b.id_berkas,
                    b.nim,
                    m.nama,
                    b.status AS current_status
                FROM ${berkasTable} b
                JOIN Mahasiswa m ON b.nim = m.nim
                ORDER BY b.id_berkas
            `;
            
            const berkasResult = await pool.request().query(berkasQuery);
            const berkasList = berkasResult.recordset;
            
            console.log(`Found ${berkasList.length} berkas to check\n`);
            
            let fixedCount = 0;
            let correctCount = 0;
            
            for (const berkas of berkasList) {
                // Get all documents for this berkas
                const docsQuery = `
                    SELECT 
                        id_dokumen,
                        jenis_dokumen,
                        status
                    FROM ${dokumenTable}
                    WHERE id_berkas = @id_berkas
                `;
                
                const docsResult = await pool.request()
                    .input('id_berkas', berkas.id_berkas)
                    .query(docsQuery);
                
                const docs = docsResult.recordset;
                
                // Separate Pendaftaran and Turnitin
                const pendaftaranDocs = docs.filter(d => 
                    !d.jenis_dokumen.toLowerCase().includes('turnitin')
                );
                const turnitinDocs = docs.filter(d => 
                    d.jenis_dokumen.toLowerCase().includes('turnitin')
                );
                
                // Calculate correct status
                const allPendaftaranApproved = pendaftaranDocs.length > 0 && 
                    pendaftaranDocs.every(d => d.status === 'approve');
                const allTurnitinApproved = turnitinDocs.length > 0 && 
                    turnitinDocs.every(d => d.status === 'approve');
                
                const correctStatus = (allPendaftaranApproved && allTurnitinApproved) 
                    ? 'approve' 
                    : 'reject';
                
                // Check if needs fixing
                if (berkas.current_status !== correctStatus) {
                    console.log(`🔧 Fixing Berkas #${berkas.id_berkas} (${berkas.nim} - ${berkas.nama})`);
                    console.log(`   Current: ${berkas.current_status} → Correct: ${correctStatus}`);
                    console.log(`   Docs: ${pendaftaranDocs.length} Pendaftaran (${pendaftaranDocs.filter(d => d.status === 'approve').length} approved), ${turnitinDocs.length} Turnitin (${turnitinDocs.filter(d => d.status === 'approve').length} approved)`);
                    
                    // Update status
                    const updateQuery = `
                        UPDATE ${berkasTable}
                        SET status = @status
                        WHERE id_berkas = @id_berkas
                    `;
                    
                    await pool.request()
                        .input('id_berkas', berkas.id_berkas)
                        .input('status', correctStatus)
                        .query(updateQuery);
                    
                    console.log(`   ✅ Fixed!\n`);
                    fixedCount++;
                } else {
                    correctCount++;
                }
            }
            
            console.log(`\n📊 ${jenisSidang} Summary:`);
            console.log(`   Total: ${berkasList.length}`);
            console.log(`   Already Correct: ${correctCount}`);
            console.log(`   Fixed: ${fixedCount}`);
        }
        
        // Fix both Sempro and Sidang TA
        await fixJenisSidang('Sempro');
        await fixJenisSidang('Sidang TA');
        
        console.log(`\n${'='.repeat(70)}`);
        console.log(`\n✅ All berkas statuses have been recalculated and fixed!`);
        console.log(`\n💡 Recommendation:`);
        console.log(`   Run check-berkas-status-bug.js again to verify all statuses are correct.`);
        
        await pool.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error(error);
        process.exit(1);
    }
}

fixBerkasStatus();
