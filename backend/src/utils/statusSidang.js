/**
 * Konstanta & aturan transisi kolom Status_Sidang.[status].
 *
 * Alur status per mahasiswa:
 *   1. Belum Mengikuti Sidang        -> berkas pendaftaran & Turnitin Sempro belum lengkap / belum di-approve
 *   2. Sedang Mengikuti Sempro       -> berkas pendaftaran Sempro DAN Turnitin Sempro berstatus 'approve'
 *   3. Lulus Sidang Sempro           -> SuperAdmin menekan tombol "Lulus" di Daftar Nilai & Kelulusan (tab Sempro)
 *   3a. Sedang Mengikuti Semhas      -> (baris jenis 'Semhas') berkas pendaftaran & Turnitin Semhas berstatus 'approve'
 *   3b. Lulus Semhas                 -> SuperAdmin memutuskan kelulusan Semhas
 *   4. Sedang Mengikuti Sidang Akhir          -> berkas pendaftaran Sidang TA DAN Turnitin Sidang TA berstatus 'approve'
 *   5. Lulus Sidang Akhir                     -> SuperAdmin menekan tombol "Lulus" di Daftar Nilai & Kelulusan (tab Sidang Akhir)
 *   4a. Sedang Mengikuti Sidang Akhir Rekognisi -> berkas pendaftaran SidangTA_Rekognisi berstatus 'approve'
 *   5a. Lulus Sidang Akhir Rekognisi            -> SuperAdmin menekan tombol "Lulus" di Daftar Nilai & Kelulusan (tab Sidang Akhir Rekognisi)
 *
 * Nilai teks HARUS sama persis dengan CHECK constraint CK_Status_Sidang_Status di database.
 */
const STATUS_SIDANG = Object.freeze({
    BELUM: 'Belum Mengikuti Sidang',
    SEDANG_SEMPRO: 'Sedang Mengikuti Sempro',
    LULUS_SEMPRO: 'Lulus Sidang Sempro',
    TIDAK_LULUS_SEMPRO: 'Tidak Lulus Sidang Sempro',
    SEDANG_SEMHAS: 'Sedang Mengikuti Semhas',
    LULUS_SEMHAS: 'Lulus Semhas',
    TIDAK_LULUS_SEMHAS: 'Tidak Lulus Semhas',
    SEDANG_SIDANG_AKHIR: 'Sedang Mengikuti Sidang Akhir',
    LULUS_SIDANG_AKHIR: 'Lulus Sidang Akhir',
    TIDAK_LULUS_SIDANG_AKHIR: 'Tidak Lulus Sidang Akhir',
    SEDANG_SIDANG_AKHIR_REKOGNISI: 'Sedang Mengikuti Sidang Akhir Rekognisi',
    LULUS_SIDANG_AKHIR_REKOGNISI: 'Lulus Sidang Akhir Rekognisi',
    TIDAK_LULUS_SIDANG_AKHIR_REKOGNISI: 'Tidak Lulus Sidang Akhir Rekognisi'
});

const PROGRESS_STATUS_BY_JENIS = Object.freeze({
    Sempro: STATUS_SIDANG.SEDANG_SEMPRO,
    Semhas: STATUS_SIDANG.SEDANG_SEMHAS,
    'Sidang TA': STATUS_SIDANG.SEDANG_SIDANG_AKHIR,
    SidangTA_Rekognisi: STATUS_SIDANG.SEDANG_SIDANG_AKHIR_REKOGNISI
});

const OUTCOME_BY_JENIS = Object.freeze({
    Sempro: Object.freeze({
        lulus: STATUS_SIDANG.LULUS_SEMPRO,
        tidak_lulus: STATUS_SIDANG.TIDAK_LULUS_SEMPRO
    }),
    Semhas: Object.freeze({
        lulus: STATUS_SIDANG.LULUS_SEMHAS,
        tidak_lulus: STATUS_SIDANG.TIDAK_LULUS_SEMHAS
    }),
    'Sidang TA': Object.freeze({
        lulus: STATUS_SIDANG.LULUS_SIDANG_AKHIR,
        tidak_lulus: STATUS_SIDANG.TIDAK_LULUS_SIDANG_AKHIR
    }),
    SidangTA_Rekognisi: Object.freeze({
        lulus: STATUS_SIDANG.LULUS_SIDANG_AKHIR_REKOGNISI,
        tidak_lulus: STATUS_SIDANG.TIDAK_LULUS_SIDANG_AKHIR_REKOGNISI
    })
});

/** Jenis nilai di Detail_Nilai untuk tiap jenis sidang di Jadwal. */
const JENIS_NILAI_BY_JENIS = Object.freeze({
    Sempro: 'Sempro',
    Semhas: 'Semhas',
    'Sidang TA': 'Sidang Akhir',
    SidangTA_Rekognisi: 'SidangTA_Rekognisi'
});

/** Status final (sudah diputuskan SuperAdmin) tidak boleh ditimpa oleh sinkronisasi berkas. */
function isFinalStatus(status) {
    const val = String(status || '').trim();
    return val.startsWith('Lulus ') || val.startsWith('Tidak Lulus ');
}

/** Status yang berarti mahasiswa sudah mendaftar sidang (berkas + Turnitin sudah di-approve). */
function isRegisteredStatus(status) {
    const val = String(status || '').trim();
    return val !== '' && val !== STATUS_SIDANG.BELUM;
}

module.exports = {
    STATUS_SIDANG,
    PROGRESS_STATUS_BY_JENIS,
    OUTCOME_BY_JENIS,
    JENIS_NILAI_BY_JENIS,
    isFinalStatus,
    isRegisteredStatus
};
