import { apiFetch } from './auth';

/**
 * Mendapatkan daftar mahasiswa beserta topik kepakaran mereka.
 */
export async function getMahasiswaWithTopik({ page = 1, per_page = 15, search = '' } = {}) {
  const params = new URLSearchParams({ page, per_page, search });
  return await apiFetch(`/topik-skripsi/mahasiswa?${params}`);
}

/**
 * Update atau insert topik kepakaran mahasiswa.
 */
export async function updateTopikSkripsi(nim, topik) {
  return await apiFetch(`/topik-skripsi/${nim}`, {
    method: 'PUT',
    body: JSON.stringify({ topik }),
  });
}

/**
 * Mendapatkan daftar kepakaran yang tersedia.
 */
export async function getAvailableKepakaran() {
  return await apiFetch('/topik-skripsi/kepakaran');
}

/**
 * Mendapatkan topik kepakaran mahasiswa berdasarkan NIM.
 */
export async function getTopikByNim(nim) {
  return await apiFetch(`/topik-skripsi/${nim}`);
}
