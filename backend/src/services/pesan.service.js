const pesanRepository = require('../repositories/pesan.repository');
const authRepository = require('../repositories/auth.repository');
const emailService = require('./email.service');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

class PesanService {
    async resolveSender(userPayload) {
        if (userPayload?.user_type && userPayload?.user_id && userPayload?.email) {
            return {
                user_type: userPayload.user_type,
                id: String(userPayload.user_id),
                nama: userPayload.nama || userPayload.email,
                email: userPayload.email
            };
        }

        const user = await authRepository.findUserByEmail(userPayload.email);
        if (!user) {
            throw new AppError('Akun pengirim tidak ditemukan', 404, 'ERR-DAT-01');
        }
        return {
            user_type: user.user_type,
            id: String(user.id),
            nama: user.nama,
            email: user.email
        };
    }

    async getMessages(userPayload) {
        const sender = await this.resolveSender(userPayload);
        const rows = await pesanRepository.getMessagesForUser({
            userRole: sender.user_type,
            userId: sender.id
        });

        const inbox = [];
        const sent = [];

        for (const row of rows) {
            const isIncoming =
                row.is_incoming !== undefined
                    ? Boolean(row.is_incoming)
                    : row.penerima_role === sender.user_type && String(row.penerima_id) === sender.id;
            const formatted = {
                id_pesan: row.id_pesan,
                pengirim_role: row.pengirim_role,
                pengirim_id: row.pengirim_id,
                pengirim_nama: row.pengirim_nama,
                pengirim_email: row.pengirim_email,
                penerima_role: row.penerima_role,
                penerima_id: row.penerima_id,
                penerima_nama: row.penerima_nama,
                penerima_email: row.penerima_email,
                header: row.header,
                isi_pesan: row.isi_pesan,
                status_dibaca: Boolean(row.status_dibaca),
                tanggal_kirim: row.tanggal_kirim
            };

            if (isIncoming) {
                inbox.push(formatted);
            } else {
                sent.push(formatted);
            }
        }

        return { inbox, sent };
    }

    async getContacts(userPayload) {
        const sender = await this.resolveSender(userPayload);
        return await pesanRepository.getAllContacts({
            excludeRole: sender.user_type,
            excludeId: sender.id
        });
    }

    async sendMessage({ userPayload, penerimaEmail, header, isiPesan, ip = '127.0.0.1' }) {
        const sender = await this.resolveSender(userPayload);
        const cleanEmail = penerimaEmail.trim().toLowerCase();

        const recipient = await authRepository.findUserByEmail(cleanEmail);
        if (!recipient) {
            throw new AppError(
                `Email "${cleanEmail}" tidak terdaftar di database sistem.`,
                404,
                'ERR-DAT-01'
            );
        }

        if (
            recipient.user_type === sender.user_type &&
            String(recipient.id) === sender.id
        ) {
            throw new AppError('Tidak dapat mengirim pesan ke email akun sendiri.', 400, 'ERR-PESAN-01');
        }

        const saved = await pesanRepository.createMessage({
            pengirimRole: sender.user_type,
            pengirimId: sender.id,
            penerimaRole: recipient.user_type,
            penerimaId: String(recipient.id),
            header: header.trim(),
            isiPesan: isiPesan.trim()
        });

        const emailNotification = await emailService.sendPesanNotification({
            toEmail: recipient.email,
            toName: recipient.nama,
            senderName: sender.nama,
            senderEmail: sender.email,
            senderRole: sender.user_type,
            subject: header.trim(),
            body: isiPesan.trim()
        });

        await authRepository.logAudit(sender.email, 'PESAN_SENT', ip, {
            id_pesan: saved.id_pesan,
            penerima_email: recipient.email,
            email_sent: emailNotification.sent
        });

        let message;
        if (emailNotification.sent) {
            message = `Pesan berhasil disimpan dan notifikasi email terkirim ke ${recipient.email}.`;
        } else if (emailNotification.skipped) {
            message = `Pesan tersimpan ke kotak masuk ${recipient.email} di web (notifikasi SMTP belum aktif karena kredensial SMTP di backend/.env belum diisi).`;
        } else {
            message = `Pesan tersimpan ke kotak masuk ${recipient.email} di web, namun notifikasi email gagal dikirim (${emailNotification.reason}).`;
        }

        return {
            data: {
                ...saved,
                penerima_nama: recipient.nama,
                penerima_email: recipient.email,
                email_notification: emailNotification
            },
            message
        };
    }

    async markAsRead({ userPayload, idPesan }) {
        const idNum = parseInt(idPesan, 10);
        if (isNaN(idNum) || idNum <= 0) {
            throw new AppError('ID pesan tidak valid', 400, 'ERR-VAL-01');
        }

        const sender = await this.resolveSender(userPayload);
        const updated = await pesanRepository.markAsRead({
            idPesan: idNum,
            userRole: sender.user_type,
            userId: sender.id
        });

        if (!updated) {
            throw new AppError('Pesan tidak ditemukan atau bukan milik Anda', 404, 'ERR-DAT-01');
        }

        return { id_pesan: idNum, status_dibaca: true };
    }
}

module.exports = new PesanService();
