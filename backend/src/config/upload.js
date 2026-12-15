const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..', '..');
const UPLOADS_ROOT_NAME = 'uploads';
const UPLOADS_DIR = path.join(PROJECT_ROOT, UPLOADS_ROOT_NAME);

const UPLOAD_CATEGORIES = {
    MAHASISWA: 'dokumen_mahasiswa',
    REKOGNISI: 'dokumen_rekognisi'
};

const CATEGORY_DIRS = {
    [UPLOAD_CATEGORIES.MAHASISWA]: path.join(UPLOADS_DIR, UPLOAD_CATEGORIES.MAHASISWA),
    [UPLOAD_CATEGORIES.REKOGNISI]: path.join(UPLOADS_DIR, UPLOAD_CATEGORIES.REKOGNISI)
};

const parsedLimitMb = Number(process.env.UPLOAD_MAX_FILE_SIZE_MB);
const MAX_FILE_SIZE_MB = Number.isFinite(parsedLimitMb) && parsedLimitMb > 0 ? parsedLimitMb : 20;
const MAX_FILE_SIZE_BYTES = Math.floor(MAX_FILE_SIZE_MB * 1024 * 1024);

// MIME generik yang kadang dikirim browser bila OS tidak mengenali ekstensi
// (mis. Word tidak terpasang). Aman diterima karena isi file tetap diverifikasi
// lewat magic bytes di utils/fileStorage.js.
const GENERIC_MIMES = ['', 'application/octet-stream', 'application/x-unknown'];

const ALLOWED_DOCUMENT_TYPES = {
    pdf: {
        ext: 'pdf',
        contentType: 'application/pdf',
        mimes: new Set(['application/pdf', 'application/x-pdf', ...GENERIC_MIMES])
    },
    doc: {
        ext: 'doc',
        contentType: 'application/msword',
        mimes: new Set([
            'application/msword',
            'application/x-msword',
            'application/vnd.ms-word',
            'application/doc',
            'application/ms-doc',
            // Template FORM-TA-03/04 berformat RTF dengan ekstensi .doc
            'application/rtf',
            'text/rtf',
            ...GENERIC_MIMES
        ])
    },
    docx: {
        ext: 'docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        mimes: new Set([
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            ...GENERIC_MIMES
        ])
    }
};

module.exports = {
    PROJECT_ROOT,
    UPLOADS_ROOT_NAME,
    UPLOADS_DIR,
    UPLOAD_CATEGORIES,
    CATEGORY_DIRS,
    MAX_FILE_SIZE_MB,
    MAX_FILE_SIZE_BYTES,
    ALLOWED_DOCUMENT_TYPES
};
