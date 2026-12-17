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
                search: req.query.search,
                // Dosen (Admin) dibatasi ke mahasiswa bimbingannya; Admin Divisi TA (SuperAdmin) melihat semua
                nip: req.user?.role === 'Admin' ? req.user?.nip || null : null,
                role: req.user?.role || null  // Role user dari JWT token
            };

            const result = await topikSkripsiService.getMahasiswaWithTopik(filters);

            // successResponse(res, data, message, statusCode)
            return res.status(200).json({
                status: 'success',
                data: result.data,
                pagination: result.pagination,
                message: 'Daftar mahasiswa berhasil diambil',
                errors: []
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

            if (typeof topik !== 'string' || topik.trim() === '') {
                return res.status(400).json({
                    status: 'error',
                    data: null,
                    message: 'Topik kepakaran harus dipilih',
                    errors: [],
                    error_code: 'ERR-TOPIK-03'
                });
            }

            const result = await topikSkripsiService.updateTopikSkripsi(nim, topik.trim(), req.user);

            const message = result.action === 'updated'
                ? 'Topik kepakaran berhasil diperbarui'
                : 'Topik kepakaran berhasil ditambahkan';

            return successResponse(res, result, message);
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
            const kepakaran = await topikSkripsiService.getAvailableKepakaran();
            return successResponse(res, kepakaran, 'Daftar kepakaran berhasil diambil');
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
                    status: 'error',
                    data: null,
                    message: 'Topik kepakaran belum diisi untuk mahasiswa ini',
                    errors: [],
                    error_code: 'ERR-TOPIK-04'
                });
            }

            return successResponse(res, topik, 'Topik kepakaran ditemukan');
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new TopikSkripsiController();
