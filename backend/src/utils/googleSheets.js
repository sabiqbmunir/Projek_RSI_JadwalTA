/**
 * googleSheets.js - Utility untuk mengakses Google Sheets
 * 
 * Setup:
 * 1. Buat Service Account di Google Cloud Console
 * 2. Download credentials JSON
 * 3. Share Google Sheet dengan email service account
 * 4. npm install googleapis
 */

const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Path ke file credentials (akan dibuat di langkah setup)
const CREDENTIALS_PATH = path.join(__dirname, '../../config/google-credentials.json');

/**
 * Buat client Google Sheets dengan service account
 */
function createSheetsClient() {
  // Cek apakah file credentials ada
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error(
      `Google credentials tidak ditemukan di ${CREDENTIALS_PATH}. ` +
      `Silakan setup Google Service Account terlebih dahulu.`
    );
  }

  const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });

  return google.sheets({ version: 'v4', auth });
}

/**
 * Ambil data dari Google Sheets
 * @param {string} spreadsheetId - ID dari URL spreadsheet
 * @param {string} range - Range yang ingin diambil (contoh: 'Sheet1!A1:Z100')
 * @returns {Promise<Array>} - Array of rows
 */
async function ambilDataSheet(spreadsheetId, range = 'Sheet1') {
  const sheets = createSheetsClient();

  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
    });

    return response.data.values || [];
  } catch (error) {
    console.error('Error mengambil data dari Google Sheets:', error.message);
    const msg = String(error.message || '');
    if (/must not be an Office file/i.test(msg)) {
      throw new Error(
        'Gagal mengambil data dari Google Sheets: file yang dipakai adalah file Excel (.xlsx) di Google Drive, ' +
        'bukan Google Sheets. Buka file tersebut lalu pilih File > Simpan sebagai Google Spreadsheet, ' +
        'kemudian isi GOOGLE_SHEET_ID di backend/.env dengan ID spreadsheet hasil konversi.'
      );
    }
    if (/Unable to parse range/i.test(msg)) {
      throw new Error(
        `Gagal mengambil data dari Google Sheets: tab "${range}" tidak ditemukan. ` +
        'Sesuaikan GOOGLE_SHEET_RANGE di backend/.env dengan nama tab yang berisi jadwal ruangan.'
      );
    }
    throw new Error(`Gagal mengambil data dari Google Sheets: ${msg}`);
  }
}

/**
 * Helper untuk mengubah string ke format yang aman
 */
function str(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

/**
 * Daftar hari yang valid
 */
const HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

/**
 * Parse jam sesi dari rows
 * Format: mencari baris yang dimulai dengan "Waktu" dan kolom sesi
 */
function parseJamSesi(rows) {
  const jam = {
    reguler: {}, // Senin-Kamis
    jumat: {},   // Jumat
  };

  let mode = null; // 'reguler' atau 'jumat'
  
  for (const row of rows) {
    const col0 = str(row[0]).toLowerCase();
    
    // Deteksi header waktu
    if (col0 === 'waktu' || col0.includes('jam')) {
      // Cek apakah ini untuk Jumat atau reguler
      const headerText = row.join(' ').toLowerCase();
      mode = headerText.includes('jumat') ? 'jumat' : 'reguler';
      continue;
    }

    // Parse jam (format: "07:30 - 08:20" atau "07:30-08:20")
    if (mode && /^\d{1,2}[:\.]\d{2}/.test(col0)) {
      const sesiCol = str(row[1]);
      const sesiNum = parseInt(sesiCol, 10);
      
      if (!isNaN(sesiNum)) {
        // Parse jam mulai dan akhir
        const match = col0.match(/(\d{1,2}[:\.]\d{2})\s*[-–]\s*(\d{1,2}[:\.]\d{2})/);
        if (match) {
          jam[mode][sesiNum] = {
            mulai: match[1].replace('.', ':'),
            akhir: match[2].replace('.', ':'),
          };
        }
      }
    }
  }

  return jam;
}

/**
 * Hitung ruang kosong dari data sheet
 * Ruang dianggap KOSONG hanya jika selnya benar-benar kosong
 */
function hitungRuangKosong(rows) {
  const jam = parseJamSesi(rows);
  const hasil = [];
  let ruang = [];
  let baris = [];
  let hari = null;

  const flush = () => {
    for (const { idx, nama } of ruang) {
      for (const b of baris) {
        const tabel = b.hari.toLowerCase().startsWith('jum') ? jam.jumat : jam.reguler;
        const j = tabel[b.sesi];
        
        if (j && str(b.row[idx]) === '') {
          hasil.push({
            ruang: nama,
            hari: b.hari,
            sesi: b.sesi,
            jam_mulai: j.mulai,
            jam_akhir: j.akhir,
          });
        }
      }
    }
    baris = [];
  };

  for (const r of rows) {
    // Deteksi header ruangan
    if (str(r[0]).toLowerCase() === 'hari' && str(r[1]).toLowerCase() === 'sesi') {
      flush();
      ruang = [];
      
      // Ambil nama-nama ruangan dari kolom 2 dst
      for (let c = 2; c < r.length && str(r[c]); c++) {
        ruang.push({ idx: c, nama: str(r[c]) });
      }
      
      hari = null;
      continue;
    }

    // Deteksi hari
    const a = str(r[0]);
    if (HARI.includes(a.toLowerCase())) {
      hari = a;
    }

    // Deteksi sesi
    const sesi = str(r[1]);
    if (hari && /^\d+$/.test(sesi)) {
      baris.push({ hari, sesi: Number(sesi), row: r });
    }
  }

  flush();
  return hasil;
}

/**
 * Pemakaian ruangan dari sheet (migrasi 22): sel yang BERISI teks (mis. nama mata kuliah) = ruangan
 * dipakai pada hari & sesi itu. Sesi berurutan dengan isi sel yang sama digabung menjadi satu rentang jam.
 *
 * @returns {{pemakaian: Array<{ruang, hari, jam_mulai, jam_akhir, keterangan}>, peringatan: string[]}}
 */
const keMenitSheet = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

function hitungPemakaianRuangan(rows) {
  const jam = parseJamSesi(rows);
  const pemakaian = [];
  const peringatan = [];
  const hariTerlihat = new Set();
  const hariTerbaca = new Set();
  let ruang = [];
  let baris = [];
  let hari = null;

  const flush = () => {
    for (const { idx, nama } of ruang) {
      let aktif = null; // pemakaian yang sedang digabung
      const urut = [...baris].sort((a, b) => (a.hari === b.hari ? a.sesi - b.sesi : 0));
      for (const b of urut) {
        const tabel = b.hari.toLowerCase().startsWith('jum') ? jam.jumat : jam.reguler;
        const j = tabel[b.sesi];
        const isi = str(b.row[idx]);
        if (!j || isi === '') {
          aktif = null;
          continue;
        }
        // Digabung hanya bila sesi bersambung (jeda <= 10 menit, bukan melewati istirahat)
        const bersambung = aktif && keMenitSheet(j.mulai) - keMenitSheet(aktif.jam_akhir) <= 10;
        if (aktif && aktif.hari === b.hari && aktif.keterangan === isi && aktif.sesiAkhir === b.sesi - 1 && bersambung) {
          aktif.jam_akhir = j.akhir;
          aktif.sesiAkhir = b.sesi;
        } else {
          aktif = { ruang: nama, hari: b.hari, jam_mulai: j.mulai, jam_akhir: j.akhir, keterangan: isi, sesiAkhir: b.sesi };
          pemakaian.push(aktif);
        }
      }
    }
    baris = [];
  };

  for (const r of rows) {
    if (str(r[0]).toLowerCase() === 'hari' && str(r[1]).toLowerCase() === 'sesi') {
      flush();
      ruang = [];
      for (let c = 2; c < r.length; c++) if (str(r[c])) ruang.push({ idx: c, nama: str(r[c]) });
      hari = null;
      continue;
    }
    const a = str(r[0]);
    if (HARI.includes(a.toLowerCase())) {
      hari = a;
      hariTerlihat.add(a);
    }
    const sesi = str(r[1]);
    if (hari && /^\d+$/.test(sesi)) {
      baris.push({ hari, sesi: Number(sesi), row: r });
      hariTerbaca.add(hari);
    }
  }
  flush();

  for (const h of hariTerlihat) {
    if (!hariTerbaca.has(h)) {
      peringatan.push(`Blok hari ${h} di Google Sheets tidak punya nomor sesi, sehingga isinya tidak terbaca. Ruangan dianggap kosong pada hari ${h}.`);
    }
  }
  return { pemakaian: pemakaian.map(({ sesiAkhir, ...p }) => p), peringatan };
}

module.exports = {
  ambilDataSheet,
  hitungPemakaianRuangan,
  hitungRuangKosong,
  parseJamSesi,
  str,
  HARI,
};
