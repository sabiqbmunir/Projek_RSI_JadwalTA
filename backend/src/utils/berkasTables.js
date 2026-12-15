const JENIS_SIDANG_VALID = Object.freeze(['Sempro', 'Semhas', 'Sidang TA']);

/**
 * Menormalkan varian input jenis_sidang ke nilai baku sistem: 'Sempro', 'Semhas', atau 'Sidang TA'.
 */
function normalizeJenisSidang(value) {
    if (value === undefined || value === null || String(value).trim() === '') {
        return undefined;
    }
    const compact = String(value)
        .toLowerCase()
        .replace(/[^a-z]/g, '');

    if (compact === 'sempro' || compact === 'seminarproposal') {
        return 'Sempro';
    }
    if (compact === 'semhas' || compact === 'seminarhasil') {
        return 'Semhas';
    }
    if (
        compact === 'sidangta' ||
        compact === 'sidang' ||
        compact === 'tugasakhir' ||
        compact === 'sidangakhir' ||
        compact === 'sidangtugasakhir' ||
        compact === 'ta'
    ) {
        return 'Sidang TA';
    }
    return value;
}

const PENDAFTARAN_TABLE_MAP = Object.freeze({
    Sempro: Object.freeze({
        jenisSidang: 'Sempro',
        berkasTable: 'dbo.Berkas_Pendaftaran_Sempro',
        dokumenTable: 'dbo.Dokumen_Pendaftaran_Sempro'
    }),
    Semhas: Object.freeze({
        jenisSidang: 'Semhas',
        berkasTable: 'dbo.Berkas_Pendaftaran_Semhas',
        dokumenTable: 'dbo.Dokumen_Pendaftaran_Semhas'
    }),
    'Sidang TA': Object.freeze({
        jenisSidang: 'Sidang TA',
        berkasTable: 'dbo.Berkas_Pendaftaran_SidangTA',
        dokumenTable: 'dbo.Dokumen_Pendaftaran_SidangTA'
    })
});

/**
 * Memetakan jenis_sidang ke pasangan tabel berkas & dokumen baru melalui whitelist ketat.
 * Menolak nilai tidak dikenal agar tidak pernah menyusun nama tabel dari input mentah.
 */
function resolvePendaftaranTables(rawJenisSidang) {
    const normalized = normalizeJenisSidang(rawJenisSidang);
    const mapped =
        typeof normalized === 'string' && Object.prototype.hasOwnProperty.call(PENDAFTARAN_TABLE_MAP, normalized)
            ? PENDAFTARAN_TABLE_MAP[normalized]
            : null;

    if (!mapped) {
        const err = new Error('Jenis sidang wajib berupa Sempro, Semhas, atau Sidang TA.');
        err.statusCode = 400;
        err.errorCode = 'ERR-VAL-02';
        err.isOperational = true;
        throw err;
    }

    return mapped;
}

module.exports = {
    JENIS_SIDANG_VALID,
    PENDAFTARAN_TABLE_MAP,
    normalizeJenisSidang,
    resolvePendaftaranTables
};
