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

    /**
     * Mengirim notifikasi/salinan pesan keluar ke email penerima melalui SMTP.
     * Tidak melempar error fatal agar pesan tetap tersimpan di database meskipun SMTP belum diisi.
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

            const safeBodyHtml = escapeHtml(body).replace(/\r?\n/g, '<br/>');
            const info = await transporter.sendMail({
                from: cfg.from,
                to: toEmail,
                replyTo: senderEmail || undefined,
                subject: `[SI-Penjadwalan TA] ${subject}`,
                text: [
                    `Halo ${toName || toEmail},`,
                    '',
                    `Anda menerima pesan baru melalui Sistem Informasi Penjadwalan Tugas Akhir.`,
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
            });

            return {
                sent: true,
                skipped: false,
                messageId: info.messageId
            };
        } catch (err) {
            console.error('Gagal mengirim email SMTP:', err.message);
            return {
                sent: false,
                skipped: false,
                reason: err.message
            };
        }
    }
}

module.exports = new EmailService();
