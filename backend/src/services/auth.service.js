const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const authRepository = require('../repositories/auth.repository');
const emailService = require('./email.service');
const { jwtSecret, jwtExpiresIn, bcryptSaltRounds } = require('../config/jwt');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

class AuthService {
    /**
     * Memproses proses login pengguna
     * Memenuhi:
     * - BCrypt cost >= 12
     * - JWT Bearer token HS256 exp 24 jam
     * - Audit log otomatis (LOGIN_SUCCESS, LOGIN_FAILED)
     * - Target waktu respons <= 1000 ms
     */
    async login({ email, password, ip = '127.0.0.1' }) {
        const cleanEmail = email.trim().toLowerCase();

        const user = await authRepository.findUserByEmail(cleanEmail);
        if (!user) {
            await authRepository.logAudit(cleanEmail, 'LOGIN_FAILED', ip, { reason: 'Akun tidak ditemukan' });
            throw new AppError('Email atau kata sandi tidak valid', 401, 'ERR-AUTH-02');
        }

        const isPasswordMatch = await bcrypt.compare(password, user.password);
        if (!isPasswordMatch) {
            await authRepository.logAudit(cleanEmail, 'LOGIN_FAILED', ip, { reason: 'Kata sandi salah' });
            throw new AppError('Email atau kata sandi tidak valid', 401, 'ERR-AUTH-02');
        }

        // Generate JWT token
        const tokenPayload = {
            user_id: user.id,
            email: user.email,
            nama: user.nama,
            role: user.normalized_role,
            raw_role: user.role,
            user_type: user.user_type,
            nim: user.nim || null,
            nip: user.nip || null
        };

        const token = jwt.sign(tokenPayload, jwtSecret, {
            expiresIn: jwtExpiresIn,
            algorithm: 'HS256'
        });

        // Catat audit log login sukses
        await authRepository.logAudit(user.email, 'LOGIN_SUCCESS', ip, { role: user.normalized_role });

        return {
            token,
            expires_in: 86400,
            user: {
                id: user.id,
                nama: user.nama,
                email: user.email,
                peran: user.normalized_role,
                role: user.role,
                user_type: user.user_type,
                nim: user.nim || null,
                nip: user.nip || null,
                prodi: user.prodi || null,
                tahun_masuk: user.tahun_masuk || null,
                judul: user.judul || null,
                kepakaran: user.kepakaran || null,
                jumlah_bimbingan: user.jumlah_bimbingan !== undefined ? user.jumlah_bimbingan : null,
                status_sempro: user.status_sempro || null,
                status_semhas: user.status_semhas || null,
                status_sidang_ta: user.status_sidang_ta || null,
                status_sekarang: user.status_sekarang || null,
                status_berkas_sempro: user.status_berkas_sempro || null,
                status_berkas_semhas: user.status_berkas_semhas || null,
                status_berkas_sidang_ta: user.status_berkas_sidang_ta || null,
                status_sempro_diperbarui: user.status_sempro_diperbarui || null,
                status_sidang_ta_diperbarui: user.status_sidang_ta_diperbarui || null
            }
        };
    }

    /**
     * Memproses registrasi akun mahasiswa
     */
    async registerMahasiswa(data, ip = '127.0.0.1') {
        const cleanEmail = data.email.trim().toLowerCase();
        const cleanNim = data.nim.trim();

        // Enkripsi kata sandi dengan bcrypt cost 12
        const passwordHash = await bcrypt.hash(data.password, bcryptSaltRounds);

        const spResult = await authRepository.registerMahasiswaViaSP({
            nim: cleanNim,
            nama: data.nama.trim(),
            email: cleanEmail,
            passwordHash: passwordHash,
            prodi: data.prodi ? data.prodi.trim() : null,
            tahun_masuk: parseInt(data.tahun_masuk || data.tahun, 10),
            judul: data.judul ? data.judul.trim() : null
        }, ip);

        if (spResult === 'EMAIL_EXISTS') {
            throw new AppError('Email sudah terdaftar dalam sistem.', 409, 'ERR-DAT-02');
        }

        if (spResult === 'NIM_EXISTS') {
            throw new AppError('NIM sudah terdaftar dalam sistem.', 409, 'ERR-DAT-02');
        }

        if (spResult !== 'SUCCESS') {
            throw new AppError('Layanan tidak tersedia. Silakan coba lagi.', 503, 'ERR-SYS-01');
        }

        return {
            nim: cleanNim,
            nama: data.nama.trim(),
            email: cleanEmail,
            prodi: data.prodi ? data.prodi.trim() : null,
            tahun_masuk: parseInt(data.tahun_masuk || data.tahun, 10),
            judul: data.judul ? data.judul.trim() : null,
            role: 'mahasiswa'
        };
    }

    /**
     * Memproses registrasi akun dosen
     */
    async registerDosen(data, ip = '127.0.0.1') {
        const cleanEmail = data.email.trim().toLowerCase();
        const cleanNip = data.nip.trim();

        // Enkripsi kata sandi dengan bcrypt cost 12
        const passwordHash = await bcrypt.hash(data.password, bcryptSaltRounds);

        const spResult = await authRepository.registerDosenViaSP({
            nip: cleanNip,
            nama: data.nama.trim(),
            email: cleanEmail,
            passwordHash: passwordHash,
            kepakaran: data.kepakaran ? data.kepakaran.trim() : null
        }, ip);

        if (spResult === 'EMAIL_EXISTS') {
            throw new AppError('Email sudah terdaftar dalam sistem.', 409, 'ERR-DAT-02');
        }

        if (spResult === 'NIP_EXISTS') {
            throw new AppError('NIP sudah terdaftar dalam sistem.', 409, 'ERR-DAT-02');
        }

        if (spResult !== 'SUCCESS') {
            throw new AppError('Layanan tidak tersedia. Silakan coba lagi.', 503, 'ERR-SYS-01');
        }

        return {
            nip: cleanNip,
            nama: data.nama.trim(),
            email: cleanEmail,
            kepakaran: data.kepakaran ? data.kepakaran.trim() : null,
            role: 'dosen'
        };
    }

    /**
     * Mendapatkan profil lengkap pengguna yang sedang aktif (terautentikasi)
     */
    async getProfile(userPayload) {
        const user = await authRepository.findUserByEmail(userPayload.email);
        if (!user) {
            throw new AppError('Pengguna tidak ditemukan', 404, 'ERR-DAT-01');
        }

        delete user.password;
        return user;
    }

    /**
     * Logout pengguna dan mencatat ke audit log
     */
    async logout(userPayload, ip = '127.0.0.1') {
        if (userPayload && userPayload.email) {
            await authRepository.logAudit(userPayload.email, 'LOGOUT', ip, { role: userPayload.role });
        }
        return { message: 'Logout berhasil' };
    }

    /**
     * Mendapatkan daftar audit log (khusus SuperAdmin)
     */
    async getAuditLogs(query) {
        const page = Math.max(1, parseInt(query.page || '1', 10));
        const per_page = Math.min(100, Math.max(1, parseInt(query.per_page || '15', 10)));
        const email = query.email || null;
        const aksi = query.aksi || null;
        const target = query.target || null;
        const start_date = query.start_date || null;
        const end_date = query.end_date || null;

        return await authRepository.getAuditLogs({
            page,
            per_page,
            email,
            aksi,
            target,
            start_date,
            end_date
        });
    }

    /**
     * Langkah 1 Lupa Password:
     * Cek email di database; jika tidak ada kembalikan error tidak valid;
     * jika ada buat token & kirim pesan konfirmasi (URL HTTP GET backend).
     */
    async requestPasswordReset({ email, backendBaseUrl, ip = '127.0.0.1' }) {
        const cleanEmail = email.trim().toLowerCase();
        const user = await authRepository.findUserByEmail(cleanEmail);

        if (!user) {
            await authRepository.logAudit(cleanEmail, 'PASSWORD_RESET_INVALID_EMAIL', ip, {
                reason: 'Email tidak terdaftar di database'
            });
            throw new AppError('Email tidak valid atau tidak terdaftar dalam database.', 404, 'ERR-DAT-01');
        }

        const token = crypto.randomBytes(32).toString('hex');
        await authRepository.createPasswordResetToken({
            email: user.email,
            token,
            expiresMinutes: 15
        });

        const confirmUrl = `${backendBaseUrl}/api/v1/auth/reset-password/confirm?token=${encodeURIComponent(token)}`;
        const emailNotification = await emailService.sendPasswordResetConfirmation({
            toEmail: user.email,
            toName: user.nama,
            confirmUrl
        });

        await authRepository.logAudit(user.email, 'PASSWORD_RESET_REQUESTED', ip, {
            email_sent: emailNotification.sent
        });

        let message;
        if (emailNotification.sent) {
            message = `Pesan konfirmasi telah dikirim ke email ${user.email}. Silakan buka email dan klik tombol konfirmasi.`;
        } else if (emailNotification.skipped) {
            message = `Email valid & token konfirmasi dibuat untuk ${user.email} (SMTP di backend/.env belum diisi, gunakan tombol konfirmasi simulasi di bawah).`;
        } else {
            throw new AppError(
                `Gagal mengirim email konfirmasi ke ${user.email}: ${emailNotification.reason}`,
                502,
                'ERR-MAIL-01'
            );
        }

        return {
            data: {
                email: user.email,
                email_notification: emailNotification,
                confirm_url_dev: emailNotification.skipped ? confirmUrl : null
            },
            message
        };
    }

    /**
     * Langkah 2 Lupa Password (HTTP GET dari tombol konfirmasi):
     * Menghapus password lama user di database agar siap diisi password baru.
     */
    async confirmPasswordReset({ token, ip = '127.0.0.1' }) {
        if (!token || String(token).trim().length < 16) {
            return { outcome: 'INVALID_OR_EXPIRED' };
        }

        const result = await authRepository.confirmAndEraseOldPassword(String(token).trim());
        if (result.outcome !== 'SUCCESS') {
            return { outcome: 'INVALID_OR_EXPIRED' };
        }

        await authRepository.logAudit(result.email, 'PASSWORD_RESET_CONFIRMED', ip, {
            action: 'Password lama dihapus, menunggu password baru'
        });

        return { outcome: 'SUCCESS', email: result.email };
    }

    /**
     * Verifikasi token di halaman /lupa-password sebelum menampilkan box password baru
     */
    async verifyResetToken(token) {
        if (!token || String(token).trim().length < 16) {
            throw new AppError('Token konfirmasi tidak valid atau sudah kedaluwarsa.', 400, 'ERR-VAL-01');
        }

        const record = await authRepository.verifyConfirmedResetToken(String(token).trim());
        if (!record) {
            throw new AppError('Token konfirmasi tidak valid atau sudah kedaluwarsa.', 400, 'ERR-VAL-01');
        }

        return { valid: true, email: record.email };
    }

    /**
     * Langkah 3 Lupa Password:
     * Menyimpan password baru (bcrypt cost 12) setelah user klik konfirmasi.
     */
    async completePasswordReset({ token, password, ip = '127.0.0.1' }) {
        const passwordHash = await bcrypt.hash(password, bcryptSaltRounds);
        const result = await authRepository.completePasswordReset({
            token: token.trim(),
            passwordHash
        });

        if (result.outcome !== 'SUCCESS') {
            throw new AppError('Token konfirmasi tidak valid atau sudah kedaluwarsa.', 400, 'ERR-VAL-01');
        }

        await authRepository.logAudit(result.email, 'PASSWORD_RESET_SUCCESS', ip, {
            action: 'Kata sandi baru disimpan'
        });

        return { email: result.email };
    }
}

module.exports = new AuthService();
