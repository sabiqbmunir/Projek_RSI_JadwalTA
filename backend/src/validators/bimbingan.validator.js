const { z } = require('zod');

const ajukanBimbinganSchema = z.object({
    nip: z
        .string({ required_error: 'NIP dosen pembimbing wajib diisi' })
        .trim()
        .min(3, { message: 'NIP dosen pembimbing tidak valid' })
        .max(30, { message: 'NIP dosen pembimbing maksimal 30 karakter' })
});

const batalkanBimbinganSchema = z.object({
    tanggal: z
        .string({ required_error: 'Tanggal pembatalan wajib diisi' })
        .trim()
        .min(1, { message: 'Tanggal pembatalan wajib diisi' }),
    alasan: z
        .string({ required_error: 'Alasan pembatalan wajib diisi' })
        .trim()
        .min(3, { message: 'Alasan pembatalan minimal 3 karakter' })
        .max(500, { message: 'Alasan pembatalan maksimal 500 karakter' })
});

module.exports = {
    ajukanBimbinganSchema,
    batalkanBimbinganSchema
};
