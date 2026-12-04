const bimbinganRepository = require('../repositories/bimbingan.repository');
const authRepository = require('../repositories/auth.repository');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

class BimbinganService {
    async getMyBimbingan(nim) {
        if (!nim) {
            throw new AppError('NIM mahasiswa tidak ditemukan pada sesi login', 400, 'ERR-BIM-01');
        }
        return await bimbinganRepository.getByMahasiswa(nim);
    }

    async ajukanBimbingan({ nip, nim, email, ip = '127.0.0.1' }) {
        if (!nim) {
            throw new AppError('Hanya akun mahasiswa yang dapat mengajukan pembimbing', 403, 'ERR-BIM-02');
        }

        const result = await bimbinganRepository.ajukanBimbingan({ nip, nim });

        if (result.outcome === 'DOSEN_NOT_FOUND') {
            throw new AppError('Dosen pembimbing tidak ditemukan', 404, 'ERR-DAT-01');
        }
        if (result.outcome === 'MAHASISWA_NOT_FOUND') {
            throw new AppError('Data mahasiswa tidak ditemukan', 404, 'ERR-DAT-01');
        }
        if (result.outcome === 'ALREADY_EXISTS') {
            throw new AppError('Anda sudah mengajukan persetujuan kepada dosen ini', 409, 'ERR-BIM-03');
        }
        if (result.outcome === 'MAX_LIMIT_REACHED') {
            throw new AppError('Maksimal hanya dapat mengirimkan 2 pengajuan persetujuan bimbingan!', 400, 'ERR-BIM-04');
        }

        await authRepository.logAudit(email || nim, 'BIMBINGAN_REQUEST', ip, {
            nip,
            nim,
            status: result.assignedStatus
        });

        const isAutoApproved = String(result.assignedStatus || '').toLowerCase() === 'disetujui';
        const message = isAutoApproved
            ? `Pengajuan ke ${result.dosenNama} otomatis disetujui dan langsung masuk ke Daftar Mahasiswa Bimbingan (Tabel 1)!`
            : `Kuota otomatis Tabel 1 (10 mahasiswa) ${result.dosenNama} sudah penuh. Pengajuan masuk ke antrean (Tabel 2) menunggu persetujuan dosen.`;

        return {
            data: {
                nip,
                nim,
                status: String(result.assignedStatus || '').toLowerCase(),
                auto_approved: isAutoApproved,
                nama_dosen: result.dosenNama
            },
            message
        };
    }

    async getDosenBimbingan(nip) {
        if (!nip) {
            throw new AppError('NIP dosen tidak ditemukan pada sesi login', 400, 'ERR-BIM-05');
        }
        return await bimbinganRepository.getByDosen(nip);
    }

    async terimaBimbingan({ nip, nim, email, ip = '127.0.0.1' }) {
        if (!nip) {
            throw new AppError('NIP dosen tidak ditemukan pada sesi login', 400, 'ERR-BIM-05');
        }

        const result = await bimbinganRepository.terimaBimbingan({ nip, nim });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Permohonan bimbingan mahasiswa tidak ditemukan', 404, 'ERR-DAT-01');
        }
        if (result.outcome === 'ALREADY_APPROVED') {
            throw new AppError('Mahasiswa ini sudah disetujui dan berada di Tabel 1', 409, 'ERR-BIM-06');
        }

        await authRepository.logAudit(email || nip, 'BIMBINGAN_APPROVED', ip, { nip, nim });

        return {
            data: {
                nip,
                nim,
                status: 'disetujui',
                nama_mahasiswa: result.namaMahasiswa
            },
            message: `Persetujuan mahasiswa ${result.namaMahasiswa} berhasil diterima dan dimasukkan ke Tabel 1!`
        };
    }

    async batalkanBimbingan({ nip, nim, tanggal, alasan, email, ip = '127.0.0.1' }) {
        if (!nip) {
            throw new AppError('NIP dosen tidak ditemukan pada sesi login', 400, 'ERR-BIM-05');
        }

        const result = await bimbinganRepository.batalkanBimbingan({ nip, nim });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Mahasiswa bimbingan aktif pada Tabel 1 tidak ditemukan', 404, 'ERR-DAT-01');
        }

        await authRepository.logAudit(email || nip, 'BIMBINGAN_CANCELLED', ip, {
            nip,
            nim,
            tanggal,
            alasan
        });

        return {
            data: {
                nip,
                nim,
                tanggal,
                alasan,
                nama_mahasiswa: result.namaMahasiswa
            },
            message: `Pembatalan bimbingan mahasiswa ${result.namaMahasiswa} berhasil diproses.`
        };
    }
}

module.exports = new BimbinganService();
