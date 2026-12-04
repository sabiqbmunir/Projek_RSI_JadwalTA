const service = require('../services/jadwal.service');
const { successResponse } = require('../utils/response');

async function getJadwal(req, res, next) {
  try {
    const jenisSidang = req.query.jenis_sidang || null;
    const mine = req.query.mine === '1' || req.query.mine === 'true';

    const filters = { jenisSidang };
    if (mine && req.user) {
      if (req.user.user_type === 'dosen' && req.user.nip) {
        filters.nip = req.user.nip;
      } else if (req.user.user_type === 'mahasiswa' && req.user.nim) {
        filters.nim = req.user.nim;
      }
    }

    const list = await service.getJadwalList(filters);
    return successResponse(res, list, 'Daftar jadwal berhasil diambil');
  } catch (err) {
    next(err);
  }
}

async function generate(req, res, next) {
  try {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const data = await service.generate({
      ...(req.body || {}),
      userEmail: req.user?.email || 'system',
      ip: clientIp,
    });

    const msg = data.dryRun
      ? `Simulasi penjadwalan selesai: ${data.total_dijadwalkan} terjadwal, ${data.total_gagal} gagal.`
      : `Penjadwalan otomatis selesai: ${data.total_dijadwalkan} jadwal disimpan ke database, ${data.total_gagal} gagal.`;

    return successResponse(res, data, msg, 200);
  } catch (err) {
    next(err);
  }
}

module.exports = { getJadwal, generate };
