const { z } = require('zod');

const PINDAH = 'Pindah Jadwal';
const GANTI = 'Ganti Penguji';

const tanggal = (label) =>
  z.string({ required_error: `${label} wajib diisi` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} harus berformat YYYY-MM-DD`)
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, `${label} bukan tanggal yang valid`);

const id = (label) => z.coerce.number({ invalid_type_error: `${label} tidak valid` }).int().positive(`${label} tidak valid`);
const nip = (label) => z.string({ required_error: `${label} wajib dipilih` }).trim().min(1, `${label} wajib dipilih`).max(25);
const teks = (label, min) =>
  z.string({ required_error: `${label} wajib diisi` }).trim()
    .min(min, `${label} minimal ${min} karakter`).max(500, `${label} maksimal 500 karakter`);
const jenis = z.enum([PINDAH, GANTI], { errorMap: () => ({ message: `Jenis harus ${PINDAH} atau ${GANTI}` }) });

/** Pindah Jadwal wajib menyebut tanggal & sesi; Ganti Penguji wajib menyebut dosen lama & pengganti. */
const lengkap = ({ butuhNipLama }) => (v, ctx) => {
  if (v.jenis === PINDAH) {
    if (!v.tanggal) ctx.addIssue({ code: 'custom', path: ['tanggal'], message: 'Tanggal baru wajib diisi' });
    if (!v.id_sesi) ctx.addIssue({ code: 'custom', path: ['id_sesi'], message: 'Sesi baru wajib dipilih' });
  } else if (butuhNipLama) {
    if (!v.nip_lama) ctx.addIssue({ code: 'custom', path: ['nip_lama'], message: 'Penguji yang diganti wajib dipilih' });
    if (!v.nip_pengganti) ctx.addIssue({ code: 'custom', path: ['nip_pengganti'], message: 'Dosen pengganti wajib dipilih' });
  }
};

const slotFields = {
  tanggal: tanggal('Tanggal baru').optional(),
  id_sesi: id('Sesi').optional(),
  id_ruangan: id('Ruangan').optional(),
  nip_lama: nip('Penguji yang diganti').optional(),
  nip_pengganti: nip('Dosen pengganti').optional(),
};

module.exports = {
  idParamSchema: z.object({ id: id('ID') }),

  // Dosen: hanya tanggal & sesi (ruangan dipilih admin)
  ajukanSchema: z.object({
    id_jadwal: id('ID jadwal'),
    jenis,
    tanggal: tanggal('Tanggal usulan').optional(),
    id_sesi: id('Sesi usulan').optional(),
    alasan: teks('Alasan', 10),
  }).superRefine(lengkap({ butuhNipLama: false })),

  // Admin menyetujui: boleh menyesuaikan tanggal, sesi, ruangan; wajib memilih pengganti untuk Ganti Penguji
  setujuiSchema: z.object({
    tanggal: tanggal('Tanggal baru').optional(),
    id_sesi: id('Sesi').optional(),
    id_ruangan: id('Ruangan').optional(),
    nip_pengganti: nip('Dosen pengganti').optional(),
    catatan: z.string().trim().max(500, 'Catatan maksimal 500 karakter').optional(),
  }),

  tolakSchema: z.object({ catatan: teks('Alasan penolakan', 5) }),

  // Admin mengubah langsung
  ubahSchema: z.object({ jenis, ...slotFields, alasan: teks('Alasan', 5) }).superRefine(lengkap({ butuhNipLama: true })),
  cekSchema: z.object({ jenis, ...slotFields }).superRefine(lengkap({ butuhNipLama: true })),
  batalSchema: z.object({ alasan: teks('Alasan pembatalan', 5) }),
};
