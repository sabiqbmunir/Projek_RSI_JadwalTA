const nilaiService = require('../services/nilai.service');
const { successResponse, paginatedResponse } = require('../utils/response');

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
                statusBerkas: req.query.status_berkas || '',
                dosen: req.query.dosen || '',
                page: req.query.page || 1,
                per_page: req.query.per_page || 10
            });
            return paginatedResponse(
                res,
                data,
                meta,
                `Daftar nilai ${jenisSidang} mahasiswa berhasil diambil`
            );
        } catch (err) {
            next(err);
        }
    }

    async updateStatusSidang(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
            const data = await nilaiService.updateStatusSidang({
                nim: req.params.nim,
                jenisSidang: req.body.jenis_sidang,
                keputusan: req.body.keputusan,
                actor: req.user,
                ip: clientIp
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
}

module.exports = new NilaiController();
