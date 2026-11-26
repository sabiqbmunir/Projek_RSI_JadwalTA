const pesanService = require('../services/pesan.service');
const { successResponse } = require('../utils/response');

class PesanController {
    async getMessages(req, res, next) {
        try {
            const result = await pesanService.getMessages(req.user);
            return successResponse(res, result, 'Daftar pesan berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async getContacts(req, res, next) {
        try {
            const list = await pesanService.getContacts(req.user);
            return successResponse(res, list, 'Daftar kontak email berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async sendMessage(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await pesanService.sendMessage({
                userPayload: req.user,
                penerimaEmail: req.body.penerima_email,
                header: req.body.header,
                isiPesan: req.body.isi_pesan,
                ip: clientIp
            });
            return successResponse(res, result.data, result.message, 201);
        } catch (err) {
            next(err);
        }
    }

    async markAsRead(req, res, next) {
        try {
            const data = await pesanService.markAsRead({
                userPayload: req.user,
                idPesan: req.params.id
            });
            return successResponse(res, data, 'Pesan ditandai sudah dibaca');
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new PesanController();
