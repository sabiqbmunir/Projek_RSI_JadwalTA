const service = require('../services/perubahanJadwal.service');
const { successResponse } = require('../utils/response');

const ipOf = (req) => req.ip || '127.0.0.1';

const tangani = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

const denganPeringatan = (pesan, peringatan = []) =>
  peringatan.length ? `${pesan} Perhatian: ${peringatan.join(' ')}` : pesan;

module.exports = {
  list: tangani(async (req, res) => {
    successResponse(res, await service.daftarPengajuan(req.user), 'Daftar pengajuan perubahan jadwal berhasil diambil');
  }),
  ajukan: tangani(async (req, res) => {
    const data = await service.ajukan(req.user, req.body, ipOf(req));
    successResponse(res, data, 'Pengajuan terkirim ke Admin TA. Jadwal lama tetap berlaku sampai pengajuan diputuskan.', 201);
  }),
  tarik: tangani(async (req, res) => {
    successResponse(res, await service.tarik(req.user, req.params.id, ipOf(req)), 'Pengajuan berhasil ditarik');
  }),
  setujui: tangani(async (req, res) => {
    const data = await service.setujui(req.user, req.params.id, req.body, ipOf(req));
    successResponse(res, data, denganPeringatan(`Pengajuan disetujui: ${data.ringkasan}.`, data.peringatan));
  }),
  tolak: tangani(async (req, res) => {
    const data = await service.tolak(req.user, req.params.id, req.body, ipOf(req));
    successResponse(res, data, 'Pengajuan ditolak dan dosen pengaju sudah diberi tahu. Jadwal tetap seperti semula.');
  }),
  ubah: tangani(async (req, res) => {
    const data = await service.ubahJadwal(req.user, req.params.id, req.body, ipOf(req));
    successResponse(res, data, denganPeringatan(`${data.ringkasan}.`, data.peringatan));
  }),
  batal: tangani(async (req, res) => {
    const data = await service.batalkanJadwal(req.user, req.params.id, req.body, ipOf(req));
    successResponse(res, data, `${data.ringkasan}. Mahasiswa bisa dijadwalkan ulang lewat Generate Jadwal.`);
  }),
  cek: tangani(async (req, res) => {
    const data = await service.cekPerubahan(req.params.id, req.body);
    const pesan = data.bentrok.length ? 'Ada bentrok: perubahan ini akan ditolak.' : 'Tidak ada bentrok.';
    successResponse(res, data, pesan);
  }),
  ruangan: tangani(async (req, res) => {
    successResponse(res, await service.daftarRuangan(), 'Daftar ruangan berhasil diambil');
  }),
};
