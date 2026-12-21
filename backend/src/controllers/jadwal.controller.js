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

const ipOf = (req) => req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
const ringkasJenis = (per) => Object.entries(per).map(([j, n]) => `${j} ${n}`).join(', ');

/** POST /jadwal/generate - PREVIEW semua jenis sidang (tidak disimpan). */
async function generate(req, res, next) {
  try {
    const data = await service.generate({ tanggalMulai: req.body.tanggalMulai });
    const msg = data.total_dijadwalkan + data.total_gagal === 0
      ? 'Tidak ada mahasiswa yang memenuhi syarat Sempro, Sidang TA, maupun SidangTA_Rekognisi (cek status berkas pendaftaran dan Status Sidang).'
      : `Preview selesai: ${data.total_dijadwalkan} terjadwal (${ringkasJenis(data.per_jenis)}), ${data.total_gagal} gagal. Belum disimpan.`;
    return successResponse(res, data, msg, 200);
  } catch (err) {
    next(err);
  }
}

/** POST /jadwal/simpan - simpan jadwal hasil Preview yang dikirim frontend. */
async function simpan(req, res, next) {
  try {
    const data = await service.simpan({ jadwal: req.body.jadwal, userEmail: req.user?.email || 'system', ip: ipOf(req) });
    let msg = `${data.total_disimpan} jadwal disimpan ke database (${ringkasJenis(data.per_jenis)}).`;
    if (data.total_ditolak) msg += ` ${data.total_ditolak} tidak disimpan karena data berubah sejak Preview; lihat alasannya.`;
    return successResponse(res, data, msg, 201);
  } catch (err) {
    next(err);
  }
}

async function arsipkan(req, res, next) {
  try {
    const jenisSidang = req.body?.jenis_sidang || null;
    const data = await service.arsipkan({ jenisSidang, userEmail: req.user?.email || 'system', ip: ipOf(req) });
    const label = jenisSidang ? `jadwal ${jenisSidang}` : 'jadwal (Sempro, Sidang TA, dan SidangTA_Rekognisi)';
    let msg = data.diarsipkan > 0
      ? `${data.diarsipkan} ${label} dihapus dari tampilan. Data tetap tersimpan di database sebagai arsip.`
      : `Tidak ada ${label} yang bisa dihapus dari tampilan.`;
    if (data.tersisa > 0) {
      msg += ` ${data.tersisa} jadwal tidak ikut dihapus karena sudah dinilai atau kelulusannya sudah diputuskan.`;
    }
    return successResponse(res, data, msg);
  } catch (err) {
    next(err);
  }
}

module.exports = { getJadwal, generate, simpan, arsipkan };
