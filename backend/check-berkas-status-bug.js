const sql = require(''mssql'');

const config = {
    server: ''172.22.118.235'',
    database: ''Penjadwalan Tugas Akhir'',
    user: ''sa'',
    password: ''BokepEnak_2026!'',
    port: 1433,
    options: {
        encrypt: false,
        trustServerCertificate: true
    }
};

async function checkData() {
    try {
        await sql.connect(config);
        
        console.log(''=== CHECKING DATABASE ===='');
        
        // Check Jadwal table
        let result = await sql.query``SELECT COUNT(*) AS total FROM Jadwal``;
        console.log(``\n1. Total records in Jadwal table: ${result.recordset[0].total}``);
        
        // Check Menguji table
        result = await sql.query``SELECT COUNT(*) AS total FROM Menguji``;
        console.log(``2. Total records in Menguji table: ${result.recordset[0].total}``);
        
        // Check sample data
        result = await sql.query``SELECT TOP 5 j.nim, j.jenis_sidang, j.tanggal, j.id_jadwal FROM Jadwal j ORDER BY j.tanggal DESC``;
        console.log(''\n3. Sample Jadwal data:'');
        console.table(result.recordset);
        
        result = await sql.query``SELECT TOP 5 mg.id_jadwal, mg.nip FROM Menguji mg``;
        console.log(''\n4. Sample Menguji data:'');
        console.table(result.recordset);
        
        // Check for specific NIP
        const nipToCheck = ''0909098088766'';
        result = await sql.query``
            SELECT DISTINCT j.nim, m.nama, j.jenis_sidang, j.tanggal
            FROM Jadwal j
            INNER JOIN Menguji mg ON mg.id_jadwal = j.id_jadwal
            INNER JOIN Mahasiswa m ON m.nim = j.nim
            WHERE mg.nip = ${nipToCheck}
        ``;
        console.log(``\n5. Students examined by NIP ${nipToCheck}:``)  console.table(result.recordset);
        
        await sql.close();
    } catch (err) {
        console.error(''Error:'', err);
    }
}

checkData();
