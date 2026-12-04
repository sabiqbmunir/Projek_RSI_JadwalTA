const { z } = require('zod');
const { DAFTAR_KEPAKARAN } = require('../utils/kepakaran');

/**
 * Mengubah input string (termasuk pisahan koma) atau array menjadi daftar unik terpotong spasi.
 */
function parseKepakaranInput(val) {
    if (Array.isArray(val)) {
        return [...new Set(val.map((item) => (typeof item === 'string' ? item.trim() : item)).filter((item) => item !== ''))];
    }
    if (typeof val === 'string') {
        return [...new Set(val.split(',').map((item) => item.trim()).filter(Boolean))];
    }
    return val;
}

const dosenNipParamSchema = z.object({
    nip: z
        .string({ required_error: 'NIP dosen wajib diisi' })
        .trim()
        .min(1, { message: 'NIP dosen wajib diisi' })
        .max(25, { message: 'NIP dosen maksimal 25 karakter' })
});

const addDosenKepakaranSchema = z.object({
    kepakaran: z.preprocess(
        parseKepakaranInput,
        z
            .array(
                z.enum([...DAFTAR_KEPAKARAN], {
                    errorMap: () => ({
                        message: `Kepakaran harus salah satu dari: ${DAFTAR_KEPAKARAN.join(', ')}`
                    })
                }),
                {
                    required_error: 'Pilih minimal 1 bidang kepakaran',
                    invalid_type_error: 'Format bidang kepakaran tidak valid'
                }
            )
            .min(1, { message: 'Pilih minimal 1 bidang kepakaran' })
    )
});

module.exports = {
    dosenNipParamSchema,
    addDosenKepakaranSchema
};
