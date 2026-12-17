/**
 * constraint.validator.js - validator halangan dosen.
 */
const { z } = require('zod');

const tanggal = (label) =>
  z.string({ required_error: `${label} wajib diisi` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`)
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, `${label} bukan tanggal yang valid`);

const MAKS_HARI = 366;

const createConstraintSchema = z.object({
  nip: z.string({ required_error: 'Dosen wajib dipilih' }).trim().min(1, 'Dosen wajib dipilih').max(25),
  tanggal_mulai: tanggal('Tanggal mulai'),
  // Kosong = satu hari (sama dengan tanggal mulai)
  tanggal_akhir: tanggal('Tanggal akhir').optional(),
  seharian: z.boolean().optional().default(true),
  sesiIds: z.array(z.coerce.number().int().min(1).max(255)).optional().default([]),
  alasan: z.string().trim().max(200, 'Alasan maksimal 200 karakter').optional().default(''),
})
  .transform((v) => ({ ...v, tanggal_akhir: v.tanggal_akhir || v.tanggal_mulai }))
  .superRefine((v, ctx) => {
    if (v.tanggal_akhir < v.tanggal_mulai) {
      ctx.addIssue({ code: 'custom', path: ['tanggal_akhir'], message: 'Tanggal akhir tidak boleh sebelum tanggal mulai' });
    } else if ((Date.parse(v.tanggal_akhir) - Date.parse(v.tanggal_mulai)) / 86400000 >= MAKS_HARI) {
      ctx.addIssue({ code: 'custom', path: ['tanggal_akhir'], message: `Rentang halangan maksimal ${MAKS_HARI} hari` });
    }
    if (!v.seharian && v.sesiIds.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['sesiIds'], message: 'Pilih minimal satu sesi yang terhalang, atau pilih seharian' });
    }
  });

const idParamSchema = z.object({
  id: z.coerce.number({ invalid_type_error: 'ID halangan tidak valid' }).int().positive('ID halangan tidak valid'),
});

module.exports = { createConstraintSchema, idParamSchema };
