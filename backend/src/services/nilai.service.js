const nilaiRepository = require('../repositories/nilai.repository');
const authRepository = require('../repositories/auth.repository');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

class NilaiService {
    async getRekapNilai(filters = {}) {
        return await nilaiRepository.getRekapNilai(filters);
    }

    async updateStatusSidang({ nim, jenisSidang, keputusan, actor, ip = '127.0.0.1' }) {
        const result = await nilaiRepository.updateStatusSidang({ nim, jenisSidang, keputusan });

        if (result.outcome === 'MAHASISWA_NOT_FOUND') {
            throw new AppError('Data mahasiswa tidak ditemukan', 404, 'ERR-DAT-01');
        }

        await authRepository.logAudit(actor?.email || 'system', 'STATUS_SIDANG_UPDATED', ip, {
            nim,
            nama_mahasiswa: result.nama,
            jenis_sidang: jenisSidang,
            previous_status: result.previousStatus,
            status: result.record.status
        });

        return {
            ...result.record,
            nama_mahasiswa: result.nama
        };
    }
}

module.exports = new NilaiService();
