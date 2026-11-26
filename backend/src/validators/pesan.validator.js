const { z } = require('zod');

const kirimPesanSchema = z.object({
    penerima_email: z
        .string({ required_error: 'Email penerima wajib diisi' })
        .trim()
        .email({ message: 'Format email penerima tidak valid' })
        .max(100, { message: 'Email penerima maksimal 100 karakter' }),
    header: z
        .string({ required_error: 'Subjek pesan wajib diisi' })
        .trim()
        .min(1, { message: 'Subjek pesan wajib diisi' })
        .max(150, { message: 'Subjek pesan maksimal 150 karakter' }),
    isi_pesan: z
        .string({ required_error: 'Isi pesan wajib diisi' })
        .trim()
        .min(1, { message: 'Isi pesan tidak boleh kosong' })
        .max(5000, { message: 'Isi pesan maksimal 5000 karakter' })
});

module.exports = {
    kirimPesanSchema
};
