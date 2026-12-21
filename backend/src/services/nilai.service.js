const nilaiRepository = require('../repositories/nilai.repository');
const authRepository = require('../repositories/auth.repository');
const { normalizeRole } = require('../middlewares/rbac.middleware');

const TAHAP_LABEL = { Sempro: 'Sempro', Semhas: 'Semhas', 'Sidang TA': 'Sidang Akhir', SidangTA_Rekognisi: 'Sidang Akhir Rekognisi' };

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
        if (result.outcome === 'NOT_REGISTERED') {
            const syaratBerkas = jenisSidang === 'SidangTA_Rekognisi'
                ? 'Berkas bukti rekognisi harus di-approve terlebih dahulu.'
                : 'Berkas pendaftaran dan Turnitin harus di-approve terlebih dahulu.';
            throw new AppError(
                `${result.nama} belum terdaftar ${TAHAP_LABEL[jenisSidang] || jenisSidang} ` +
                    `(status: "${result.previousStatus}"). ${syaratBerkas}`,
                409,
                'ERR-STATUS-NOT-ELIGIBLE'
            );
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

    /**
     * Daftar mahasiswa untuk dashboard Input Nilai.
     * - Dosen (Admin): selalu hanya mahasiswa yang diujinya (Jadwal + Menguji).
     * - Admin Divisi TA (SuperAdmin): default mahasiswa yang diujinya (jika akun terhubung ke NIP via Menjabat),
     *   atau semua mahasiswa yang sudah mendaftar sidang bila scope = 'semua' / akun tidak punya NIP.
     */
    async getInputNilaiList({ actor, filters = {} }) {
        const role = normalizeRole(actor?.role);
        const nip = actor?.nip ? String(actor.nip).trim() : '';

        if (role === 'Admin' && !nip) {
            throw new AppError('Akun dosen tidak memiliki NIP yang valid', 403, 'ERR-AUTH-03');
        }

        const scope = role === 'SuperAdmin' && (filters.scope === 'semua' || !nip) ? 'semua' : 'diuji';

        return await nilaiRepository.getInputNilaiList({
            jenisSidang: filters.jenis_sidang || 'Sempro',
            nip,
            scope,
            search: filters.q || '',
            status: filters.status || '',
            prodi: filters.prodi || '',
            angkatan: filters.angkatan || '',
            page: filters.page || 1,
            per_page: filters.per_page || 10
        });
    }

    async saveNilai({ nim, jenisSidang, nilai, actor, ip = '127.0.0.1' }) {
        const role = normalizeRole(actor?.role);
        const nip = actor?.nip ? String(actor.nip).trim() : '';
        if (!nip) {
            throw new AppError(
                'Akun Anda tidak terhubung dengan NIP dosen, sehingga tidak dapat menginput nilai.',
                403,
                'ERR-AUTH-03'
            );
        }

        const adminId = role === 'SuperAdmin' ? Number.parseInt(actor?.user_id, 10) : null;
        const result = await nilaiRepository.saveNilai({
            nim,
            jenisSidang,
            nilai,
            nip,
            adminId: Number.isInteger(adminId) ? adminId : null
        });

        const tahap = TAHAP_LABEL[jenisSidang] || jenisSidang;
        switch (result.outcome) {
            case 'MAHASISWA_NOT_FOUND':
                throw new AppError('Data mahasiswa tidak ditemukan', 404, 'ERR-DAT-01');
            case 'NOT_REGISTERED':
                throw new AppError(`${result.nama} belum terdaftar ${tahap}.`, 409, 'ERR-STATUS-NOT-ELIGIBLE');
            case 'LOCKED':
                throw new AppError(
                    `Nilai ${tahap} ${result.nama} sudah dikunci karena status sudah diputuskan ("${result.status}").`,
                    409,
                    'ERR-NILAI-LOCKED'
                );
            case 'NOT_PENGUJI':
                throw new AppError(
                    jenisSidang === 'Semhas'
                        ? `Anda tidak terdaftar sebagai pembimbing yang disetujui untuk ${result.nama}.`
                        : `Anda tidak terdaftar sebagai penguji ${tahap} untuk ${result.nama} pada tabel jadwal.`,
                    403,
                    'ERR-AUTH-03'
                );
            case 'NO_ADMIN':
                throw new AppError('Belum ada akun Admin Divisi TA di sistem untuk mencatat nilai.', 409, 'ERR-DAT-03');
            default:
                break;
        }

        await authRepository.logAudit(actor?.email || nip, 'NILAI_DIINPUT', ip, {
            nim,
            nama_mahasiswa: result.nama,
            nip,
            jenis_sidang: result.record.jenis_sidang,
            jenis_nilai: result.record.jenis_nilai,
            previous_nilai: result.record.previous_nilai,
            nilai: result.record.nilai
        });

        return result.record;
    }
}

module.exports = new NilaiService();
