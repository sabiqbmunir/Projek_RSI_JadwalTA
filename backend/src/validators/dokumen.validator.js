const { z } = require('zod');
const { errorResponse } = require('../utils/response');
const { JENIS_SIDANG_VALID, normalizeJenisSidang } = require('../utils/berkasTables');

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
            required_error: 'Jenis sidang wajib diisi (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)',
            invalid_type_error: 'Jenis sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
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
                invalid_type_error: 'Filter jenis sidang harus Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
            })
        )
        .optional(),
    jenis_dokumen: z.string().trim().max(50).optional(),
    nim: z.string().trim().max(15).optional()
});

const requiredJenisSidangQuerySchema = z
    .object({
        jenis_sidang: z.preprocess(
            normalizeJenisSidang,
            z.enum(JENIS_SIDANG_VALID, {
                required_error: 'Parameter query jenis_sidang wajib diisi (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)',
                invalid_type_error: 'Parameter query jenis_sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
            })
        )
    })
    .passthrough();

/**
 * Memvalidasi jenis_sidang yang wajib dikirim melalui body atau query pada PATCH /pendaftaran/:id/status.
 * Menolak 400 apabila kosong, tidak valid, atau nilai body dan query saling bertentangan.
 */
function requireJenisSidangBodyOrQuery(req, res, next) {
    const rawBody = req.body?.jenis_sidang;
    const rawQuery = req.query?.jenis_sidang;

    const hasBody = rawBody !== undefined && rawBody !== null && String(rawBody).trim() !== '';
    const hasQuery = rawQuery !== undefined && rawQuery !== null && String(rawQuery).trim() !== '';

    if (!hasBody && !hasQuery) {
        return errorResponse(
            res,
            'Parameter jenis_sidang wajib diisi pada body atau query (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)',
            [{ field: 'jenis_sidang', message: 'Parameter jenis_sidang wajib diisi (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)' }],
            400,
            'ERR-VAL-02'
        );
    }

    const normBody = hasBody ? normalizeJenisSidang(rawBody) : undefined;
    const normQuery = hasQuery ? normalizeJenisSidang(rawQuery) : undefined;

    if (hasBody && !JENIS_SIDANG_VALID.includes(normBody)) {
        return errorResponse(
            res,
            'Nilai jenis_sidang pada body harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi',
            [{ field: 'jenis_sidang', message: 'Jenis sidang tidak valid' }],
            400,
            'ERR-VAL-02'
        );
    }

    if (hasQuery && !JENIS_SIDANG_VALID.includes(normQuery)) {
        return errorResponse(
            res,
            'Nilai jenis_sidang pada query harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi',
            [{ field: 'jenis_sidang', message: 'Jenis sidang tidak valid' }],
            400,
            'ERR-VAL-02'
        );
    }

    if (hasBody && hasQuery && normBody !== normQuery) {
        return errorResponse(
            res,
            'Parameter jenis_sidang pada body dan query tidak boleh berbeda',
            [{ field: 'jenis_sidang', message: 'Nilai jenis_sidang body dan query tidak konsisten' }],
            400,
            'ERR-VAL-02'
        );
    }

    req.resolvedJenisSidang = normBody || normQuery;
    next();
}

module.exports = {
    JENIS_SIDANG_VALID,
    BERKAS_STATUS_VALID,
    normalizeJenisSidang,
    idParamSchema,
    uploadPendaftaranBodySchema,
    listPendaftaranQuerySchema,
    requiredJenisSidangQuerySchema,
    requireJenisSidangBodyOrQuery,
    updateBerkasStatusBodySchema
};
