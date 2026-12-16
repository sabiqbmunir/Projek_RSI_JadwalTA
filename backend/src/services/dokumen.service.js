const fs = require('fs');
const dokumenRepository = require('../repositories/dokumen.repository');
const authRepository = require('../repositories/auth.repository');
const jadwalRekognisiService = require('./jadwalRekognisi.service');
const { UPLOAD_CATEGORIES } = require('../config/upload');
const { normalizeRole } = require('../middlewares/rbac.middleware');
const { STATUS_SIDANG } = require('../utils/statusSidang');
const {
    saveUploadedFile,
    resolveSafeStoredPath,
    storedFileExists,
    deleteStoredFileIfExists,
    getContentTypeForExtension,
    buildContentDisposition
} = require('../utils/fileStorage');

class AppError extends Error {
    constructor(message, statusCode = 400, errorCode = null) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

function serializeDocumentRecord(row) {
    // Check if document has been reviewed (status update happened after upload)
    const tanggalUpload = row.tanggal_upload ? new Date(row.tanggal_upload).getTime() : null;
    const tanggalStatusUpdate = row.tanggal_status_update ? new Date(row.tanggal_status_update).getTime() : null;
    
    // Document is considered "reviewed" if it has a status update timestamp and 
    // the upload time is not newer than the status update time
    const isReviewed = Boolean(tanggalStatusUpdate && tanggalUpload && tanggalUpload <= tanggalStatusUpdate);
    
    return {
        ...row,
        ukuran_file: Number(row.ukuran_file || 0),
        file_exists: storedFileExists(row.lokasi_file),
        is_reviewed: isReviewed
    };
}

class DokumenService {
    async ensureAuthorizedToReadNim({ actor, targetNim }) {
        const role = normalizeRole(actor?.role);

        if (role === 'SuperAdmin') {
            return;
        }
        if (role === 'User') {
            if (!actor?.nim || actor.nim !== targetNim) {
                throw new AppError('Anda tidak memiliki izin mengakses dokumen milik mahasiswa lain', 403, 'ERR-AUTH-03');
            }
            return;
        }
        if (role === 'Admin') {
            const allowed = await dokumenRepository.isDosenTerkaitMahasiswa({
                nip: actor?.nip,
                nim: targetNim
            });
            if (!allowed) {
                throw new AppError('Anda hanya dapat mengakses dokumen mahasiswa bimbingan atau ujian Anda', 403, 'ERR-AUTH-03');
            }
            return;
        }

        throw new AppError('Akses dokumen ditolak', 403, 'ERR-AUTH-03');
    }

    /**
     * Upload file pendaftaran mahasiswa ke uploads/dokumen_mahasiswa/ dan catat ke tabel dokumen sesuai jenis sidang.
     * Jika dokumen dengan jenis_dokumen yang sama sudah ada dan berstatus 'reject', dokumen lama akan dihapus
     * dan diganti dengan dokumen baru (re-upload). Jika statusnya bukan 'reject', akan mengembalikan error.
     * 
     * Validasi tambahan:
     * - Untuk Semhas & Sidang TA: mahasiswa harus sudah lulus Sempro
     */
    async uploadDokumenPendaftaran({ actor, file, jenisSidang, jenisDokumen, ip = '127.0.0.1' }) {
        if (!actor?.nim) {
            throw new AppError('Hanya akun mahasiswa dengan NIM valid yang dapat mengunggah dokumen', 403, 'ERR-AUTH-03');
        }

        // Validasi status mahasiswa untuk Semhas & Sidang TA (keduanya mensyaratkan lulus Sempro)
        if (jenisSidang === 'Sidang TA' || jenisSidang === 'Semhas') {
            const statusSempro = await dokumenRepository.getStatusMahasiswa({
                nim: actor.nim,
                jenisSidang: 'Sempro'
            });

            if (!statusSempro || !statusSempro.status) {
                throw new AppError(
                    'Berkas tidak terupload karena status Anda tidak memenuhi syarat. Anda belum terdaftar di Status Sidang Sempro.',
                    403,
                    'ERR-STATUS-NOT-ELIGIBLE'
                );
            }

            // Mahasiswa harus sudah LULUS Sempro untuk upload Sidang TA.
            // (Sebelumnya memakai .includes('lulus') sehingga status "Tidak Lulus Sidang Sempro" ikut lolos.)
            if (String(statusSempro.status || '').trim() !== STATUS_SIDANG.LULUS_SEMPRO) {
                throw new AppError(
                    `Berkas tidak terupload karena status Anda tidak memenuhi syarat. Anda harus lulus Sidang Sempro terlebih dahulu sebelum dapat mengupload berkas ${jenisSidang}.`,
                    403,
                    'ERR-STATUS-NOT-ELIGIBLE'
                );
            }
        }

        const saved = await saveUploadedFile({
            file,
            category: UPLOAD_CATEGORIES.MAHASISWA
        });

        try {
            const dbResult = await dokumenRepository.createDokumenPendaftaran({
                nim: actor.nim,
                jenisSidang,
                jenisDokumen,
                namaFile: saved.namaFile,
                lokasiFile: saved.lokasiFile,
                ekstensiFile: saved.ext,
                ukuranFile: saved.ukuranFile
            });

            if (dbResult.outcome === 'MAHASISWA_NOT_FOUND') {
                await deleteStoredFileIfExists(saved.lokasiFile).catch(() => {});
                throw new AppError('Data mahasiswa tidak ditemukan di database', 404, 'ERR-DAT-01');
            }

            if (dbResult.outcome === 'DUPLICATE_DOCUMENT_TYPE') {
                await deleteStoredFileIfExists(saved.lokasiFile).catch(() => {});
                const statusLabel = String(dbResult.currentStatus || 'Unknown').trim();
                throw new AppError(
                    `Dokumen "${jenisDokumen}" sudah ada dengan status "${statusLabel}". Hanya dokumen berstatus "reject" yang dapat diupload ulang secara otomatis. Untuk mengganti dokumen dengan status lain, silakan hapus dokumen terlebih dahulu.`,
                    409,
                    'ERR-DOC-DUPLICATE'
                );
            }

            const isReupload = dbResult.outcome === 'REUPLOADED';
            const auditAction = isReupload ? 'DOKUMEN_PENDAFTARAN_REUPLOADED' : 'DOKUMEN_PENDAFTARAN_UPLOADED';

            const auditPayload = {
                id_dokumen: dbResult.record.id_dokumen,
                id_berkas: dbResult.record.id_berkas,
                nim: actor.nim,
                jenis_sidang: jenisSidang,
                jenis_dokumen: jenisDokumen,
                nama_file: saved.namaFile,
                lokasi_file: saved.lokasiFile,
                ukuran_file: saved.ukuranFile
            };

            if (isReupload && dbResult.oldDocument) {
                auditPayload.old_id_dokumen = dbResult.oldDocument.id_dokumen;
                auditPayload.old_nama_file = dbResult.oldDocument.nama_file;
                auditPayload.old_lokasi_file = dbResult.oldDocument.lokasi_file;
                auditPayload.old_status = dbResult.oldDocument.status;
                auditPayload.old_tanggal_upload = dbResult.oldDocument.tanggal_upload;
                auditPayload.physical_deleted = dbResult.physicalDeleted;
            }

            await authRepository.logAudit(actor.email || actor.nim, auditAction, ip, auditPayload);

            return serializeDocumentRecord(dbResult.record);
        } catch (err) {
            // Cegah orphan file bila transaksi database gagal
            await deleteStoredFileIfExists(saved.lokasiFile).catch(() => {});
            throw err;
        }
    }

    /**
     * Upload file rekognisi mahasiswa ke uploads/dokumen_rekognisi/ dan catat ke Rekognisi.
     * 
     * Validasi:
     * - Mahasiswa harus sudah lulus Sempro
     */
    async uploadRekognisi({ actor, file, ip = '127.0.0.1' }) {
        if (!actor?.nim) {
            throw new AppError('Hanya akun mahasiswa dengan NIM valid yang dapat mengunggah bukti rekognisi', 403, 'ERR-AUTH-03');
        }

        // Validasi status mahasiswa: harus sudah lulus Sempro
        const statusSempro = await dokumenRepository.getStatusMahasiswa({
            nim: actor.nim,
            jenisSidang: 'Sempro'
        });

        if (!statusSempro || !statusSempro.status) {
            throw new AppError(
                'Berkas tidak terupload karena status Anda tidak memenuhi syarat. Anda belum terdaftar di Status Sidang Sempro.',
                403,
                'ERR-STATUS-NOT-ELIGIBLE'
            );
        }

        // Mahasiswa harus sudah LULUS Sempro untuk upload Rekognisi
        // (bug lama: "Tidak Lulus Sidang Sempro" juga mengandung kata "lulus").
        if (String(statusSempro.status || '').trim() !== STATUS_SIDANG.LULUS_SEMPRO) {
            throw new AppError(
                'Berkas tidak terupload karena status Anda tidak memenuhi syarat. Anda harus lulus Sidang Sempro terlebih dahulu sebelum dapat mengupload dokumen Rekognisi.',
                403,
                'ERR-STATUS-NOT-ELIGIBLE'
            );
        }

        const saved = await saveUploadedFile({
            file,
            category: UPLOAD_CATEGORIES.REKOGNISI
        });

        try {
            const dbResult = await dokumenRepository.createRekognisi({
                nim: actor.nim,
                namaFile: saved.namaFile,
                lokasiFile: saved.lokasiFile,
                ekstensiFile: saved.ext,
                ukuranFile: saved.ukuranFile
            });

            if (dbResult.outcome === 'MAHASISWA_NOT_FOUND') {
                await deleteStoredFileIfExists(saved.lokasiFile).catch(() => {});
                throw new AppError('Data mahasiswa tidak ditemukan di database', 404, 'ERR-DAT-01');
            }

            await authRepository.logAudit(actor.email || actor.nim, 'DOKUMEN_REKOGNISI_UPLOADED', ip, {
                id_rekognisi: dbResult.record.id_rekognisi,
                nim: actor.nim,
                nama_file: saved.namaFile,
                lokasi_file: saved.lokasiFile,
                ukuran_file: saved.ukuranFile
            });

            return serializeDocumentRecord(dbResult.record);
        } catch (err) {
            // Cegah orphan file bila transaksi database gagal
            await deleteStoredFileIfExists(saved.lokasiFile).catch(() => {});
            throw err;
        }
    }

    async listDokumenPendaftaran({ actor, filters = {} }) {
        const role = normalizeRole(actor?.role);
        const rows = await dokumenRepository.listDokumenPendaftaran({
            role,
            actorNim: actor?.nim,
            actorNip: actor?.nip,
            nim: filters.nim,
            jenisSidang: filters.jenis_sidang,
            jenisDokumen: filters.jenis_dokumen
        });
        return rows.map(serializeDocumentRecord);
    }

    async listRekognisi({ actor, filters = {} }) {
        const role = normalizeRole(actor?.role);
        const rows = await dokumenRepository.listRekognisi({
            role,
            actorNim: actor?.nim,
            actorNip: actor?.nip,
            nim: filters.nim
        });
        return rows.map(serializeDocumentRecord);
    }

    async prepareFileStreamPayload({ record, actor, requestedMode }) {
        try {
            await this.ensureAuthorizedToReadNim({ actor, targetNim: record.nim });
        } catch (err) {
            // Dosen penilai rekognisi boleh membuka dokumen yang ditugaskan walau bukan pembimbing/penguji
            const bolehMenilai = record.id_rekognisi && normalizeRole(actor?.role) === 'Admin'
                && await jadwalRekognisiService.isPenilai({ nip: actor?.nip, idRekognisi: record.id_rekognisi });
            if (!bolehMenilai) throw err;
        }

        const absolutePath = resolveSafeStoredPath(record.lokasi_file);
        let stat;
        try {
            stat = await fs.promises.stat(absolutePath);
        } catch (err) {
            if (err && err.code === 'ENOENT') {
                throw new AppError('File fisik dokumen tidak ditemukan di folder server', 404, 'ERR-DOC-02');
            }
            throw err;
        }

        if (!stat.isFile()) {
            throw new AppError('Target lokasi bukan berupa file yang valid', 404, 'ERR-DOC-02');
        }

        const ext = String(record.ekstensi_file || '').toLowerCase();
        const effectiveMode = ext === 'pdf' && requestedMode !== 'download' ? 'inline' : 'attachment';

        return {
            absolutePath,
            contentType: getContentTypeForExtension(ext),
            contentDisposition: buildContentDisposition(effectiveMode, record.nama_file)
        };
    }

    async getDokumenPendaftaranFile({ idDokumen, jenisSidang, actor, mode }) {
        const record = await dokumenRepository.findDokumenPendaftaranById(idDokumen, jenisSidang);
        if (!record) {
            throw new AppError('Dokumen pendaftaran tidak ditemukan', 404, 'ERR-DAT-01');
        }
        return await this.prepareFileStreamPayload({ record, actor, requestedMode: mode });
    }

    async getRekognisiFile({ idRekognisi, actor, mode }) {
        const record = await dokumenRepository.findRekognisiById(idRekognisi);
        if (!record) {
            throw new AppError('Dokumen rekognisi tidak ditemukan', 404, 'ERR-DAT-01');
        }
        return await this.prepareFileStreamPayload({ record, actor, requestedMode: mode });
    }

    async deleteDokumenPendaftaran({ idDokumen, jenisSidang, actor, ip = '127.0.0.1' }) {
        const actorRole = normalizeRole(actor?.role);
        if (actorRole !== 'SuperAdmin' && actorRole !== 'User') {
            throw new AppError('Anda tidak memiliki izin untuk menghapus dokumen pendaftaran', 403, 'ERR-AUTH-03');
        }

        const result = await dokumenRepository.deleteDokumenPendaftaranAtomic({
            idDokumen,
            jenisSidang,
            actorRole,
            actorNim: actor?.nim
        });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Dokumen pendaftaran tidak ditemukan', 404, 'ERR-DAT-01');
        }
        if (result.outcome === 'FORBIDDEN') {
            throw new AppError('Anda tidak memiliki izin menghapus dokumen milik mahasiswa lain', 403, 'ERR-AUTH-03');
        }

        await authRepository.logAudit(actor?.email || actor?.nim || 'system', 'DOKUMEN_PENDAFTARAN_DELETED', ip, {
            id_dokumen: idDokumen,
            id_berkas: result.record.id_berkas,
            nim: result.record.nim,
            jenis_sidang: result.record.jenis_sidang,
            nama_file: result.record.nama_file,
            lokasi_file: result.record.lokasi_file,
            physical_deleted: result.physicalDeleted
        });

        return {
            id_dokumen: idDokumen,
            jenis_sidang: result.record.jenis_sidang,
            nama_file: result.record.nama_file,
            physical_deleted: result.physicalDeleted
        };
    }

    async deleteRekognisi({ idRekognisi, actor, ip = '127.0.0.1' }) {
        const actorRole = normalizeRole(actor?.role);
        if (actorRole !== 'SuperAdmin' && actorRole !== 'User') {
            throw new AppError('Anda tidak memiliki izin untuk menghapus dokumen rekognisi', 403, 'ERR-AUTH-03');
        }

        const result = await dokumenRepository.deleteRekognisiAtomic({
            idRekognisi,
            actorRole,
            actorNim: actor?.nim
        });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Dokumen rekognisi tidak ditemukan', 404, 'ERR-DAT-01');
        }
        if (result.outcome === 'FORBIDDEN') {
            throw new AppError('Anda tidak memiliki izin menghapus dokumen milik mahasiswa lain', 403, 'ERR-AUTH-03');
        }

        await authRepository.logAudit(actor?.email || actor?.nim || 'system', 'DOKUMEN_REKOGNISI_DELETED', ip, {
            id_rekognisi: idRekognisi,
            nim: result.record.nim,
            nama_file: result.record.nama_file,
            lokasi_file: result.record.lokasi_file,
            physical_deleted: result.physicalDeleted
        });

        return {
            id_rekognisi: idRekognisi,
            nama_file: result.record.nama_file,
            physical_deleted: result.physicalDeleted
        };
    }

    /**
     * Memperbarui status dokumen pendaftaran ('approve' atau 'reject') oleh SuperAdmin
     * dan otomatis menyinkronkan status berkas induk pada jenis sidang terkait.
     */
    async updateDokumenPendaftaranStatus({ idDokumen, jenisSidang, status, actor, ip = '127.0.0.1' }) {
        const result = await dokumenRepository.updateDokumenPendaftaranStatus({
            idDokumen,
            jenisSidang,
            status
        });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Dokumen pendaftaran tidak ditemukan', 404, 'ERR-DAT-01');
        }

        if (result.outcome === 'ALREADY_REVIEWED') {
            throw new AppError(
                result.message || 'Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.',
                409,
                'ERR-DOC-ALREADY-REVIEWED'
            );
        }

        const payload = {
            ...result.record,
            nim: result.berkas.nim,
            jenis_sidang: result.berkas.jenis_sidang,
            status_berkas: result.berkas.status
        };

        await authRepository.logAudit(actor?.email || 'system', 'DOKUMEN_STATUS_UPDATED', ip, {
            id_dokumen: idDokumen,
            id_berkas: payload.id_berkas,
            nim: payload.nim,
            jenis_sidang: payload.jenis_sidang,
            jenis_dokumen: payload.jenis_dokumen,
            previous_status: result.previousStatus,
            status,
            status_berkas: payload.status_berkas
        });

        return payload;
    }

    /**
     * Memperbarui status Rekognisi ('approve' atau 'reject') oleh SuperAdmin.
     * Jika di-approve, otomatis update Status_Sidang ke "Lulus Sidang Akhir".
     */
    async updateRekognisiStatus({ idRekognisi, status, actor, ip = '127.0.0.1' }) {
        if (status === 'approve') {
            await jadwalRekognisiService.pastikanSudahDinilai(idRekognisi);
        }

        const result = await dokumenRepository.updateRekognisiStatus({ idRekognisi, status });

        if (result.outcome === 'NOT_FOUND') {
            throw new AppError('Data dokumen rekognisi tidak ditemukan', 404, 'ERR-DAT-01');
        }

        if (result.outcome === 'ALREADY_REVIEWED') {
            throw new AppError(
                result.message || 'Dokumen ini sudah direview. Status hanya bisa diubah setelah mahasiswa mengupload ulang dokumen.',
                409,
                'ERR-DOC-ALREADY-REVIEWED'
            );
        }

        const auditPayload = {
            id_rekognisi: idRekognisi,
            nim: result.record.nim,
            nama_file: result.record.nama_file,
            previous_status: result.previousStatus,
            status
        };
        
        // Jika approve, tambahkan info status sidang ke audit log
        if (status === 'approve') {
            auditPayload.auto_updated_status_sidang = 'Lulus Sidang Akhir';
            auditPayload.note = 'Status Sidang otomatis diupdate ke "Lulus Sidang Akhir" karena rekognisi di-approve';
        }

        await authRepository.logAudit(actor?.email || 'system', 'REKOGNISI_STATUS_UPDATED', ip, auditPayload);

        return result.record;
    }
}

module.exports = new DokumenService();
