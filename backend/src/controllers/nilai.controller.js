const nilaiService = require('../services/nilai.service');
const { successResponse, paginatedResponse } = require('../utils/response');

function getClientIp(req) {
    return req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
}

class NilaiController {
    async getRekapNilai(req, res, next) {
        try {
            const jenisSidang = req.query.jenis_sidang || 'Sempro';
            const { data, meta } = await nilaiService.getRekapNilai({
                jenisSidang,
                search: req.query.q || '',
                prodi: req.query.prodi || '',
                angkatan: req.query.angkatan || '',
                status: req.query.status || '',
                dosen: req.query.dosen || '',
                page: req.query.page || 1,
                per_page: req.query.per_page || 10
            });
            return paginatedResponse(res, data, meta, `Daftar nilai ${jenisSidang} mahasiswa berhasil diambil`);
        } catch (err) {
            next(err);
        }
    }

    async updateStatusSidang(req, res, next) {
        try {
            const data = await nilaiService.updateStatusSidang({
                nim: req.params.nim,
                jenisSidang: req.body.jenis_sidang,
                keputusan: req.body.keputusan,
                actor: req.user,
                ip: getClientIp(req)
            });

            return successResponse(
                res,
                data,
                `Status sidang ${data.nama_mahasiswa} (${data.nim}) diperbarui menjadi "${data.status}".`
            );
        } catch (err) {
            next(err);
        }
    }

    async getInputNilaiList(req, res, next) {
        try {
            const { data, meta } = await nilaiService.getInputNilaiList({
                actor: req.user,
                filters: req.query
            });
            return paginatedResponse(res, data, meta, 'Daftar mahasiswa untuk input nilai berhasil diambil');
        } catch (err) {
            next(err);
        }
    }

    async saveNilai(req, res, next) {
        try {
            const data = await nilaiService.saveNilai({
                nim: req.params.nim,
                jenisSidang: req.body.jenis_sidang,
                nilai: req.body.nilai,
                actor: req.user,
                ip: getClientIp(req)
            });
            return successResponse(
                res,
                data,
                `Nilai ${data.jenis_nilai} untuk ${data.nama} (${data.nim}) berhasil disimpan: ${data.nilai.toFixed(2)}.`
            );
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new NilaiController();
