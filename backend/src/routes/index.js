const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const { successResponse } = require('../utils/response');

// Root Welcome API
router.get('/', (req, res) => {
    return successResponse(res, {
        service: 'Sistem Informasi Penjadwalan Tugas Akhir API',
        version: 'v1.0.0',
        frontend_url: 'http://localhost:5173',
        status: 'Online & Connected to SQL Server (PenjadwalanTA)',
        features: [
            'Autentikasi Login (Mahasiswa & Dosen)',
            'Registrasi Akun Mahasiswa',
            'Registrasi Akun Dosen',
            'Dashboard Profil Mahasiswa'
        ]
    }, 'API Penjadwalan TA aktif. Silakan akses frontend di http://localhost:5173', 200);
});

// Health check endpoint
router.get('/health', (req, res) => {
    return successResponse(res, {
        service: 'Sistem Informasi Penjadwalan Tugas Akhir API',
        version: 'v1.0.0',
        database: 'Connected to PenjadwalanTA',
        timestamp: new Date().toISOString()
    }, 'API Beroperasi dengan Normal', 200);
});

// Prefix /auth
router.use('/auth', authRoutes);

module.exports = router;
