const userService = require('../services/user.service');
const { successResponse, paginatedResponse } = require('../utils/response');

class UserController {
    /**
     * GET /api/v1/dosen
     * Menampilkan daftar dosen beserta bidang kepakaran & jumlah bimbingan
     */
    async getDosenList(req, res, next) {
        try {
            const page = Math.max(1, parseInt(req.query.page || '1', 10));
            const per_page = Math.min(100, Math.max(1, parseInt(req.query.per_page || '15', 10)));
            const search = req.query.q || '';

            const { data, total } = await userService.getDosenList({ page, per_page, search });

            return paginatedResponse(res, data, {
                current_page: page,
                per_page: per_page,
                total: total,
                last_page: Math.ceil(total / per_page) || 1
            }, 'Daftar dosen berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/dosen/:nip/kepakaran
     * Menambahkan bidang kepakaran dosen (khusus SuperAdmin)
     */
    async addDosenKepakaran(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await userService.addDosenKepakaran({
                nip: req.params.nip,
                kepakaranList: req.body.kepakaran,
                actorEmail: req.user?.email,
                ip: clientIp
            });

            return successResponse(res, result.data, result.message, 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/v1/mahasiswa
     * Menampilkan daftar mahasiswa
     */
    async getMahasiswaList(req, res, next) {
        try {
            const page = Math.max(1, parseInt(req.query.page || '1', 10));
            const per_page = Math.min(100, Math.max(1, parseInt(req.query.per_page || '15', 10)));
            const search = req.query.q || '';

            const { data, total } = await userService.getMahasiswaList({ page, per_page, search });

            return paginatedResponse(res, data, {
                current_page: page,
                per_page: per_page,
                total: total,
                last_page: Math.ceil(total / per_page) || 1
            }, 'Daftar mahasiswa berhasil diambil');
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new UserController();
