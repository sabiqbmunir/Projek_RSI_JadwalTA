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

const ALLOWED_DOCUMENT_TYPES = {
    pdf: {
        ext: 'pdf',
        contentType: 'application/pdf',
        mimes: new Set(['application/pdf'])
    },
    doc: {
        ext: 'doc',
        contentType: 'application/msword',
        mimes: new Set(['application/msword', 'application/x-msword'])
    },
    docx: {
        ext: 'docx',
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        mimes: new Set([
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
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
