import api from './index';

/**
 * Mendapatkan daftar mahasiswa beserta topik kepakaran mereka.
 */
export async function getMahasiswaWithTopik({ page = 1, per_page = 15, search = '' } = {}) {
  const response = await api.get('/topik-skripsi/mahasiswa', {
    params: { page, per_page, search },
  });
  return response.data;
}

/**
 * Update atau insert topik kepakaran mahasiswa.
 */
export async function updateTopikSkripsi(nim, topik) {
  const response = await api.put(`/topik-skripsi/${nim}`, { topik });
  return response.data;
}

/**
 * Mendapatkan daftar kepakaran yang tersedia.
 */
export async function getAvailableKepakaran() {
  const response = await api.get('/topik-skripsi/kepakaran');
  return response.data;
}

/**
 * Mendapatkan topik kepakaran mahasiswa berdasarkan NIM.
 */
export async function getTopikByNim(nim) {
  const response = await api.get(`/topik-skripsi/${nim}`);
  return response.data;
}
