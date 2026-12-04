const userRepository = require('../repositories/user.repository');
const authRepository = require('../repositories/auth.repository');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

class UserService {
    async getDosenList({ page, per_page, search }) {
        return await userRepository.getDosenList({ page, per_page, search });
    }

    async getMahasiswaList({ page, per_page, search }) {
        return await userRepository.getMahasiswaList({ page, per_page, search });
    }

    /**
     * Menambahkan bidang kepakaran pada dosen dan mencatat aktivitas ke Log_audit.
     */
    async addDosenKepakaran({ nip, kepakaranList, actorEmail, ip = '127.0.0.1' }) {
        const result = await userRepository.addDosenKepakaran(nip, kepakaranList);

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Dosen pembimbing tidak ditemukan', 404, 'ERR-DAT-01');
        }

        if (result.added.length > 0) {
            await authRepository.logAudit(actorEmail || 'system', 'DOSEN_KEPAKARAN_ADDED', ip, {
                nip: result.dosen.nip,
                nama_dosen: result.dosen.nama,
                added: result.added,
                kepakaran: result.kepakaran_list
            });
        }

        const message =
            result.added.length > 0
                ? `Bidang kepakaran (${result.added.join(', ')}) berhasil ditambahkan ke ${result.dosen.nama}.`
                : `Bidang kepakaran yang dipilih sudah dimiliki oleh ${result.dosen.nama}.`;

        return {
            data: {
                nip: result.dosen.nip,
                nama: result.dosen.nama,
                added: result.added,
                kepakaran: result.kepakaran,
                kepakaran_list: result.kepakaran_list
            },
            message
        };
    }
}

module.exports = new UserService();
