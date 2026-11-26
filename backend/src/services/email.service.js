const nodemailer = require('nodemailer');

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
     * Mengirim notifikasi/salinan pesan keluar ke email penerima melalui SMTP.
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
        const safeBodyHtml = escapeHtml(body).replace(/\r?\n/g, '<br/>');

        return this.sendWithSmtp((cfg) => ({
            from: cfg.from,
            to: toEmail,
            replyTo: senderEmail || undefined,
            subject: `[SI-Penjadwalan TA] ${subject}`,
            text: [
                `Halo ${toName || toEmail},`,
                '',
                'Anda menerima pesan baru melalui Sistem Informasi Penjadwalan Tugas Akhir.',
                `Pengirim : ${senderName} (${senderEmail}) [${senderRole}]`,
                `Subjek   : ${subject}`,
                '',
                'Isi Pesan:',
                body,
                '',
                '---',
                'Silakan login ke aplikasi SI-Penjadwalan TA untuk membalas pesan ini.'
            ].join('\n'),
            html: `
                <div style="font-family: Arial, sans-serif; color: #0f172a; line-height: 1.6; max-width: 600px;">
                    <h2 style="color: #0284c7; margin-bottom: 8px;">Pesan Baru — SI Penjadwalan TA UNS</h2>
                    <p>Halo <strong>${escapeHtml(toName || toEmail)}</strong>,</p>
                    <p>Anda menerima pesan baru melalui aplikasi:</p>
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin: 14px 0;">
                        <p style="margin: 0 0 6px 0; font-size: 13px; color: #475569;">
                            <strong>Pengirim:</strong> ${escapeHtml(senderName)} (${escapeHtml(senderEmail)}) &bull; ${escapeHtml(senderRole)}
                        </p>
                        <p style="margin: 0 0 12px 0; font-size: 13px; color: #475569;">
                            <strong>Subjek:</strong> ${escapeHtml(subject)}
                        </p>
                        <div style="border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 14px; color: #0f172a;">
                            ${safeBodyHtml}
                        </div>
                    </div>
                    <p style="font-size: 12px; color: #64748b;">
                        Balas pesan melalui menu <strong>Pesan</strong> di aplikasi SI Penjadwalan TA.
                    </p>
                </div>
            `
        }), 'notifikasi pesan');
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
