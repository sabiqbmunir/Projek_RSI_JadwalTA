const topikSkripsiService = require('../services/topikSkripsi.service');
const { successResponse } = require('../utils/response');

class TopikSkripsiController {
    /**
     * GET /api/topik-skripsi/mahasiswa
     * Mendapatkan daftar mahasiswa beserta topik kepakaran mereka.
     */
    async getMahasiswaWithTopik(req, res, next) {
        try {
            const filters = {
                page: req.query.page,
                per_page: req.query.per_page,
                search: req.query.search
            };

            const result = await topikSkripsiService.getMahasiswaWithTopik(filters);

            return successResponse(res, 'Daftar mahasiswa berhasil diambil', result.data, {
                pagination: result.pagination
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * PUT /api/topik-skripsi/:nim
     * Update atau insert topik kepakaran mahasiswa.
     */
    async updateTopikSkripsi(req, res, next) {
        try {
            const { nim } = req.params;
            const { topik } = req.body;

            if (!topik || topik.trim() === '') {
                return res.status(400).json({
                    success: false,
                    message: 'Topik kepakaran harus dipilih',
                    errorCode: 'ERR-TOPIK-03'
                });
            }

            const result = await topikSkripsiService.updateTopikSkripsi(nim, topik.trim());

            const message = result.action === 'updated'
                ? 'Topik kepakaran berhasil diperbarui'
                : 'Topik kepakaran berhasil ditambahkan';

            return successResponse(res, message, result);
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/topik-skripsi/kepakaran
     * Mendapatkan daftar kepakaran yang tersedia.
     */
    async getAvailableKepakaran(req, res, next) {
        try {
            const kepakaran = topikSkripsiService.getAvailableKepakaran();
            return successResponse(res, 'Daftar kepakaran berhasil diambil', kepakaran);
        } catch (error) {
            next(error);
        }
    }

    /**
     * GET /api/topik-skripsi/:nim
     * Mendapatkan topik kepakaran mahasiswa berdasarkan NIM.
     */
    async getTopikByNim(req, res, next) {
        try {
            const { nim } = req.params;
            const topik = await topikSkripsiService.getTopikByNim(nim);

            if (!topik) {
                return res.status(404).json({
                    success: false,
                    message: 'Topik kepakaran belum diisi untuk mahasiswa ini',
                    errorCode: 'ERR-TOPIK-04'
                });
            }

            return successResponse(res, 'Topik kepakaran ditemukan', topik);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new TopikSkripsiController();
