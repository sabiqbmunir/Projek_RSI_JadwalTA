const service = require('../services/jadwalRekognisi.service');
const { successResponse } = require('../utils/response');

const ipOf = (req) => req.ip || '127.0.0.1';

const tangani = (fn) => async (req, res, next) => {
    try {
        await fn(req, res);
    } catch (err) {
        next(err);
    }
};

module.exports = {
    list: tangani(async (req, res) => {
        successResponse(res, await service.list(req.user), 'Daftar jadwal rekognisi berhasil diambil');
    }),
    create: tangani(async (req, res) => {
        const data = await service.create(req.body, req.user, ipOf(req));
        successResponse(res, data, `${data.nama_dosen} ditugaskan menilai rekognisi ${data.nama_mahasiswa}`, 201);
    }),
    update: tangani(async (req, res) => {
        const data = await service.update(req.params.id, req.body, req.user, ipOf(req));
        successResponse(res, data, 'Jadwal rekognisi berhasil diperbarui');
    }),
    remove: tangani(async (req, res) => {
        await service.remove(req.params.id, req.user, ipOf(req));
        successResponse(res, null, 'Jadwal rekognisi berhasil dihapus');
    }),
    nilai: tangani(async (req, res) => {
        const data = await service.nilai(req.params.id, req.body, req.user, ipOf(req));
        successResponse(res, data, 'Penilaian rekognisi berhasil disimpan');
    })
};
