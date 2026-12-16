const { z } = require('zod');

const tanggal = (label) =>
    z.string({ required_error: `${label} wajib diisi` })
        .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`)
        .refine((v) => {
            const d = new Date(`${v}T00:00:00Z`);
            return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
        }, `${label} bukan tanggal yang valid`);

const id = (label) => z.coerce.number({ invalid_type_error: `${label} tidak valid` }).int().positive(`${label} tidak valid`);

const jadwalFields = {
    nip: z.string({ required_error: 'Dosen penilai wajib dipilih' }).trim().min(1, 'Dosen penilai wajib dipilih').max(25),
    tanggal_mulai: tanggal('Tanggal mulai'),
    deadline: tanggal('Deadline')
};

module.exports = {
    idParamSchema: z.object({ id: id('ID jadwal rekognisi') }),
    createSchema: z.object({ id_rekognisi: id('ID rekognisi'), ...jadwalFields }),
    updateSchema: z.object(jadwalFields),
    nilaiSchema: z.object({
        hasil: z.enum(['Layak', 'Tidak Layak'], { errorMap: () => ({ message: 'Hasil harus Layak atau Tidak Layak' }) }),
        catatan: z.string().trim().max(500, 'Catatan maksimal 500 karakter').optional().default('')
    }).refine((v) => v.hasil === 'Layak' || v.catatan, {
        path: ['catatan'],
        message: 'Catatan wajib diisi bila hasil Tidak Layak'
    })
};
