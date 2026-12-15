const { z } = require('zod');

// Jam & jumlah sesi tidak lagi diinput admin: semuanya diambil dari master dbo.Sesi
// supaya sama dengan sesi yang dipilih dosen pada constraint jadwal kosong.
const generateJadwalSchema = z.object({
  tanggalMulai: z
    .string({ required_error: 'tanggalMulai wajib diisi' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'tanggalMulai wajib berformat YYYY-MM-DD' }),
  jumlahHari: z.coerce.number().int().min(1).max(14).optional().default(5),
  dryRun: z.boolean().optional().default(false),
  requireKetersediaan: z.boolean().optional().default(true),
});

module.exports = {
  generateJadwalSchema,
};
