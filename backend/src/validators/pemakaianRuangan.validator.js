const { z } = require('zod');

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const tanggal = (label) =>
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`)
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, `${label} bukan tanggal yang valid`);
const jam = (label) => z.string({ required_error: `${label} wajib diisi` })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} harus berformat HH:MM`);

/**
 * mingguan : setiap <hari>, opsional dibatasi tanggal_mulai..tanggal_akhir (mis. satu semester)
 * tanggal  : setiap hari pada tanggal_mulai..tanggal_akhir
 */
const createSchema = z.object({
  id_ruangan: z.coerce.number({ invalid_type_error: 'Ruangan wajib dipilih' }).int().positive('Ruangan wajib dipilih'),
  jenis: z.enum(['mingguan', 'tanggal'], { errorMap: () => ({ message: 'Jenis harus mingguan atau tanggal' }) }),
  hari: z.enum(HARI, { errorMap: () => ({ message: `Hari harus salah satu dari ${HARI.join(', ')}` }) }).optional(),
  tanggal_mulai: tanggal('Tanggal mulai').optional().or(z.literal('').transform(() => undefined)),
  tanggal_akhir: tanggal('Tanggal akhir').optional().or(z.literal('').transform(() => undefined)),
  jam_mulai: jam('Jam mulai'),
  jam_selesai: jam('Jam selesai'),
  keterangan: z.string().trim().max(200, 'Keterangan maksimal 200 karakter').optional().default(''),
}).superRefine((v, ctx) => {
  if (v.jam_selesai <= v.jam_mulai) ctx.addIssue({ code: 'custom', path: ['jam_selesai'], message: 'Jam selesai harus setelah jam mulai' });
  if (v.jenis === 'mingguan' && !v.hari) ctx.addIssue({ code: 'custom', path: ['hari'], message: 'Pilih hari pemakaian' });
  if (v.jenis === 'tanggal' && (!v.tanggal_mulai || !v.tanggal_akhir)) {
    ctx.addIssue({ code: 'custom', path: ['tanggal_mulai'], message: 'Isi tanggal mulai dan tanggal akhir' });
  }
  if (v.tanggal_mulai && v.tanggal_akhir && v.tanggal_akhir < v.tanggal_mulai) {
    ctx.addIssue({ code: 'custom', path: ['tanggal_akhir'], message: 'Tanggal akhir tidak boleh sebelum tanggal mulai' });
  }
});

const idParamSchema = z.object({ id: z.coerce.number().int().positive('ID pemakaian tidak valid') });

module.exports = { createSchema, idParamSchema, HARI };
