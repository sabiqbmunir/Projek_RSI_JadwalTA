const authService = require('../services/auth.service');
const { resolvePublicAppUrl } = require('../utils/publicUrl');
const { successResponse, errorResponse, paginatedResponse } = require('../utils/response');

class AuthController {
    /**
     * POST /api/v1/auth/login
     */
    async login(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const { email, password } = req.body;

            const result = await authService.login({ email, password, ip: clientIp });
            return successResponse(res, result, 'Login berhasil', 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/register/mahasiswa
     */
    async registerMahasiswa(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const result = await authService.registerMahasiswa(req.body, clientIp);
            return successResponse(res, result, 'Registrasi mahasiswa berhasil', 201);
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/register/dosen
     */
    async registerDosen(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const result = await authService.registerDosen(req.body, clientIp);
            return successResponse(res, result, 'Registrasi dosen berhasil', 201);
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/register (Universal / role-based router)
     */
    async register(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const role = req.registerRole ?? (req.body.role || '').toLowerCase();

            if (role === 'dosen') {
                const result = await authService.registerDosen(req.body, clientIp);
                return successResponse(res, result, 'Registrasi dosen berhasil', 201);
            } else {
                const result = await authService.registerMahasiswa(req.body, clientIp);
                return successResponse(res, result, 'Registrasi mahasiswa berhasil', 201);
            }
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/logout
     */
    async logout(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const result = await authService.logout(req.user, clientIp);
            return successResponse(res, null, 'Logout berhasil', 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/v1/auth/me (Profil Pengguna Login)
     */
    async getMe(req, res, next) {
        try {
            const profile = await authService.getProfile(req.user);
            return successResponse(res, profile, 'Berhasil mengambil profil pengguna', 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/v1/admin/audit-logs
     */
    async getAuditLogs(req, res, next) {
        try {
            const { data, meta } = await authService.getAuditLogs(req.query);
            return paginatedResponse(res, data, meta, 'Berhasil mengambil riwayat audit log');
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/forgot-password
     */
    async forgotPassword(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            // Tautan di email memakai alamat publik frontend (diteruskan proxy Vite ke backend), bukan localhost:3000
            const backendBaseUrl = resolvePublicAppUrl(req);
            const result = await authService.requestPasswordReset({
                email: req.body.email,
                backendBaseUrl,
                ip: clientIp
            });
            return successResponse(res, result.data, result.message, 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/v1/auth/reset-password/confirm?token=...
     * Diklik user dari pesan konfirmasi email -> hapus password lama -> redirect ke dashboard Lupa Password
     */
    async confirmPasswordReset(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const clientUrl = resolvePublicAppUrl(req);
            const token = String(req.query.token || '').trim();

            const result = await authService.confirmPasswordReset({ token, ip: clientIp });
            if (result.outcome !== 'SUCCESS') {
                return res.redirect(
                    `${clientUrl}/lupa-password?error=${encodeURIComponent('Tautan konfirmasi tidak valid atau sudah kedaluwarsa.')}`
                );
            }

            return res.redirect(
                `${clientUrl}/lupa-password?token=${encodeURIComponent(token)}&confirmed=1&email=${encodeURIComponent(result.email)}`
            );
        } catch (err) {
            next(err);
        }
    }

    /**
     * GET /api/v1/auth/reset-password/verify?token=...
     */
    async verifyResetToken(req, res, next) {
        try {
            const data = await authService.verifyResetToken(req.query.token);
            return successResponse(res, data, 'Token konfirmasi valid', 200);
        } catch (err) {
            next(err);
        }
    }

    /**
     * POST /api/v1/auth/reset-password/complete
     */
    async completePasswordReset(req, res, next) {
        try {
            const clientIp = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
            const data = await authService.completePasswordReset({
                token: req.body.token,
                password: req.body.password,
                ip: clientIp
            });
            return successResponse(
                res,
                data,
                'Kata sandi baru berhasil disimpan. Mengalihkan ke halaman login...',
                200
            );
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new AuthController();
