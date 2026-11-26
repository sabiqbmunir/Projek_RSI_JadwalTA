const bimbinganService = require('../services/bimbingan.service');
const { successResponse } = require('../utils/response');

class BimbinganController {
    async getMyBimbingan(req, res, next) {
        try {
            const list = await bimbinganService.getMyBimbingan(req.user.nim);
            return successResponse(res, list, 'Daftar pengajuan pembimbing berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async ajukanBimbingan(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await bimbinganService.ajukanBimbingan({
                nip: req.body.nip,
                nim: req.user.nim,
                email: req.user.email,
                ip: clientIp
            });
            return successResponse(res, result.data, result.message, 201);
        } catch (err) {
            next(err);
        }
    }

    async getDosenBimbingan(req, res, next) {
        try {
            const result = await bimbinganService.getDosenBimbingan(req.user.nip);
            return successResponse(res, result, 'Daftar mahasiswa bimbingan berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async terimaBimbingan(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await bimbinganService.terimaBimbingan({
                nip: req.user.nip,
                nim: req.params.nim,
                email: req.user.email,
                ip: clientIp
            });
            return successResponse(res, result.data, result.message);
        } catch (err) {
            next(err);
        }
    }

    async batalkanBimbingan(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await bimbinganService.batalkanBimbingan({
                nip: req.user.nip,
                nim: req.params.nim,
                tanggal: req.body.tanggal,
                alasan: req.body.alasan,
                email: req.user.email,
                ip: clientIp
            });
            return successResponse(res, result.data, result.message);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new BimbinganController();
