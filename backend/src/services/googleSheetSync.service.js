/**
 * googleSheetSync.service.js - Service untuk sync data dari Google Sheets
 */
const { ambilDataSheet, hitungPemakaianRuangan, str } = require('../utils/googleSheets');
const pemakaianRepo = require('../repositories/pemakaianRuangan.repository');
const authRepository = require('../repositories/auth.repository');

// Config dari environment atau default.
// Default = spreadsheet Google Sheets asli "Jadwal Mahasiswa Sains Data 2026 Ganjil" (sama dengan tombol
// "Buka Google Sheets" di frontend), tab '2026Ganjil'. ID lama (1EYSnoXx...) adalah file Excel (.xlsx) di
// Drive sehingga ditolak Sheets API ("The document must not be an Office file").
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID || '1JEyZgtZVGgUaonEHGRR4MjQqnP0f9r5T-ogzdz76w4w';
const SHEET_RANGE = process.env.GOOGLE_SHEET_RANGE || '2026Ganjil'; // nama tab berisi tabel Hari | Sesi | ruangan

/**
 * Sync jadwal kosong ruangan dari Google Sheets ke database
 * @param {Object} options
 * @param {boolean} options.buatRuangBaru - Auto-create ruangan jika belum ada
 * @param {string} options.userEmail - Email user yang trigger sync
 * @param {string} options.ip - IP address user
 * @returns {Promise<Object>}
 */
async function syncJadwalKosongRuangan(options = {}) {
  const {
    buatRuangBaru = false,
    userEmail = 'system',
    ip = '127.0.0.1',
  } = options;

  try {
    // Step 1: Ambil data dari Google Sheets
    console.log('Mengambil data dari Google Sheets...');
    const rows = await ambilDataSheet(SPREADSHEET_ID, SHEET_RANGE);

    if (!rows || rows.length === 0) {
      throw new Error('Google Sheets kosong atau tidak dapat diakses');
    }

    console.log(`Berhasil mengambil ${rows.length} baris dari Google Sheets`);

    // Step 2: sel yang berisi (mata kuliah) = pemakaian ruangan (migrasi 22).
    // Ruangan dianggap kosong kecuali ada pemakaian; sel kosong tidak perlu disimpan.
    const { pemakaian, peringatan } = hitungPemakaianRuangan(rows);
    const namaRuanganSheet = [];
    for (const r of rows) {
      if (str(r[0]).toLowerCase() === 'hari' && str(r[1]).toLowerCase() === 'sesi') {
        for (let c = 2; c < r.length; c++) if (str(r[c])) namaRuanganSheet.push(str(r[c]));
      }
    }

    // Step 3: ganti pemakaian bersumber Sheets (pemakaian manual admin tidak disentuh)
    const result = await pemakaianRepo.gantiImporSheets(pemakaian, { buatRuangBaru, namaRuanganSheet });

    // Step 4: Log audit
    await authRepository.logAudit(
      userEmail,
      'SYNC_GOOGLE_SHEETS',
      ip,
      {
        total_slot: pemakaian.length,
        peringatan,
        dimasukkan: result.dimasukkan,
        ruang_tidak_cocok: result.ruangTidakCocok.length,
        ruang_baru: result.ruangBaru.length,
      }
    );

    return {
      success: true,
      message: `Berhasil mengimpor ${result.dimasukkan} pemakaian ruangan (jadwal kuliah) dari Google Sheets.`
        + (peringatan.length ? ` Perhatian: ${peringatan.join(' ')}` : ''),
      peringatan,
      ...result,
    };
  } catch (error) {
    console.error('Error saat sync Google Sheets:', error);

    // Log audit untuk error
    await authRepository.logAudit(
      userEmail,
      'SYNC_GOOGLE_SHEETS_ERROR',
      ip,
      { error: error.message }
    );

    throw error;
  }
}

/**
 * Get status sync terakhir (dari audit log)
 * @returns {Promise<Object>}
 */
async function getStatusSyncTerakhir() {
  const { getPool } = require('../config/database');
  const pool = await getPool();

  const result = await pool.request().query(`
    SELECT TOP 1
      log_id,
      user_email,
      jenis_aksi,
      new_values,
      waktu_dibuat
    FROM dbo.Log_audit
    WHERE jenis_aksi IN ('SYNC_GOOGLE_SHEETS', 'SYNC_GOOGLE_SHEETS_ERROR')
    ORDER BY waktu_dibuat DESC
  `);

  if (result.recordset.length === 0) {
    return {
      status: 'belum_pernah',
      message: 'Belum pernah sync dari Google Sheets',
    };
  }

  const log = result.recordset[0];
  const isError = log.jenis_aksi === 'SYNC_GOOGLE_SHEETS_ERROR';

  return {
    status: isError ? 'error' : 'success',
    waktu: log.waktu_dibuat,
    user: log.user_email,
    detail: log.new_values ? JSON.parse(log.new_values) : null,
  };
}

module.exports = {
  syncJadwalKosongRuangan,
  getStatusSyncTerakhir,
};
