const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const TOKEN_KEY = 'penjadwalan_token';
const USER_KEY = 'penjadwalan_user';

export const tokenStorage = {
    getToken: () => localStorage.getItem(TOKEN_KEY),
    setToken: (token) => localStorage.setItem(TOKEN_KEY, token),
    removeToken: () => localStorage.removeItem(TOKEN_KEY),

    getUser: () => {
        const u = localStorage.getItem(USER_KEY);
        try {
            return u ? JSON.parse(u) : null;
        } catch {
            return null;
        }
    },
    setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
    removeUser: () => localStorage.removeItem(USER_KEY),

    clear: () => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    }
};

/**
 * Universal API Fetch wrapper yang mematuhi format envelope JSON standar
 */
export async function apiFetch(endpoint, options = {}) {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers = {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers
    };

    const token = tokenStorage.getToken();
    if (token && !headers.Authorization) {
        headers.Authorization = `Bearer ${token}`;
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers
        });

        const json = await response.json().catch(() => null);

        if (!response.ok) {
            // 502/503/504 tanpa body JSON = backend tidak menjawab (mati atau sedang restart), bukan penolakan server
            const tidakTerjangkau = !json && [502, 503, 504].includes(response.status);
            const errorMessage = json?.message || (tidakTerjangkau
                ? 'Server backend tidak menjawab (mungkin sedang dimuat ulang). Tunggu beberapa detik lalu coba lagi.'
                : `Permintaan gagal dengan status ${response.status}`);
            const err = new Error(errorMessage);
            err.status = response.status;
            err.errorCode = json?.error_code;
            err.errors = json?.errors || [];
            throw err;
        }

        return json;
    } catch (error) {
        if (!error.status) {
            error.message = 'Gagal terhubung ke server backend. Pastikan server aktif di port 3000.';
        }
        throw error;
    }
}

export const authApi = {
    async login(email, password) {
        const res = await apiFetch('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: email.trim(), password })
        });

        if (res.data?.token) {
            tokenStorage.setToken(res.data.token);
            tokenStorage.setUser(res.data.user);
        }

        return res;
    },

    async registerMahasiswa(data) {
        return await apiFetch('/auth/register/mahasiswa', {
            method: 'POST',
            body: JSON.stringify({
                nim: data.nim?.trim(),
                nama: data.nama?.trim(),
                email: data.email?.trim(),
                password: data.password,
                prodi: data.prodi?.trim(),
                tahun_masuk: parseInt(data.tahun || data.tahun_masuk, 10),
                judul: data.judul?.trim()
            })
        });
    },

    async registerDosen(data) {
        return await apiFetch('/auth/register/dosen', {
            method: 'POST',
            body: JSON.stringify({
                nip: data.nip?.trim(),
                nama: data.nama?.trim(),
                email: data.email?.trim(),
                password: data.password,
                kepakaran: data.kepakaran?.trim()
            })
        });
    },

    async getProfile() {
        return await apiFetch('/auth/me', {
            method: 'GET'
        });
    },

    async logout() {
        try {
            await apiFetch('/auth/logout', { method: 'POST' });
        } finally {
            tokenStorage.clear();
        }
    },

    async getAuditLogs(pageOrOptions = 1, per_page = 15) {
        const opts =
            typeof pageOrOptions === 'object' && pageOrOptions !== null
                ? pageOrOptions
                : { page: pageOrOptions, per_page };

        const params = new URLSearchParams();
        params.set('page', String(opts.page || 1));
        params.set('per_page', String(opts.per_page || 15));
        if (opts.email) params.set('email', opts.email);
        if (opts.aksi) params.set('aksi', opts.aksi);
        if (opts.target) params.set('target', opts.target);
        if (opts.start_date) params.set('start_date', opts.start_date);
        if (opts.end_date) params.set('end_date', opts.end_date);

        return await apiFetch(`/admin/audit-logs?${params.toString()}`, {
            method: 'GET'
        });
    },

    async getDosenList(page = 1, per_page = 15) {
        return await apiFetch(`/dosen?page=${page}&per_page=${per_page}`, {
            method: 'GET'
        });
    },

    async addDosenKepakaran(nip, kepakaran) {
        return await apiFetch(`/dosen/${encodeURIComponent(nip)}/kepakaran`, {
            method: 'POST',
            body: JSON.stringify({ kepakaran })
        });
    },

    async getMahasiswaList(page = 1, per_page = 15) {
        return await apiFetch(`/mahasiswa?page=${page}&per_page=${per_page}`, {
            method: 'GET'
        });
    },

    async getMyBimbingan() {
        return await apiFetch('/bimbingan/saya', {
            method: 'GET'
        });
    },

    async ajukanBimbingan(nip) {
        return await apiFetch('/bimbingan/ajukan', {
            method: 'POST',
            body: JSON.stringify({ nip })
        });
    },

    async getDosenBimbingan() {
        return await apiFetch('/bimbingan/dosen', {
            method: 'GET'
        });
    },

    async terimaBimbingan(nim) {
        return await apiFetch(`/bimbingan/dosen/${encodeURIComponent(nim)}/terima`, {
            method: 'PATCH'
        });
    },

    async batalkanBimbingan(nim, { tanggal, alasan }) {
        return await apiFetch(`/bimbingan/dosen/${encodeURIComponent(nim)}/batal`, {
            method: 'POST',
            body: JSON.stringify({ tanggal, alasan })
        });
    },

    async getMessages() {
        return await apiFetch('/pesan', {
            method: 'GET'
        });
    },

    async getMessageContacts() {
        return await apiFetch('/pesan/kontak', {
            method: 'GET'
        });
    },

    async sendMessage({ penerima_email, header, isi_pesan }) {
        return await apiFetch('/pesan', {
            method: 'POST',
            body: JSON.stringify({ penerima_email, header, isi_pesan })
        });
    },

    async markMessageAsRead(idPesan) {
        return await apiFetch(`/pesan/${encodeURIComponent(idPesan)}/baca`, {
            method: 'PATCH'
        });
    },

    async forgotPassword(email) {
        return await apiFetch('/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email: email.trim() })
        });
    },

    async verifyResetToken(token) {
        return await apiFetch(`/auth/reset-password/verify?token=${encodeURIComponent(token)}`, {
            method: 'GET'
        });
    },

    async completeResetPassword({ token, password }) {
        return await apiFetch('/auth/reset-password/complete', {
            method: 'POST',
            body: JSON.stringify({ token, password })
        });
    },

    async getJadwalList({ jenis_sidang = '', mine = false } = {}) {
        const params = new URLSearchParams();
        if (jenis_sidang) params.set('jenis_sidang', jenis_sidang);
        if (mine) params.set('mine', '1');
        const qs = params.toString();
        return await apiFetch(`/jadwal${qs ? `?${qs}` : ''}`, {
            method: 'GET'
        });
    },

    async generateJadwal(payload) {
        return await apiFetch('/jadwal/generate', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
    },

    /** Simpan jadwal hasil Preview Generate Jadwal (backend memeriksa ulang setiap baris). */
    async simpanJadwalGenerate(jadwal) {
        return await apiFetch('/jadwal/simpan', {
            method: 'POST',
            body: JSON.stringify({ jadwal })
        });
    },

    /** "Hapus hasil generate": tanpa jenis = Sempro, Semhas, dan Sidang TA sekaligus. Data tetap di database. */
    async arsipkanJadwal(jenis_sidang = null) {
        return await apiFetch('/jadwal/arsip', {
            method: 'POST',
            body: JSON.stringify(jenis_sidang ? { jenis_sidang } : {})
        });
    },

    async getDokumenPendaftaranList({ jenis_sidang = '', jenis_dokumen = '', nim = '' } = {}) {
        const params = new URLSearchParams();
        if (jenis_sidang) params.set('jenis_sidang', jenis_sidang);
        if (jenis_dokumen) params.set('jenis_dokumen', jenis_dokumen);
        if (nim) params.set('nim', nim);
        const qs = params.toString();
        return await apiFetch(`/dokumen/pendaftaran${qs ? `?${qs}` : ''}`, {
            method: 'GET'
        });
    },

    async uploadDokumenPendaftaran({ file, jenis_sidang, jenis_dokumen }) {
        const formData = new FormData();
        formData.append('jenis_sidang', jenis_sidang);
        formData.append('jenis_dokumen', jenis_dokumen);
        formData.append('file', file);
        return await apiFetch('/dokumen/pendaftaran', {
            method: 'POST',
            body: formData
        });
    },

    async deleteDokumenPendaftaran(idDokumen, jenisSidang) {
        const params = new URLSearchParams();
        if (jenisSidang) params.set('jenis_sidang', jenisSidang);
        const qs = params.toString();
        return await apiFetch(`/dokumen/pendaftaran/${encodeURIComponent(idDokumen)}${qs ? `?${qs}` : ''}`, {
            method: 'DELETE'
        });
    },

    async updateDokumenPendaftaranStatus(idDokumen, status, jenisSidang) {
        return await apiFetch(`/dokumen/pendaftaran/${encodeURIComponent(idDokumen)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status, jenis_sidang: jenisSidang })
        });
    },

    async getDokumenRekognisiList({ nim = '' } = {}) {
        const params = new URLSearchParams();
        if (nim) params.set('nim', nim);
        const qs = params.toString();
        return await apiFetch(`/dokumen/rekognisi${qs ? `?${qs}` : ''}`, {
            method: 'GET'
        });
    },

    async uploadDokumenRekognisi({ file }) {
        const formData = new FormData();
        formData.append('file', file);
        return await apiFetch('/dokumen/rekognisi', {
            method: 'POST',
            body: formData
        });
    },

    async deleteDokumenRekognisi(idRekognisi) {
        return await apiFetch(`/dokumen/rekognisi/${encodeURIComponent(idRekognisi)}`, {
            method: 'DELETE'
        });
    },

    async updateRekognisiStatus(idRekognisi, status) {
        return await apiFetch(`/dokumen/rekognisi/${encodeURIComponent(idRekognisi)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
        });
    },

    async fetchDokumenFileBlob(kind, id, mode = 'download', jenisSidang = '') {
        const safeKind = kind === 'rekognisi' ? 'rekognisi' : 'pendaftaran';
        const params = new URLSearchParams();
        params.set('mode', mode);
        if (safeKind === 'pendaftaran' && jenisSidang) {
            params.set('jenis_sidang', jenisSidang);
        }
        const url = `${API_BASE_URL}/dokumen/${safeKind}/${encodeURIComponent(id)}/file?${params.toString()}`;
        const headers = {};
        const token = tokenStorage.getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(url, { method: 'GET', headers });
        if (!response.ok) {
            const json = await response.json().catch(() => null);
            const err = new Error(json?.message || `Gagal mengunduh file (status ${response.status})`);
            err.status = response.status;
            throw err;
        }

        const blob = await response.blob();
        return {
            blob,
            contentType: response.headers.get('Content-Type') || blob.type || 'application/octet-stream'
        };
    },

    async getRekapNilaiList({
        jenis_sidang = 'Sempro',
        q = '',
        prodi = '',
        angkatan = '',
        status = '',
        status_berkas = '',
        dosen = '',
        page = 1,
        per_page = 10
    } = {}) {
        const params = new URLSearchParams();
        if (jenis_sidang) params.set('jenis_sidang', jenis_sidang);
        params.set('page', String(page || 1));
        params.set('per_page', String(per_page || 10));
        if (q) params.set('q', q);
        if (prodi) params.set('prodi', prodi);
        if (angkatan) params.set('angkatan', angkatan);
        if (status) params.set('status', status);
        if (status_berkas) params.set('status_berkas', status_berkas);
        if (dosen) params.set('dosen', dosen);
        return await apiFetch(`/nilai/rekap?${params.toString()}`, {
            method: 'GET'
        });
    },

    async getInputNilaiList({
        jenis_sidang = 'Sempro',
        scope = '',
        q = '',
        status = '',
        prodi = '',
        angkatan = '',
        page = 1,
        per_page = 10
    } = {}) {
        const params = new URLSearchParams();
        if (jenis_sidang) params.set('jenis_sidang', jenis_sidang);
        if (scope) params.set('scope', scope);
        params.set('page', String(page || 1));
        params.set('per_page', String(per_page || 10));
        if (q) params.set('q', q);
        if (status) params.set('status', status);
        if (prodi) params.set('prodi', prodi);
        if (angkatan) params.set('angkatan', angkatan);
        return await apiFetch(`/nilai/input?${params.toString()}`, {
            method: 'GET'
        });
    },

    async saveNilai(nim, { jenis_sidang, nilai }) {
        return await apiFetch(`/nilai/${encodeURIComponent(nim)}/input`, {
            method: 'PUT',
            body: JSON.stringify({ jenis_sidang, nilai })
        });
    },

    async updateStatusSidang(nim, { jenis_sidang, keputusan }) {
        return await apiFetch(`/nilai/${encodeURIComponent(nim)}/status-sidang`, {
            method: 'PATCH',
            body: JSON.stringify({ jenis_sidang, keputusan })
        });
    },

    // ===== CONSTRAINT JADWAL DOSEN =====
    async getSesi() {
        return await apiFetch('/sesi', { method: 'GET' });
    },

    async getConstraintList({ nip = '', tanggal_mulai = '', tanggal_akhir = '' } = {}) {
        const params = new URLSearchParams();
        if (nip) params.set('nip', nip);
        if (tanggal_mulai) params.set('tanggal_mulai', tanggal_mulai);
        if (tanggal_akhir) params.set('tanggal_akhir', tanggal_akhir);
        const qs = params.toString();
        return await apiFetch(`/constraint${qs ? `?${qs}` : ''}`, {
            method: 'GET'
        });
    },

    /** Catat halangan dosen: { nip, tanggal_mulai, tanggal_akhir, seharian, sesiIds, alasan } */
    async createConstraint(data) {
        return await apiFetch('/constraint', {
            method: 'POST',
            body: JSON.stringify(data)
        });
    },

    /** Hapus satu halangan dosen. */
    async deleteConstraint(idHalangan) {
        return await apiFetch(`/constraint/${encodeURIComponent(idHalangan)}`, {
            method: 'DELETE'
        });
    }
};
