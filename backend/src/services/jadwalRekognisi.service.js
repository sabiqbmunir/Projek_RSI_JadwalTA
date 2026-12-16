/**
 * jadwalRekognisi.service.js
 * Aturan jadwal penilaian Rekognisi (revisi dosen): cukup rentang hari, dosen penilai, dan deadline.
 *
 * Alur: mahasiswa unggah -> admin menugaskan dosen + deadline -> dosen menilai -> admin approve/reject.
 */
const repo = require('../repositories/jadwalRekognisi.repository');
const authRepository = require('../repositories/auth.repository');
const { normalizeRole } = require('../middlewares/rbac.middleware');

function galat(message, statusCode, errorCode) {
    const e = new Error(message);
    e.statusCode = statusCode;
    e.errorCode = errorCode;
    e.isOperational = true;
    return e;
}

/** Tanggal hari ini (WIB) berformat YYYY-MM-DD. */
function hariIniWib(now = new Date()) {
    return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const selisihHari = (dari, sampai) => Math.round((Date.parse(sampai) - Date.parse(dari)) / 86400000);

/** Menambahkan status_jadwal, sisa_hari (negatif = lewat deadline), dan terlambat. */
function lengkapi(row, hariIni = hariIniWib()) {
    const dijadwalkan = Boolean(row.id_jadwal_rekognisi);
    const diputuskan = Boolean(row.status_dokumen);
    const acuan = row.tanggal_dinilai || hariIni;
    const terlambat = dijadwalkan && (Boolean(row.hasil) || !diputuskan) && acuan > row.deadline;

    let status;
    if (diputuskan) status = 'Selesai';
    else if (!dijadwalkan) status = 'Belum Dijadwalkan';
    else if (row.hasil) status = 'Sudah Dinilai';
    else if (terlambat) status = 'Terlambat';
    else if (hariIni < row.tanggal_mulai) status = 'Belum Dimulai';
    else status = 'Berjalan';

    return {
        ...row,
        status_jadwal: status,
        terlambat,
        sisa_hari: dijadwalkan && !row.hasil && !diputuskan ? selisihHari(hariIni, row.deadline) : null
    };
}

async function list(actor) {
    const role = normalizeRole(actor?.role);
    if (role === 'SuperAdmin') return (await repo.list()).map((r) => lengkapi(r));
    if (role === 'Admin') return (await repo.list({ nip: actor.nip || '' })).map((r) => lengkapi(r));

    // Mahasiswa baru melihat hasil dan catatan dosen setelah admin memutuskan.
    return (await repo.list({ nim: actor?.nim || '' })).map((r) => {
        const row = lengkapi(r);
        return row.status_dokumen ? row : { ...row, hasil: null, catatan: null };
    });
}

function cekTanggal({ tanggal_mulai: mulai, deadline }) {
    if (deadline < mulai) {
        throw galat('Deadline tidak boleh sebelum tanggal mulai', 422, 'ERR-VAL-02');
    }
    if (deadline < hariIniWib()) {
        throw galat('Deadline tidak boleh tanggal yang sudah lewat', 422, 'ERR-VAL-02');
    }
}

async function cekDosen(nip) {
    if (!(await repo.dosenAda(nip))) throw galat('Dosen tidak ditemukan', 404, 'ERR-DAT-01');
}

const pelaku = (actor) => actor?.email || actor?.nip || 'system';

async function create(data, actor, ip) {
    cekTanggal(data);
    await cekDosen(data.nip);

    const idJadwal = await repo.create({
        idRekognisi: data.id_rekognisi,
        nip: data.nip,
        tanggalMulai: data.tanggal_mulai,
        deadline: data.deadline
    });
    if (!idJadwal) {
        const dok = await repo.findByRekognisi(data.id_rekognisi);
        if (!dok) throw galat('Dokumen rekognisi tidak ditemukan', 404, 'ERR-DAT-01');
        if (dok.status_dokumen) throw galat('Dokumen rekognisi ini sudah diputuskan admin', 409, 'ERR-REK-02');
        throw galat('Dokumen rekognisi ini sudah dijadwalkan', 409, 'ERR-REK-01');
    }

    const row = lengkapi(await repo.findById(idJadwal));
    await authRepository.logAudit(pelaku(actor), 'JADWAL_REKOGNISI_CREATED', ip, {
        id_jadwal_rekognisi: idJadwal, id_rekognisi: row.id_rekognisi, nim: row.nim,
        nip: row.nip, tanggal_mulai: row.tanggal_mulai, deadline: row.deadline
    });
    return row;
}

/** Jadwal yang masih boleh diubah atau dihapus admin. */
async function ambilJadwalTerbuka(idJadwal) {
    const row = await repo.findById(idJadwal);
    if (!row) throw galat('Jadwal rekognisi tidak ditemukan', 404, 'ERR-DAT-01');
    if (row.status_dokumen) throw galat('Dokumen rekognisi ini sudah diputuskan admin', 409, 'ERR-REK-02');
    if (row.hasil) throw galat('Dosen sudah memberi penilaian, jadwal tidak bisa diubah', 409, 'ERR-REK-03');
    return row;
}

const BERUBAH = () => galat('Jadwal baru saja berubah. Segarkan halaman lalu coba lagi.', 409, 'ERR-REK-04');

async function update(idJadwal, data, actor, ip) {
    const lama = await ambilJadwalTerbuka(idJadwal);
    cekTanggal(data);
    await cekDosen(data.nip);

    const ok = await repo.update({
        idJadwal, nip: data.nip, tanggalMulai: data.tanggal_mulai, deadline: data.deadline
    });
    if (!ok) throw BERUBAH();

    await authRepository.logAudit(pelaku(actor), 'JADWAL_REKOGNISI_UPDATED', ip, {
        id_jadwal_rekognisi: idJadwal,
        nim: lama.nim,
        sebelum: { nip: lama.nip, tanggal_mulai: lama.tanggal_mulai, deadline: lama.deadline },
        sesudah: { nip: data.nip, tanggal_mulai: data.tanggal_mulai, deadline: data.deadline }
    });
    return lengkapi(await repo.findById(idJadwal));
}

async function remove(idJadwal, actor, ip) {
    const lama = await ambilJadwalTerbuka(idJadwal);
    if (!(await repo.remove(idJadwal))) throw BERUBAH();
    await authRepository.logAudit(pelaku(actor), 'JADWAL_REKOGNISI_DELETED', ip, {
        id_jadwal_rekognisi: idJadwal, id_rekognisi: lama.id_rekognisi, nim: lama.nim, nip: lama.nip
    });
}

async function nilai(idJadwal, { hasil, catatan }, actor, ip) {
    const row = await repo.findById(idJadwal);
    // Jadwal milik dosen lain dijawab sama dengan jadwal yang tidak ada
    if (!row || !actor?.nip || row.nip !== actor.nip) {
        throw galat('Jadwal rekognisi tidak ditemukan atau bukan tugas Anda', 404, 'ERR-DAT-01');
    }
    if (row.status_dokumen) throw galat('Dokumen rekognisi ini sudah diputuskan admin', 409, 'ERR-REK-02');
    if (hariIniWib() < row.tanggal_mulai) {
        throw galat(`Penilaian baru dibuka pada ${row.tanggal_mulai}`, 409, 'ERR-REK-05');
    }

    if (!(await repo.simpanPenilaian({ idJadwal, nip: actor.nip, hasil, catatan }))) throw BERUBAH();

    const baru = lengkapi(await repo.findById(idJadwal));
    await authRepository.logAudit(pelaku(actor), 'REKOGNISI_DINILAI', ip, {
        id_jadwal_rekognisi: idJadwal, nim: baru.nim, hasil, terlambat: baru.terlambat
    });
    return baru;
}

/** Dipakai sebelum admin approve: dokumen harus sudah dinilai dosen yang ditugaskan. */
async function pastikanSudahDinilai(idRekognisi) {
    const row = await repo.findByRekognisi(idRekognisi);
    if (!row || row.status_dokumen) return; // ditangani pemanggil (tidak ditemukan / sudah direview)
    if (!row.id_jadwal_rekognisi) {
        throw galat('Tugaskan dosen penilai di menu Jadwal Rekognisi sebelum menyetujui dokumen ini', 409, 'ERR-REK-06');
    }
    if (!row.hasil) {
        throw galat(`Dokumen ini belum dinilai oleh ${row.nama_dosen}`, 409, 'ERR-REK-07');
    }
}

async function isPenilai({ nip, idRekognisi }) {
    if (!nip) return false;
    const row = await repo.findByRekognisi(idRekognisi);
    return row?.nip === nip;
}

module.exports = { list, create, update, remove, nilai, pastikanSudahDinilai, isPenilai, lengkapi, hariIniWib };
