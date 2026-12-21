const { z } = require('zod');
const { JENIS_SIDANG_VALID, normalizeJenisSidang } = require('./dokumen.validator');

/**
 * Menormalkan keputusan lulus/tidak lulus dari frontend atau API caller.
 */
function normalizeKeputusan(val) {
    if (typeof val !== 'string') return val;
    const compact = val.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
    if (
        compact === 'lulus' ||
        compact === 'lulus sidang sempro' ||
        compact === 'lulus semhas' ||
        compact === 'lulus sidang akhir' ||
        compact === 'lulus sidang akhir rekognisi'
    ) {
        return 'lulus';
    }
    if (
        compact === 'tidak lulus' ||
        compact === 'tidak lulus sidang sempro' ||
        compact === 'tidak lulus semhas' ||
        compact === 'tidak lulus sidang akhir' ||
        compact === 'tidak lulus sidang akhir rekognisi'
    ) {
        return 'tidak_lulus';
    }
    return val;
}

const getRekapNilaiQuerySchema = z.object({
    jenis_sidang: z
        .preprocess(
            normalizeJenisSidang,
            z.enum(JENIS_SIDANG_VALID, {
                invalid_type_error: 'Filter jenis sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
            })
        )
        .optional(),
    q: z.string().trim().max(100).optional(),
    prodi: z.string().trim().max(500).optional(),
    angkatan: z.string().trim().max(200).optional(),
    status: z.string().trim().max(500).optional(),
    status_berkas: z.string().trim().max(200).optional(),
    dosen: z.string().trim().max(25).optional(),
    page: z.coerce.number().int().min(1).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(10)
});

const nimParamSchema = z.object({
    nim: z
        .string({ required_error: 'NIM mahasiswa wajib diisi' })
        .trim()
        .min(1, { message: 'NIM mahasiswa wajib diisi' })
        .max(15, { message: 'NIM mahasiswa maksimal 15 karakter' })
});

const updateStatusSidangBodySchema = z.object({
    jenis_sidang: z.preprocess(
        normalizeJenisSidang,
        z.enum(JENIS_SIDANG_VALID, {
            required_error: 'Jenis sidang wajib diisi (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)',
            invalid_type_error: 'Jenis sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
        })
    ),
    keputusan: z.preprocess(
        normalizeKeputusan,
        z.enum(['lulus', 'tidak_lulus'], {
            required_error: 'Keputusan kelulusan wajib diisi (lulus atau tidak_lulus)',
            invalid_type_error: 'Keputusan hanya boleh bernilai lulus atau tidak lulus'
        })
    )
});

const getInputNilaiQuerySchema = z.object({
    jenis_sidang: z
        .preprocess(
            normalizeJenisSidang,
            z.enum(JENIS_SIDANG_VALID, {
                invalid_type_error: 'Filter jenis sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
            })
        )
        .optional(),
    scope: z.enum(['diuji', 'semua']).optional(),
    q: z.string().trim().max(100).optional(),
    prodi: z.string().trim().max(500).optional(),
    angkatan: z.string().trim().max(200).optional(),
    status: z.string().trim().max(500).optional(),
    page: z.coerce.number().int().min(1).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(10)
});

const saveNilaiBodySchema = z.object({
    jenis_sidang: z.preprocess(
        normalizeJenisSidang,
        z.enum(JENIS_SIDANG_VALID, {
            required_error: 'Jenis sidang wajib diisi (Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi)',
            invalid_type_error: 'Jenis sidang harus berupa Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi'
        })
    ),
    nilai: z.preprocess(
        (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v.replace(',', '.')) : v),
        z
            .number({
                required_error: 'Nilai wajib diisi',
                invalid_type_error: 'Nilai harus berupa angka'
            })
            .min(0, { message: 'Nilai minimal 0' })
            .max(100, { message: 'Nilai maksimal 100' })
            .refine((n) => Number.isFinite(n) && Math.abs(Math.round(n * 100) - n * 100) < 1e-6, {
                message: 'Nilai maksimal 2 angka di belakang koma'
            })
    )
});

module.exports = {
    getRekapNilaiQuerySchema,
    nimParamSchema,
    updateStatusSidangBodySchema,
    getInputNilaiQuerySchema,
    saveNilaiBodySchema
};
