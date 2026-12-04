const { z } = require('zod');

const generateJadwalSchema = z.object({
  tanggalMulai: z
    .string({ required_error: 'tanggalMulai wajib diisi' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'tanggalMulai wajib berformat YYYY-MM-DD' }),
  jumlahHari: z.coerce.number().int().min(1).max(14).optional().default(5),
  jumlahSesi: z.coerce.number().int().min(1).max(15).optional().default(9),
  jamMulaiPertama: z
    .string()
    .regex(/^\d{2}:\d{2}$/, { message: 'jamMulaiPertama wajib berformat HH:MM' })
    .optional()
    .default('08:00'),
  durasiMenit: z.coerce.number().int().min(15).max(180).optional().default(60),
  dryRun: z.boolean().optional().default(false),
  requireKetersediaan: z.boolean().optional().default(true),
});

module.exports = {
  generateJadwalSchema,
};
