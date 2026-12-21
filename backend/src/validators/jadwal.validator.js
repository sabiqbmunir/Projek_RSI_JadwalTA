const { z } = require('zod');

// Jam & jumlah sesi tidak lagi diinput admin: semuanya diambil dari master dbo.Sesi
// supaya sama dengan sesi yang dipilih dosen pada constraint jadwal kosong.
/** Tanggal hari ini (WIB), YYYY-MM-DD. */
const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

const tanggalValid = (label) => z
  .string({ required_error: `${label} wajib diisi` })
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: `${label} wajib berformat YYYY-MM-DD` })
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, { message: `${label} bukan tanggal yang valid` });

const JENIS = ['Sempro', 'Semhas', 'Sidang TA', 'SidangTA_Rekognisi'];
const jenisSidang = z.enum(JENIS, { errorMap: () => ({ message: 'Jenis sidang harus Sempro, Semhas, Sidang TA, atau SidangTA_Rekognisi' }) });

// Preview: hanya tanggal mulai. Semua jenis sidang disusun sekaligus; Sabtu-Minggu tidak dijadwalkan.
const generateJadwalSchema = z.object({
  tanggalMulai: tanggalValid('Tanggal mulai')
    .refine((v) => v >= hariIniWib(), { message: 'Tanggal mulai tidak boleh tanggal yang sudah lewat' }),
});

// Simpan: jadwal hasil Preview yang dikirim frontend (diperiksa ulang di service)
const simpanJadwalSchema = z.object({
  jadwal: z.array(z.object({
    nim: z.string().trim().min(1).max(15),
    jenis_sidang: jenisSidang,
    tanggal: tanggalValid('Tanggal'),
    id_sesi: z.coerce.number().int().positive(),
    id_sesi_selesai: z.coerce.number().int().positive().optional(),
    id_ruangan: z.coerce.number().int().positive(),
    dosen: z.array(z.string().trim().min(1).max(25)).min(3).max(4),
  }), { required_error: 'Jadwal wajib dikirim' })
    .min(1, 'Tidak ada jadwal untuk disimpan. Jalankan Preview dulu.')
    .max(1000, 'Terlalu banyak jadwal dalam satu kiriman'),
});

// Hapus hasil generate: tanpa jenis = semua jenis
const arsipJadwalSchema = z.object({ jenis_sidang: jenisSidang.optional() });

module.exports = {
  generateJadwalSchema,
  simpanJadwalSchema,
  arsipJadwalSchema,
};
