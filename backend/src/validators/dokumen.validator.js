const { z } = require('zod');

const JENIS_SIDANG_VALID = ['Sempro', 'Sidang TA'];

/**
 * Menormalkan varian jenis_sidang ke nilai baku CHECK constraint database: 'Sempro' atau 'Sidang TA'.
 */
function normalizeJenisSidang(value) {
    if (value === undefined || value === null || String(value).trim() === '') {
        return undefined;
    }
    const compact = String(value)
        .toLowerCase()
        .replace(/[^a-z]/g, '');

    if (compact === 'sempro' || compact === 'seminarproposal') {
        return 'Sempro';
    }
    if (
        compact === 'sidangta' ||
        compact === 'sidang' ||
        compact === 'tugasakhir' ||
        compact === 'sidangakhir' ||
        compact === 'sidangtugasakhir' ||
        compact === 'ta'
    ) {
        return 'Sidang TA';
    }
    return value;
}

const idParamSchema = z.object({
    id: z.coerce
        .number({ invalid_type_error: 'ID dokumen harus berupa angka valid' })
        .int('ID dokumen harus berupa bilangan bulat')
        .positive('ID dokumen harus lebih besar dari 0')
});

const BERKAS_STATUS_VALID = ['approve', 'reject'];

const updateBerkasStatusBodySchema = z.object({
    status: z.preprocess(
        (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
        z.enum(BERKAS_STATUS_VALID, {
            required_error: 'Status wajib diisi (approve atau reject)',
            invalid_type_error: 'Status hanya boleh berisi approve atau reject'
        })
    )
});

const uploadPendaftaranBodySchema = z.object({
    jenis_sidang: z.preprocess(
        normalizeJenisSidang,
        z.enum(JENIS_SIDANG_VALID, {
            required_error: 'Jenis sidang wajib diisi (Sempro atau Sidang TA)',
            invalid_type_error: 'Jenis sidang harus berupa Sempro atau Sidang TA'
        })
    ),
    jenis_dokumen: z
        .string({ required_error: 'Jenis dokumen wajib diisi' })
        .trim()
        .min(2, { message: 'Jenis dokumen minimal 2 karakter' })
        .max(50, { message: 'Jenis dokumen maksimal 50 karakter' })
});

const listPendaftaranQuerySchema = z.object({
    jenis_sidang: z
        .preprocess(
            normalizeJenisSidang,
            z.enum(JENIS_SIDANG_VALID, {
                invalid_type_error: 'Filter jenis sidang harus Sempro atau Sidang TA'
            })
        )
        .optional(),
    jenis_dokumen: z.string().trim().max(50).optional(),
    nim: z.string().trim().max(15).optional()
});

const listRekognisiQuerySchema = z.object({
    nim: z.string().trim().max(15).optional()
});

module.exports = {
    JENIS_SIDANG_VALID,
    BERKAS_STATUS_VALID,
    normalizeJenisSidang,
    idParamSchema,
    uploadPendaftaranBodySchema,
    listPendaftaranQuerySchema,
    listRekognisiQuerySchema,
    updateBerkasStatusBodySchema
};
