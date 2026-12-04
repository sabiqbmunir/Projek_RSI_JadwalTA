const { z } = require('zod');
const { DAFTAR_KEPAKARAN } = require('../utils/kepakaran');

const loginSchema = z.object({
    email: z
        .string({ required_error: 'Email wajib diisi' })
        .email({ message: 'Masukkan alamat email yang valid' })
        .max(100, { message: 'Email maksimal 100 karakter' }),
    password: z
        .string({ required_error: 'Kata sandi wajib diisi' })
        .min(6, { message: 'Kata sandi minimal 6 karakter' })
});

const ALLOWED_KEPAKARAN = DAFTAR_KEPAKARAN;

const registerMahasiswaSchema = z.object({
    nim: z
        .string({ required_error: 'NIM wajib diisi' })
        .trim()
        .min(3, { message: 'NIM minimal 3 karakter' })
        .max(15, { message: 'NIM maksimal 15 karakter' }),
    nama: z
        .string({ required_error: 'Nama lengkap wajib diisi' })
        .min(3, { message: 'Nama lengkap minimal 3 karakter' })
        .max(100, { message: 'Nama maksimal 100 karakter' }),
    email: z
        .string({ required_error: 'Email wajib diisi' })
        .email({ message: 'Masukkan alamat email yang valid' })
        .max(100, { message: 'Email maksimal 100 karakter' }),
    password: z
        .string({ required_error: 'Kata sandi wajib diisi' })
        .min(8, { message: 'Kata sandi minimal 8 karakter' }),
    prodi: z
        .string({ required_error: 'Program studi wajib diisi' })
        .min(2, { message: 'Program studi wajib dipilih' })
        .max(100, { message: 'Program studi maksimal 100 karakter' }),
    tahun_masuk: z
        .union([z.number(), z.string()])
        .optional()
        .transform((val) => {
            if (val === undefined || val === null || val === '') return new Date().getFullYear();
            const num = Number(val);
            return isNaN(num) ? new Date().getFullYear() : num;
        })
        .refine((val) => Number.isInteger(val) && val >= 2000 && val <= 2100, {
            message: 'Tahun masuk harus berada di rentang 2000 sampai 2100'
        }),
    tahun: z
        .union([z.number(), z.string()])
        .optional(),
    judul: z
        .string()
        .max(300, { message: 'Judul maksimal 300 karakter' })
        .optional()
        .nullable()
});

const registerDosenSchema = z.object({
    nip: z
        .string({ required_error: 'NIP wajib diisi' })
        .trim()
        .min(8, { message: 'NIP minimal 8 karakter' })
        .max(25, { message: 'NIP maksimal 25 karakter' }),
    nama: z
        .string({ required_error: 'Nama lengkap wajib diisi' })
        .min(3, { message: 'Nama lengkap minimal 3 karakter' })
        .max(100, { message: 'Nama maksimal 100 karakter' }),
    email: z
        .string({ required_error: 'Email wajib diisi' })
        .email({ message: 'Masukkan alamat email yang valid' })
        .max(100, { message: 'Email maksimal 100 karakter' }),
    password: z
        .string({ required_error: 'Kata sandi wajib diisi' })
        .min(8, { message: 'Kata sandi minimal 8 karakter' }),
    kepakaran: z
        .string()
        .max(255, { message: 'Kepakaran maksimal 255 karakter' })
        .optional()
        .nullable()
        .refine(
            (val) => {
                if (!val || !val.trim()) return true;
                return val
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .every((item) => ALLOWED_KEPAKARAN.includes(item));
            },
            {
                message: `Kepakaran harus salah satu dari: ${ALLOWED_KEPAKARAN.join(', ')}`
            }
        )
});

const forgotPasswordSchema = z.object({
    email: z
        .string({ required_error: 'Email wajib diisi' })
        .trim()
        .email({ message: 'Masukkan alamat email yang valid' })
        .max(100, { message: 'Email maksimal 100 karakter' })
});

const resetPasswordSchema = z.object({
    token: z
        .string({ required_error: 'Token reset wajib diisi' })
        .trim()
        .min(16, { message: 'Token konfirmasi tidak valid' }),
    password: z
        .string({ required_error: 'Kata sandi baru wajib diisi' })
        .min(8, { message: 'Kata sandi baru minimal 8 karakter' })
});

module.exports = {
    loginSchema,
    registerMahasiswaSchema,
    registerDosenSchema,
    forgotPasswordSchema,
    resetPasswordSchema
};
