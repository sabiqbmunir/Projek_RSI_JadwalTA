import { apiFetch } from './auth';

/**
 * Trigger manual sync dari Google Sheets ke database
 * @param {boolean} buatRuangBaru - Auto-create ruangan jika belum ada di database
 * @returns {Promise<Object>}
 */
export async function triggerGoogleSheetSync(buatRuangBaru = false) {
  return await apiFetch('/sync/google-sheets', {
    method: 'POST',
    body: JSON.stringify({ buatRuangBaru }),
  });
}

/**
 * Ambil status sync terakhir
 * @returns {Promise<Object>}
 */
export async function getStatusSync() {
  return await apiFetch('/sync/google-sheets/status', {
    method: 'GET',
  });
}
