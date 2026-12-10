const { getPool } = require('./src/config/database');

async function checkBerkasStatusBug() {
    console.log('🔍 Analyzing Berkas Status Logic Bug\n');
    
    try {
        const pool = await getPool();
        
        // Check Sempro documents and berkas status
        console.log('📊 Checking SEMPRO Documents:\n');
        
        const semproQuery = `
            SELECT 
                b.id_berkas,
                b.nim,
                m.nama,
                b.status AS berkas_status,
                d.id_dokumen,
                d.jenis_dokumen,
                d.status AS dokumen_status,
                d.tanggal_upload,
                d.tanggal_status_update
            FROM Berkas_Pendaftaran_Sempro b
            JOIN Mahasiswa m ON b.nim = m.nim
            LEFT JOIN Dokumen_Pendaftaran_Sempro d ON b.id_berkas = d.id_berkas
            ORDER BY b.id_berkas, d.jenis_dokumen
        `;
        
        const semproResult = await pool.request().query(semproQuery);
        
        // Group by berkas
        const berkasMap = new Map();
        
        semproResult.recordset.forEach(row => {
            const key = row.id_berkas;
            if (!berkasMap.has(key)) {
                berkasMap.set(key, {
                    id_berkas: row.id_berkas,
                    nim: row.nim,
                    nama: row.nama,
                    berkas_status: row.berkas_status,
                    documents: []
                });
            }
            
            if (row.id_dokumen) {
                berkasMap.get(key).documents.push({
                    id_dokumen: row.id_dokumen,
                    jenis_dokumen: row.jenis_dokumen,
                    status: row.dokumen_status,
                    tanggal_upload: row.tanggal_upload,
                    tanggal_status_update: row.tanggal_status_update
                });
            }
        });
        
        // Analyze each berkas
        let bugCount = 0;
        
        berkasMap.forEach((berkas, id) => {
            console.log(`\n${'='.repeat(70)}`);
            console.log(`Berkas ID: ${berkas.id_berkas} | NIM: ${berkas.nim} | ${berkas.nama}`);
            console.log(`Berkas Status (DB): ${berkas.berkas_status}`);
            console.log(`${'-'.repeat(70)}`);
            
            if (berkas.documents.length === 0) {
                console.log('⚠️  NO DOCUMENTS FOUND');
                console.log(`❌ BUG: Berkas status is "${berkas.berkas_status}" but no documents exist!`);
                bugCount++;
                return;
            }
            
            // Separate Pendaftaran and Turnitin
            const pendaftaranDocs = berkas.documents.filter(d => 
                !d.jenis_dokumen.toLowerCase().includes('turnitin')
            );
            const turnitinDocs = berkas.documents.filter(d => 
                d.jenis_dokumen.toLowerCase().includes('turnitin')
            );
            
            console.log(`\n📄 Dokumen Pendaftaran (${pendaftaranDocs.length}):`);
            pendaftaranDocs.forEach(d => {
                const statusIcon = d.status === 'approve' ? '✅' : d.status === 'reject' ? '❌' : '⏳';
                console.log(`  ${statusIcon} ${d.jenis_dokumen}: ${d.status}`);
            });
            
            console.log(`\n📄 Dokumen Turnitin (${turnitinDocs.length}):`);
            if (turnitinDocs.length === 0) {
                console.log('  ⚠️  NONE');
            } else {
                turnitinDocs.forEach(d => {
                    const statusIcon = d.status === 'approve' ? '✅' : d.status === 'reject' ? '❌' : '⏳';
                    console.log(`  ${statusIcon} ${d.jenis_dokumen}: ${d.status}`);
                });
            }
            
            // Calculate expected status
            const allPendaftaranApproved = pendaftaranDocs.length > 0 && 
                pendaftaranDocs.every(d => d.status === 'approve');
            const allTurnitinApproved = turnitinDocs.length > 0 && 
                turnitinDocs.every(d => d.status === 'approve');
            
            const expectedStatus = (allPendaftaranApproved && allTurnitinApproved) ? 'approve' : 'reject';
            
            console.log(`\n🔍 Logic Analysis:`);
            console.log(`  Pendaftaran: ${pendaftaranDocs.length} docs, all approved? ${allPendaftaranApproved ? 'YES ✅' : 'NO ❌'}`);
            console.log(`  Turnitin: ${turnitinDocs.length} docs, all approved? ${allTurnitinApproved ? 'YES ✅' : 'NO ❌'}`);
            console.log(`  Expected Berkas Status: ${expectedStatus}`);
            console.log(`  Actual Berkas Status: ${berkas.berkas_status}`);
            
            if (expectedStatus !== berkas.berkas_status) {
                console.log(`\n❌ BUG DETECTED!`);
                console.log(`   Berkas status should be "${expectedStatus}" but it's "${berkas.berkas_status}"`);
                
                // Detailed reason
                if (expectedStatus === 'reject' && berkas.berkas_status === 'approve') {
                    console.log(`\n   Reason why it should be REJECT:`);
                    if (pendaftaranDocs.length === 0) {
                        console.log(`   - No Pendaftaran documents`);
                    } else if (!allPendaftaranApproved) {
                        console.log(`   - Not all Pendaftaran documents are approved`);
                        pendaftaranDocs.forEach(d => {
                            if (d.status !== 'approve') {
                                console.log(`     • ${d.jenis_dokumen}: ${d.status}`);
                            }
                        });
                    }
                    if (turnitinDocs.length === 0) {
                        console.log(`   - No Turnitin documents`);
                    } else if (!allTurnitinApproved) {
                        console.log(`   - Not all Turnitin documents are approved`);
                        turnitinDocs.forEach(d => {
                            if (d.status !== 'approve') {
                                console.log(`     • ${d.jenis_dokumen}: ${d.status}`);
                            }
                        });
                    }
                }
                
                bugCount++;
            } else {
                console.log(`\n✅ STATUS CORRECT`);
            }
        });
        
        console.log(`\n${'='.repeat(70)}`);
        console.log(`\n📊 Summary:`);
        console.log(`Total Berkas: ${berkasMap.size}`);
        console.log(`Bugs Found: ${bugCount}`);
        
        if (bugCount > 0) {
            console.log(`\n⚠️  CONCLUSION: There are ${bugCount} berkas with INCORRECT status!`);
            console.log(`\nPossible causes:`);
            console.log(`1. _syncBerkasParentStatus() not called after document status update`);
            console.log(`2. Logic bug in _syncBerkasParentStatus() function`);
            console.log(`3. Manual database modification bypassing the sync logic`);
            console.log(`4. Initial data seeded with incorrect status`);
            
            console.log(`\n🔧 Recommended Actions:`);
            console.log(`1. Run fix-berkas-status.js to recalculate all berkas statuses`);
            console.log(`2. Check if _syncBerkasParentStatus() is called in all document operations`);
            console.log(`3. Add database trigger to ensure status consistency`);
        } else {
            console.log(`\n✅ All berkas statuses are CORRECT!`);
        }
        
        await pool.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error(error);
        process.exit(1);
    }
}

checkBerkasStatusBug();
