const nodemailer = require('nodemailer');

/**
 * Email Service
 * 
 * Service ini HANYA digunakan untuk fitur forgot password (reset password).
 * Fitur pesan internal (menu Pesan) TIDAK menggunakan email notification,
 * sepenuhnya dikelola oleh backend melalui database (tabel Pesan).
 * 
 * Konfigurasi SMTP diperlukan untuk fitur forgot password agar email konfirmasi
 * reset password dapat dikirim ke pengguna.
 */

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

class EmailService {
    getSmtpConfig() {
        const user = (process.env.SMTP_USER || '').trim();
        const pass = (process.env.SMTP_PASS || '').trim();
        let host = (process.env.SMTP_HOST || '').trim();

        if (!host && user.toLowerCase().endsWith('@gmail.com')) {
            host = 'smtp.gmail.com';
        }

        const port = parseInt(process.env.SMTP_PORT || '587', 10);
        const secure =
            process.env.SMTP_SECURE !== undefined
                ? String(process.env.SMTP_SECURE).toLowerCase() === 'true'
                : port === 465;
        const from = (process.env.SMTP_FROM || '').trim() || (user ? `"SI Penjadwalan TA UNS" <${user}>` : '');

        return { host, port, secure, user, pass, from };
    }

    isConfigured() {
        const cfg = this.getSmtpConfig();
        return Boolean(cfg.host && cfg.user && cfg.pass);
    }

    async sendWithSmtp(mailOptionsBuilder, logLabel) {
        if (!this.isConfigured()) {
            return {
                sent: false,
                skipped: true,
                reason: 'Konfigurasi SMTP belum diisi pada backend/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).'
            };
        }

        const cfg = this.getSmtpConfig();

        try {
            const transporter = nodemailer.createTransport({
                host: cfg.host,
                port: cfg.port,
                secure: cfg.secure,
                auth: {
                    user: cfg.user,
                    pass: cfg.pass
                }
            });

            const info = await transporter.sendMail(mailOptionsBuilder(cfg));
            return {
                sent: true,
                skipped: false,
                messageId: info.messageId
            };
        } catch (err) {
            console.error(`Gagal mengirim email ${logLabel} SMTP:`, err.message);
            return {
                sent: false,
                skipped: false,
                reason: err.message
            };
        }
    }

    /**
     * [DEPRECATED - TIDAK DIGUNAKAN LAGI]
     * Method ini tidak lagi digunakan. Fitur pesan internal sepenuhnya dikelola
     * melalui database (tabel Pesan) tanpa notifikasi email.
     * 
     * Disisakan untuk backward compatibility jika ada kode lama yang masih referensi.
     */
    async sendPesanNotification({
        toEmail,
        toName,
        senderName,
        senderEmail,
        senderRole,
        subject,
        body
    }) {
        console.warn('[DEPRECATED] sendPesanNotification tidak lagi digunakan. Pesan internal tidak mengirim email notification.');
        return {
            sent: false,
            skipped: true,
            reason: 'Fitur pesan internal tidak menggunakan email notification (dikelola sepenuhnya oleh database).'
        };
    }

    /**
     * Mengirim email konfirmasi lupa password berisi tombol link HTTP GET ke backend.
     */
    async sendPasswordResetConfirmation({ toEmail, toName, confirmUrl }) {
        const safeName = escapeHtml(toName || toEmail);
        const safeUrl = escapeHtml(confirmUrl);

        return this.sendWithSmtp((cfg) => ({
            from: cfg.from,
            to: toEmail,
            subject: '[SI-Penjadwalan TA] Konfirmasi Reset Kata Sandi',
            text: [
                `Halo ${toName || toEmail},`,
                '',
                'Kami menerima permintaan reset kata sandi untuk akun SI Penjadwalan TA Anda.',
                'Silakan buka tautan berikut di browser untuk mengonfirmasi dan menghapus kata sandi lama:',
                confirmUrl,
                '',
                'Tautan ini berlaku selama 15 menit. Jika Anda tidak merasa meminta ini, abaikan email ini.'
            ].join('\n'),
            html: `
                <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px;">
                    <h2 style="color: #0284c7; margin-bottom: 8px;">Konfirmasi Lupa Kata Sandi</h2>
                    <p>Halo <strong>${safeName}</strong>,</p>
                    <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda pada <strong>SI Penjadwalan TA UNS</strong>.</p>
                    <p>Klik tombol di bawah ini untuk mengonfirmasi dan menghapus kata sandi lama agar Anda bisa membuat kata sandi baru:</p>
                    <p style="margin: 24px 0;">
                        <a href="${safeUrl}"
                           style="display: inline-block; background: #0284c7; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 22px; border-radius: 10px;">
                            Konfirmasi Reset Password
                        </a>
                    </p>
                    <p style="font-size: 12px; color: #64748b;">
                        Jika tombol tidak berfungsi, salin URL berikut ke browser Anda:<br/>
                        <span style="word-break: break-all;">${safeUrl}</span>
                    </p>
                    <p style="font-size: 12px; color: #94a3b8;">Tautan konfirmasi berlaku selama 15 menit.</p>
                </div>
            `
        }), 'reset password');
    }
}

module.exports = new EmailService();
