const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const swaggerUi = require('swagger-ui-express');
const cron = require('node-cron');

dotenv.config();

const { getPool } = require('./src/config/database');
const swaggerSpec = require('./src/config/swagger');
const routes = require('./src/routes');
const jadwalRoutes = require('./src/routes/jadwal.routes');
const { errorHandler } = require('./src/middlewares/error.middleware');
const { errorResponse } = require('./src/utils/response');
const { ensureUploadDirectories } = require('./src/utils/fileStorage');
const googleSheetSyncService = require('./src/services/googleSheetSync.service');

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// 1. Security Headers via Helmet (nonaktifkan CSP khusus rute /api-docs agar aset Swagger UI berjalan lancar di HTTP lokal)
const helmetMiddleware = helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
});
app.use((req, res, next) => {
    if (req.path.startsWith('/api-docs')) {
        return next();
    }
    return helmetMiddleware(req, res, next);
});

// 2. CORS Setup
app.use(cors({
    origin: [CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// 3. Body Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. Request Logging
if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
}

// 5. Serve Static Files (untuk templates dan uploads)
app.use('/public', express.static('public'));

// 6. Dokumentasi & Testing API (Swagger UI)
app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});
app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
        explorer: true,
        customSiteTitle: 'API Docs — SI Penjadwalan TA',
        swaggerOptions: {
            persistAuthorization: true,
            docExpansion: 'list'
        }
    })
);
app.get('/api/v1/docs', (req, res) => res.redirect('/api-docs'));

// 7. Mount API Routes with /api/v1 prefix (+ alias /api/jadwal)
app.use('/api/v1', routes);
app.use('/api/jadwal', jadwalRoutes);

// 8. Handle 404 Not Found
app.use((req, res) => {
    return errorResponse(res, `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`, [], 404, 'ERR-SYS-04');
});

// 9. Global Error Handler
app.use(errorHandler);

// 10. Auto-Sync Google Sheets (Optional - via Environment Variable)
function setupAutoSync() {
    const AUTO_SYNC_ENABLED = process.env.AUTO_SYNC_GOOGLE_SHEETS === 'true';
    const AUTO_SYNC_SCHEDULE = process.env.AUTO_SYNC_SCHEDULE || '0 2 * * *'; // Default: 2 AM setiap hari
    const AUTO_SYNC_CREATE_ROOMS = process.env.AUTO_SYNC_CREATE_ROOMS === 'true';

    if (AUTO_SYNC_ENABLED) {
        console.log(`✓ Auto-sync Google Sheets diaktifkan (schedule: ${AUTO_SYNC_SCHEDULE})`);
        
        cron.schedule(AUTO_SYNC_SCHEDULE, async () => {
            console.log('[CRON] Memulai auto-sync Google Sheets...');
            try {
                const result = await googleSheetSyncService.syncJadwalKosongRuangan({
                    buatRuangBaru: AUTO_SYNC_CREATE_ROOMS,
                    userEmail: 'system-cron',
                    ip: 'localhost',
                });
                console.log('[CRON] Auto-sync selesai:', result);
            } catch (error) {
                console.error('[CRON] Auto-sync gagal:', error.message);
            }
        });
    } else {
        console.log('ℹ Auto-sync Google Sheets tidak diaktifkan (set AUTO_SYNC_GOOGLE_SHEETS=true untuk mengaktifkan)');
    }
}

// 11. Server Boot & Database Connection
async function startServer() {
    try {
        await ensureUploadDirectories();
        console.log('Menginisialisasi koneksi ke basis data SQL Server...');
        await getPool();
        console.log('Basis data terhubung.');

        // Setup auto-sync scheduler
        setupAutoSync();

        app.listen(PORT, () => {
            console.log(`=======================================================`);
            console.log(`Backend API Penjadwalan Tugas Akhir aktif!`);
            console.log(`URL: http://localhost:${PORT}/api/v1`);
            console.log(`Health Check: http://localhost:${PORT}/api/v1/health`);
            console.log(`Swagger Docs: http://localhost:${PORT}/api-docs`);
            console.log(`=======================================================`);
        });
    } catch (err) {
        console.error('Fatal: Gagal menghubungkan basis data saat server dimulai:', err);
        process.exit(1);
    }
}

startServer();

module.exports = app;
