const fs = require('fs');
const { getPool } = require('./src/config/database');

async function runMigration() {
    console.log('🔧 Running SQL Migration: ADD_TANGGAL_STATUS_UPDATE_COLUMNS\n');
    
    try {
        const pool = await getPool();
        
        // Execute each ALTER TABLE statement separately
        const statements = [
            {
                name: 'Add column to Dokumen_Pendaftaran_Sempro',
                sql: `
                    IF NOT EXISTS (
                        SELECT 1 FROM sys.columns 
                        WHERE object_id = OBJECT_ID('dbo.Dokumen_Pendaftaran_Sempro') 
                        AND name = 'tanggal_status_update'
                    )
                    BEGIN
                        ALTER TABLE dbo.Dokumen_Pendaftaran_Sempro
                        ADD tanggal_status_update DATETIME NULL;
                        SELECT 'Column tanggal_status_update added to Dokumen_Pendaftaran_Sempro' AS message;
                    END
                    ELSE
                    BEGIN
                        SELECT 'Column tanggal_status_update already exists in Dokumen_Pendaftaran_Sempro' AS message;
                    END
                `
            },
            {
                name: 'Add column to Dokumen_Pendaftaran_SidangTA',
                sql: `
                    IF NOT EXISTS (
                        SELECT 1 FROM sys.columns 
                        WHERE object_id = OBJECT_ID('dbo.Dokumen_Pendaftaran_SidangTA') 
                        AND name = 'tanggal_status_update'
                    )
                    BEGIN
                        ALTER TABLE dbo.Dokumen_Pendaftaran_SidangTA
                        ADD tanggal_status_update DATETIME NULL;
                        SELECT 'Column tanggal_status_update added to Dokumen_Pendaftaran_SidangTA' AS message;
                    END
                    ELSE
                    BEGIN
                        SELECT 'Column tanggal_status_update already exists in Dokumen_Pendaftaran_SidangTA' AS message;
                    END
                `
            },
            {
                name: 'Add column to Rekognisi',
                sql: `
                    IF NOT EXISTS (
                        SELECT 1 FROM sys.columns 
                        WHERE object_id = OBJECT_ID('dbo.Rekognisi') 
                        AND name = 'tanggal_status_update'
                    )
                    BEGIN
                        ALTER TABLE dbo.Rekognisi
                        ADD tanggal_status_update DATETIME NULL;
                        SELECT 'Column tanggal_status_update added to Rekognisi' AS message;
                    END
                    ELSE
                    BEGIN
                        SELECT 'Column tanggal_status_update already exists in Rekognisi' AS message;
                    END
                `
            },
            {
                name: 'Initialize existing documents (Sempro)',
                sql: `
                    UPDATE dbo.Dokumen_Pendaftaran_Sempro
                    SET tanggal_status_update = tanggal_upload
                    WHERE [status] IN ('approve', 'reject') 
                      AND tanggal_status_update IS NULL;
                    SELECT @@ROWCOUNT AS rows_updated;
                `
            },
            {
                name: 'Initialize existing documents (SidangTA)',
                sql: `
                    UPDATE dbo.Dokumen_Pendaftaran_SidangTA
                    SET tanggal_status_update = tanggal_upload
                    WHERE [status] IN ('approve', 'reject') 
                      AND tanggal_status_update IS NULL;
                    SELECT @@ROWCOUNT AS rows_updated;
                `
            },
            {
                name: 'Initialize existing documents (Rekognisi)',
                sql: `
                    UPDATE dbo.Rekognisi
                    SET tanggal_status_update = tanggal_upload
                    WHERE [status] IN ('approve', 'reject') 
                      AND tanggal_status_update IS NULL;
                    SELECT @@ROWCOUNT AS rows_updated;
                `
            }
        ];
        
        console.log(`📄 Found ${statements.length} operations to execute\n`);
        
        for (let i = 0; i < statements.length; i++) {
            const { name, sql } = statements[i];
            
            try {
                console.log(`⚙️  ${i + 1}/${statements.length}: ${name}...`);
                const result = await pool.request().query(sql);
                
                // Show result messages
                if (result.recordset && result.recordset.length > 0) {
                    const row = result.recordset[0];
                    if (row.message) {
                        console.log(`   📝 ${row.message}`);
                    } else if (row.rows_updated !== undefined) {
                        console.log(`   📝 ${row.rows_updated} rows updated`);
                    }
                }
                console.log('   ✓ Success\n');
            } catch (err) {
                console.error(`   ❌ Error: ${err.message}\n`);
                // Continue with next statement
            }
        }
        
        console.log('\n✅ Migration completed!');
        console.log('\n📊 Verifying columns...\n');
        
        // Verify columns exist
        const verifyQuery = `
            SELECT 
                t.name AS table_name,
                c.name AS column_name,
                ty.name AS data_type
            FROM sys.columns c
            JOIN sys.tables t ON c.object_id = t.object_id
            JOIN sys.types ty ON c.user_type_id = ty.user_type_id
            WHERE t.name IN ('Dokumen_Pendaftaran_Sempro', 'Dokumen_Pendaftaran_SidangTA', 'Rekognisi')
            AND c.name = 'tanggal_status_update'
            ORDER BY t.name
        `;
        
        const verifyResult = await pool.request().query(verifyQuery);
        
        if (verifyResult.recordset.length === 3) {
            console.log('✅ All columns verified:');
            verifyResult.recordset.forEach(row => {
                console.log(`   - ${row.table_name}.${row.column_name} (${row.data_type})`);
            });
        } else {
            console.log('⚠️  Warning: Expected 3 columns, found', verifyResult.recordset.length);
            verifyResult.recordset.forEach(row => {
                console.log(`   - ${row.table_name}.${row.column_name} (${row.data_type})`);
            });
        }
        
        await pool.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error.message);
        console.error(error);
        process.exit(1);
    }
}

runMigration();
