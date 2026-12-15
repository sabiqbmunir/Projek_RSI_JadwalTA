const dokumenService = require('../services/dokumen.service');
const { successResponse } = require('../utils/response');

class DokumenController {
    async listPendaftaran(req, res, next) {
        try {
            const list = await dokumenService.listDokumenPendaftaran({
                actor: req.user,
                filters: req.query
            });
            return successResponse(res, list, 'Daftar dokumen pendaftaran berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async uploadPendaftaran(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const data = await dokumenService.uploadDokumenPendaftaran({
                actor: req.user,
                file: req.file,
                jenisSidang: req.body.jenis_sidang,
                jenisDokumen: req.body.jenis_dokumen,
                ip: clientIp
            });
            return successResponse(res, data, 'Dokumen pendaftaran berhasil diunggah ke server', 201);
        } catch (err) {
            next(err);
        }
    }

    async downloadPendaftaranFile(req, res, next) {
        try {
            const payload = await dokumenService.getDokumenPendaftaranFile({
                idDokumen: req.params.id,
                jenisSidang: req.query.jenis_sidang,
                actor: req.user,
                mode: req.query.mode
            });

            res.setHeader('Content-Type', payload.contentType);
            res.setHeader('Content-Disposition', payload.contentDisposition);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'private, no-store');
            return res.sendFile(payload.absolutePath);
        } catch (err) {
            next(err);
        }
    }

    async deletePendaftaran(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await dokumenService.deleteDokumenPendaftaran({
                idDokumen: req.params.id,
                jenisSidang: req.query.jenis_sidang,
                actor: req.user,
                ip: clientIp
            });
            return successResponse(res, result, 'Dokumen pendaftaran berhasil dihapus');
        } catch (err) {
            next(err);
        }
    }

    async listRekognisi(req, res, next) {
        try {
            const list = await dokumenService.listRekognisi({
                actor: req.user,
                filters: req.query
            });
            return successResponse(res, list, 'Daftar dokumen rekognisi berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async uploadRekognisi(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const data = await dokumenService.uploadRekognisi({
                actor: req.user,
                file: req.file,
                ip: clientIp
            });
            return successResponse(res, data, 'Dokumen rekognisi berhasil diunggah ke server', 201);
        } catch (err) {
            next(err);
        }
    }

    async downloadRekognisiFile(req, res, next) {
        try {
            const payload = await dokumenService.getRekognisiFile({
                idRekognisi: req.params.id,
                actor: req.user,
                mode: req.query.mode
            });

            res.setHeader('Content-Type', payload.contentType);
            res.setHeader('Content-Disposition', payload.contentDisposition);
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'private, no-store');
            return res.sendFile(payload.absolutePath);
        } catch (err) {
            next(err);
        }
    }

    async deleteRekognisi(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const result = await dokumenService.deleteRekognisi({
                idRekognisi: req.params.id,
                actor: req.user,
                ip: clientIp
            });
            return successResponse(res, result, 'Dokumen rekognisi berhasil dihapus');
        } catch (err) {
            next(err);
        }
    }

    async updateDokumenPendaftaranStatus(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const data = await dokumenService.updateDokumenPendaftaranStatus({
                idDokumen: req.params.id,
                jenisSidang: req.resolvedJenisSidang,
                status: req.body.status,
                actor: req.user,
                ip: clientIp
            });
            return successResponse(
                res,
                data,
                `Status dokumen "${data.jenis_dokumen}" (${data.nim} · ${data.jenis_sidang}) diperbarui menjadi "${data.status}" (Status berkas induk: "${data.status_berkas}").`
            );
        } catch (err) {
            next(err);
        }
    }

    async updateRekognisiStatus(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const data = await dokumenService.updateRekognisiStatus({
                idRekognisi: req.params.id,
                status: req.body.status,
                actor: req.user,
                ip: clientIp
            });
            return successResponse(
                res,
                data,
                `Status dokumen rekognisi ${data.nim} (${data.nama_file}) diperbarui menjadi "${data.status}".`
            );
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new DokumenController();
