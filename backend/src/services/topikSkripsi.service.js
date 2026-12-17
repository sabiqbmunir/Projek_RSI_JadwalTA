const topikSkripsiRepository = require('../repositories/topikSkripsi.repository');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

// Topik skripsi = salah satu kepakaran yang dikenal pembobotan Generate Jadwal.
// Satu sumber dengan utils/kepakaran.js (juga dipakai registrasi dosen), supaya topik
// mahasiswa selalu bisa dicocokkan dengan kepakaran dosen penguji.
const { DAFTAR_KEPAKARAN: ALLOWED_KEPAKARAN } = require('../utils/kepakaran');

class TopikSkripsiService {
    /**
     * Mendapatkan daftar mahasiswa beserta topik kepakaran mereka.
     * Untuk ditampilkan di dashboard dosen.
     * 
     * Jika dipanggil oleh DOSEN: hanya tampilkan mahasiswa bimbingan
     * Jika dipanggil oleh ADMIN/STAFF: tampilkan semua mahasiswa
     */
    async getMahasiswaWithTopik(filters) {
        const page = parseInt(filters.page) || 1;
        const per_page = parseInt(filters.per_page) || 15;
        const search = filters.search || '';
        const nip = filters.nip || null;
        const role = filters.role || null;

        const result = await topikSkripsiRepository.getMahasiswaWithTopik({
            page,
            per_page,
            search,
            nip,
            role
        });

        return {
            data: result.data,
            pagination: {
                page,
                per_page,
                total: result.total,
                total_pages: Math.ceil(result.total / per_page)
            }
        };
    }

    /**
     * Update atau insert topik kepakaran mahasiswa.
     * Hanya dosen yang bisa melakukan ini dari dashboard.
     */
    async updateTopikSkripsi(nim, topik, actor = null) {
        // Validasi topik harus dari daftar yang diperbolehkan
        if (!ALLOWED_KEPAKARAN.includes(topik)) {
            throw new AppError(
                `Kepakaran tidak valid. Pilihan yang tersedia: ${ALLOWED_KEPAKARAN.join(', ')}`,
                400,
                'ERR-TOPIK-01'
            );
        }

        // Validasi NIM tidak boleh kosong
        if (!nim || nim.trim() === '') {
            throw new AppError('NIM mahasiswa tidak boleh kosong', 400, 'ERR-TOPIK-02');
        }

        const cleanNim = nim.trim();
        if (!(await topikSkripsiRepository.mahasiswaExists(cleanNim))) {
            throw new AppError('Data mahasiswa tidak ditemukan', 404, 'ERR-DAT-01');
        }

        // Dosen hanya boleh mengubah topik mahasiswa bimbingannya sendiri
        const actorNip = actor?.role === 'Admin' && actor?.nip ? String(actor.nip).trim() : '';
        if (actorNip && !(await topikSkripsiRepository.isPembimbingDisetujui(actorNip, cleanNim))) {
            throw new AppError(
                'Anda hanya dapat mengubah topik kepakaran mahasiswa bimbingan Anda sendiri',
                403,
                'ERR-AUTH-03'
            );
        }

        const result = await topikSkripsiRepository.upsertTopikSkripsi(cleanNim, topik);
        return result;
    }

    /**
     * Mendapatkan daftar kepakaran yang tersedia.
     */
    async getAvailableKepakaran() {
        const jumlah = await topikSkripsiRepository.countDosenPerKepakaran();
        return ALLOWED_KEPAKARAN.map((kepakaran) => ({ kepakaran, jumlah_dosen: jumlah[kepakaran] || 0 }));
    }

    /**
     * Mendapatkan topik kepakaran mahasiswa berdasarkan NIM.
     */
    async getTopikByNim(nim) {
        if (!nim || nim.trim() === '') {
            throw new AppError('NIM mahasiswa tidak boleh kosong', 400, 'ERR-TOPIK-02');
        }

        const topik = await topikSkripsiRepository.getTopikByNim(nim);
        return topik;
    }
}

module.exports = new TopikSkripsiService();
