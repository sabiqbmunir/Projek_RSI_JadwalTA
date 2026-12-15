const sql = require('mssql');

const config = {
    server: '172.22.118.235',
    database: 'Penjadwalan Tugas Akhir',
    user: 'sa',
    password: 'BokepEnak_2026!',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function checkData() {
    try {
        await sql.connect(config);
        
        console.log('=== CHECKING DATABASE ===');
        
        let result = await sql.query`SELECT COUNT(*) AS total FROM Jadwal`;
        console.log('1. Total Jadwal:', result.recordset[0].total);
        
        result = await sql.query`SELECT COUNT(*) AS total FROM Menguji`;
        console.log('2. Total Menguji:', result.recordset[0].total);
        
        const nipToCheck = '0909098088766';
        result = await sql.query`
            SELECT DISTINCT j.nim, m.nama, j.jenis_sidang
            FROM Jadwal j
            INNER JOIN Menguji mg ON mg.id_jadwal = j.id_jadwal
            INNER JOIN Mahasiswa m ON m.nim = j.nim
            WHERE mg.nip = '` + nipToCheck + `'
        `;
        console.log('3. Students examined by NIP', nipToCheck + ':', result.recordset.length);
        if (result.recordset.length > 0) {
            console.table(result.recordset);
        }
        
        await sql.close();
    } catch (err) {
        console.error('Error:', err.message);
    }
}

checkData();
