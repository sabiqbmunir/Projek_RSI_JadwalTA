const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const adminRoutes = require('./admin.routes');
const userRoutes = require('./user.routes');
const bimbinganRoutes = require('./bimbingan.routes');
const pesanRoutes = require('./pesan.routes');
const jadwalRoutes = require('./jadwal.routes');
const dokumenRoutes = require('./dokumen.routes');
const nilaiRoutes = require('./nilai.routes');
const constraintRoutes = require('./constraint.routes');
const syncRoutes = require('./sync.routes');
const templateRoutes = require('./template.routes');
const topikSkripsiRoutes = require('./topikSkripsi.routes');
const sesiRoutes = require('./sesi.routes');
const jadwalRekognisiRoutes = require('./jadwalRekognisi.routes');
const perubahanJadwalRoutes = require('./perubahanJadwal.routes');
const pemakaianRuanganRoutes = require('./pemakaianRuangan.routes');

// Prefix /api/v1/
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/bimbingan', bimbinganRoutes);
router.use('/pesan', pesanRoutes);
router.use('/jadwal', jadwalRoutes);
router.use('/dokumen', dokumenRoutes);
router.use('/nilai', nilaiRoutes);
router.use('/constraint', constraintRoutes);
router.use('/sync', syncRoutes);
router.use('/templates', templateRoutes);
router.use('/topik-skripsi', topikSkripsiRoutes);
router.use('/sesi', sesiRoutes);
router.use('/jadwal-rekognisi', jadwalRekognisiRoutes);
router.use('/perubahan-jadwal', perubahanJadwalRoutes);
router.use('/pemakaian-ruangan', pemakaianRuanganRoutes);
router.use('/', userRoutes);

// Root health check endpoint
router.get('/health', (req, res) => {
    res.status(200).json({
        status: 'success',
        data: {
            service: 'Sistem Informasi Penjadwalan Tugas Akhir API',
            version: 'v1.0.0',
            timestamp: new Date().toISOString()
        },
        message: 'API Beroperasi dengan Normal',
        errors: []
    });
});

module.exports = router;
