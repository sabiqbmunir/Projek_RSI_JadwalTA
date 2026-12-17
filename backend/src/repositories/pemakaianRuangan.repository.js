/**
 * pemakaianRuangan.repository.js - tabel Pemakaian_Ruangan (migrasi 22).
 * Ruangan dianggap selalu kosong; yang disimpan hanya pemakaiannya (impor Google Sheets atau input admin).
 */
const { getPool, getSql } = require('../config/database');

const tgl = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d ? String(d).slice(0, 10) : null);
const jam = (t) => (t instanceof Date ? t.toISOString().slice(11, 16) : String(t || '').slice(0, 5));

async function permintaan(tx) {
  const sql = getSql();
  return tx ? new sql.Request(tx) : (await getPool()).request();
}

const bentuk = (r) => ({
  id_pemakaian: r.id_pemakaian,
  id_ruangan: r.id_ruangan,
  nama_ruangan: r.nama_ruangan,
  hari: r.hari || null,
  tanggal_mulai: tgl(r.tanggal_mulai),
  tanggal_akhir: tgl(r.tanggal_akhir),
  jam_mulai: jam(r.jam_mulai),
  jam_selesai: jam(r.jam_selesai),
  keterangan: r.keterangan || '',
  sumber: r.sumber,
});

const URUT_HARI = `CASE p.hari WHEN N'Senin' THEN 1 WHEN N'Selasa' THEN 2 WHEN N'Rabu' THEN 3 WHEN N'Kamis' THEN 4
                   WHEN N'Jumat' THEN 5 WHEN N'Sabtu' THEN 6 WHEN N'Minggu' THEN 7 ELSE 0 END`;

/**
 * Pemakaian yang mungkin berlaku pada rentang tanggal (mingguan yang masa berlakunya beririsan,
 * dan pemakaian per tanggal yang beririsan). Tanpa rentang: semua.
 */
async function list({ idRuangan = null, tanggalAwal = null, tanggalAkhir = null } = {}, tx = null) {
  const sql = getSql();
  const req = await permintaan(tx);
  const where = [];
  if (idRuangan) {
    req.input('ruang', sql.Int, idRuangan);
    where.push('p.id_ruangan = @ruang');
  }
  if (tanggalAkhir) {
    req.input('akhir', sql.VarChar(10), tanggalAkhir);
    where.push('(p.tanggal_mulai IS NULL OR p.tanggal_mulai <= CAST(@akhir AS DATE))');
  }
  if (tanggalAwal) {
    req.input('awal', sql.VarChar(10), tanggalAwal);
    where.push('(p.tanggal_akhir IS NULL OR p.tanggal_akhir >= CAST(@awal AS DATE))');
  }
  const res = await req.query(`
    SELECT p.*, r.nama_ruangan
    FROM dbo.Pemakaian_Ruangan p
    JOIN dbo.Ruangan r ON r.id_ruangan = p.id_ruangan
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY r.nama_ruangan, ${URUT_HARI}, p.tanggal_mulai, p.jam_mulai`);
  return res.recordset.map(bentuk);
}

async function findById(id) {
  const sql = getSql();
  const res = await (await permintaan()).input('id', sql.Int, id).query(`
    SELECT p.*, r.nama_ruangan FROM dbo.Pemakaian_Ruangan p
    JOIN dbo.Ruangan r ON r.id_ruangan = p.id_ruangan WHERE p.id_pemakaian = @id`);
  return res.recordset[0] ? bentuk(res.recordset[0]) : null;
}

async function ruanganAda(idRuangan) {
  const sql = getSql();
  const res = await (await permintaan()).input('id', sql.Int, idRuangan)
    .query('SELECT nama_ruangan FROM dbo.Ruangan WHERE id_ruangan = @id');
  return res.recordset[0] || null;
}

async function create({ idRuangan, hari = null, tanggalMulai = null, tanggalAkhir = null, jamMulai, jamSelesai, keterangan = null, sumber = 'Manual' }, tx = null) {
  const sql = getSql();
  const res = await (await permintaan(tx))
    .input('ruang', sql.Int, idRuangan)
    .input('hari', sql.NVarChar(10), hari)
    .input('mulai', sql.VarChar(10), tanggalMulai)
    .input('akhir', sql.VarChar(10), tanggalAkhir)
    .input('jm', sql.VarChar(5), jamMulai)
    .input('js', sql.VarChar(5), jamSelesai)
    .input('ket', sql.NVarChar(200), keterangan ? String(keterangan).slice(0, 200) : null)
    .input('sumber', sql.NVarChar(10), sumber)
    .query(`INSERT INTO dbo.Pemakaian_Ruangan (id_ruangan, hari, tanggal_mulai, tanggal_akhir, jam_mulai, jam_selesai, keterangan, sumber)
            OUTPUT INSERTED.id_pemakaian
            VALUES (@ruang, @hari, CAST(@mulai AS DATE), CAST(@akhir AS DATE), CAST(@jm AS TIME(0)), CAST(@js AS TIME(0)), @ket, @sumber)`);
  return res.recordset[0].id_pemakaian;
}

async function remove(id) {
  const sql = getSql();
  const res = await (await permintaan()).input('id', sql.Int, id).query('DELETE FROM dbo.Pemakaian_Ruangan WHERE id_pemakaian = @id');
  return res.rowsAffected[0] > 0;
}

/**
 * Impor Google Sheets dalam SATU transaksi: pemakaian bersumber 'Sheets' diganti seluruhnya,
 * pemakaian 'Manual' tidak disentuh. Ruangan baru dibuat bila buatRuangBaru.
 * @param {Array<{ruang, hari, jam_mulai, jam_akhir, keterangan}>} data
 * @param {string[]} namaRuanganSheet  semua nama ruangan di header sheet (agar ruangan tanpa pemakaian ikut terdaftar)
 */
async function gantiImporSheets(data, { buatRuangBaru = false, namaRuanganSheet = [] } = {}) {
  const transaksi = require('../utils/transaksi');
  const sql = getSql();
  return transaksi.jalankanTransaksi(async (tx) => {
    const namaUnik = [...new Set([...namaRuanganSheet, ...data.map((d) => d.ruang)])];
    const idPerNama = new Map();
    const ruangBaru = [];
    const ruangTidakCocok = [];
    for (const nama of namaUnik) {
      const ada = await new sql.Request(tx).input('nama', sql.NVarChar(100), nama)
        .query('SELECT TOP 1 id_ruangan FROM dbo.Ruangan WHERE nama_ruangan = @nama ORDER BY id_ruangan');
      if (ada.recordset[0]) {
        idPerNama.set(nama, ada.recordset[0].id_ruangan);
      } else if (buatRuangBaru) {
        const baru = await new sql.Request(tx).input('nama', sql.NVarChar(100), nama)
          .query('INSERT INTO dbo.Ruangan (nama_ruangan) OUTPUT INSERTED.id_ruangan VALUES (@nama)');
        idPerNama.set(nama, baru.recordset[0].id_ruangan);
        ruangBaru.push({ nama, id_ruangan: baru.recordset[0].id_ruangan });
      } else {
        ruangTidakCocok.push(nama);
      }
    }

    await new sql.Request(tx).query(`DELETE FROM dbo.Pemakaian_Ruangan WHERE sumber = N'Sheets'`);
    let dimasukkan = 0;
    for (const p of data) {
      const id = idPerNama.get(p.ruang);
      if (!id) continue;
      await create({ idRuangan: id, hari: p.hari, jamMulai: p.jam_mulai, jamSelesai: p.jam_akhir, keterangan: p.keterangan, sumber: 'Sheets' }, tx);
      dimasukkan++;
    }
    return { dimasukkan, ruangBaru, ruangTidakCocok };
  });
}

module.exports = { list, findById, ruanganAda, create, remove, gantiImporSheets };
