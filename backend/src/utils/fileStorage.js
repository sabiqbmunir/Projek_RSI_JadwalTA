const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
    PROJECT_ROOT,
    UPLOADS_ROOT_NAME,
    UPLOADS_DIR,
    CATEGORY_DIRS,
    MAX_FILE_SIZE_MB,
    MAX_FILE_SIZE_BYTES,
    ALLOWED_DOCUMENT_TYPES
} = require('../config/upload');

const OLE2_DOC_MAGIC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP_LOCAL_HEADER_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

class FileValidationError extends Error {
    constructor(message, statusCode = 400, errorCode = 'ERR-UPL-02') {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.isOperational = true;
    }
}

/**
 * Memastikan folder uploads dan seluruh subfolder kategori tersedia di server.
 */
async function ensureUploadDirectories() {
    await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
    for (const dirPath of Object.values(CATEGORY_DIRS)) {
        await fs.promises.mkdir(dirPath, { recursive: true });
    }
}

/**
 * Membersihkan nama file asli dari karakter kontrol, segmen folder, dan batas panjang NVARCHAR(255).
 */
function sanitizeDisplayFileName(originalName, fallbackExt = 'pdf') {
    const baseName = path.win32.basename(String(originalName || ''));
    const cleaned = baseName
        .replace(/[\x00-\x1f\x7f]/g, '')
        .replace(/[<>:"/\\|?*]+/g, '_')
        .trim();

    if (!cleaned || cleaned === '.' || cleaned === '..') {
        return `dokumen.${fallbackExt}`;
    }

    if (cleaned.length <= 200) {
        return cleaned;
    }

    const ext = path.posix.extname(cleaned);
    const stem = cleaned.slice(0, Math.max(1, 200 - ext.length));
    return `${stem}${ext}`;
}

/**
 * Memverifikasi magic bytes (file signature) sesuai ekstensi yang diharapkan.
 */
function hasValidFileSignature(buffer, ext) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        return false;
    }

    if (ext === 'pdf') {
        let slice = buffer.subarray(0, 32);
        // Lepas UTF-8 BOM opsional sebelum header %PDF-
        if (slice.length >= 3 && slice[0] === 0xef && slice[1] === 0xbb && slice[2] === 0xbf) {
            slice = slice.subarray(3);
        }
        return slice.toString('latin1').trimStart().startsWith('%PDF-');
    }

    if (ext === 'doc') {
        // Word 97-2003 biner (OLE2)
        if (buffer.length >= OLE2_DOC_MAGIC.length &&
            buffer.subarray(0, OLE2_DOC_MAGIC.length).equals(OLE2_DOC_MAGIC)) {
            return true;
        }
        // Dokumen RTF yang disimpan dengan ekstensi .doc (mis. template FORM-TA-03/04)
        return buffer.subarray(0, 16).toString('latin1').replace(/^﻿|^\xEF\xBB\xBF/, '').trimStart().startsWith('{\\rtf');
    }

    if (ext === 'docx') {
        if (buffer.length < 30 || !buffer.subarray(0, 4).equals(ZIP_LOCAL_HEADER_MAGIC)) {
            return false;
        }
        return (
            buffer.includes(Buffer.from('[Content_Types].xml', 'ascii')) &&
            buffer.includes(Buffer.from('word/', 'ascii'))
        );
    }

    return false;
}

/**
 * Validasi berlapis: keberadaan buffer, ukuran, ekstensi, MIME type, dan signature file.
 */
function validateUploadedDocument(file) {
    if (!file || !Buffer.isBuffer(file.buffer)) {
        throw new FileValidationError('File dokumen wajib diunggah', 400, 'ERR-UPL-01');
    }

    if (file.buffer.length === 0) {
        throw new FileValidationError('File yang diunggah kosong (0 byte)', 400, 'ERR-UPL-02');
    }

    if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
        throw new FileValidationError(
            `Ukuran file melebihi batas maksimal ${MAX_FILE_SIZE_MB} MB`,
            413,
            'ERR-UPL-03'
        );
    }

    const baseName = path.win32.basename(String(file.originalname || ''));
    const extWithDot = path.posix.extname(baseName).toLowerCase();
    const ext = extWithDot.startsWith('.') ? extWithDot.slice(1) : extWithDot;

    const typeSpec = ALLOWED_DOCUMENT_TYPES[ext];
    if (!typeSpec) {
        throw new FileValidationError(
            'Ekstensi file tidak diizinkan. Hanya file PDF, DOC, atau DOCX yang diperbolehkan.',
            422,
            'ERR-UPL-04'
        );
    }

    const normalizedMime = String(file.mimetype || '')
        .split(';')[0]
        .trim()
        .toLowerCase();

    if (!typeSpec.mimes.has(normalizedMime)) {
        throw new FileValidationError(
            `Tipe MIME file (${normalizedMime || 'tidak diketahui'}) tidak sesuai dengan format ${ext.toUpperCase()}.`,
            422,
            'ERR-UPL-05'
        );
    }

    if (!hasValidFileSignature(file.buffer, ext)) {
        throw new FileValidationError(
            `Isi/signature file tidak valid sebagai dokumen ${ext.toUpperCase()}.`,
            422,
            'ERR-UPL-06'
        );
    }

    return {
        ext,
        contentType: typeSpec.contentType,
        namaFile: sanitizeDisplayFileName(baseName, ext),
        ukuranFile: file.buffer.length
    };
}

/**
 * Menyimpan file buffer secara unik ke uploads/<kategori>/<uuid>.<ext> (tanpa menimpa file lama).
 */
async function saveUploadedFile({ file, category }) {
    const targetDir = CATEGORY_DIRS[category];
    if (!targetDir) {
        throw new FileValidationError('Kategori folder penyimpanan tidak dikenal', 400, 'ERR-UPL-07');
    }

    const validated = validateUploadedDocument(file);
    await ensureUploadDirectories();

    const uniqueFileName = `${crypto.randomUUID()}.${validated.ext}`;
    const relativePath = `${UPLOADS_ROOT_NAME}/${category}/${uniqueFileName}`;
    const absolutePath = path.resolve(targetDir, uniqueFileName);

    // Pastikan path tetap berada strictly di dalam folder kategori yang diizinkan
    const relCheck = path.relative(targetDir, absolutePath);
    if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        throw new FileValidationError('Path tujuan penyimpanan tidak aman', 400, 'ERR-UPL-08');
    }

    await fs.promises.writeFile(absolutePath, file.buffer, { flag: 'wx' });

    return {
        ...validated,
        lokasiFile: relativePath,
        absolutePath
    };
}

/**
 * Mengubah lokasi_file relatif dari database menjadi path absolut terverifikasi di dalam uploads/.
 * Mencegah path traversal (../, C:\, \\unc, null byte).
 */
function resolveSafeStoredPath(relativeLokasiFile) {
    if (!relativeLokasiFile || typeof relativeLokasiFile !== 'string') {
        throw new FileValidationError('Lokasi file tidak valid', 400, 'ERR-UPL-09');
    }

    if (
        relativeLokasiFile.includes('\0') ||
        /^[a-zA-Z]:/.test(relativeLokasiFile) ||
        relativeLokasiFile.startsWith('\\\\')
    ) {
        throw new FileValidationError('Akses lokasi file tidak diizinkan', 403, 'ERR-UPL-10');
    }

    const normalized = relativeLokasiFile.replace(/^[/\\]+/, '').replace(/\\/g, '/');
    const resolved = path.resolve(PROJECT_ROOT, normalized);
    const relFromUploads = path.relative(UPLOADS_DIR, resolved);

    if (!relFromUploads || relFromUploads.startsWith('..') || path.isAbsolute(relFromUploads)) {
        throw new FileValidationError('Akses file di luar direktori uploads ditolak', 403, 'ERR-UPL-10');
    }

    return resolved;
}

/**
 * Mengecek apakah file fisik benar-benar ada di dalam folder uploads/.
 */
function storedFileExists(relativeLokasiFile) {
    try {
        const resolved = resolveSafeStoredPath(relativeLokasiFile);
        return fs.existsSync(resolved) && fs.statSync(resolved).isFile();
    } catch {
        return false;
    }
}

/**
 * Menghapus file fisik dengan aman (mengabaikan ENOENT jika data lama belum memiliki file fisik).
 */
async function deleteStoredFileIfExists(relativeLokasiFile) {
    const resolved = resolveSafeStoredPath(relativeLokasiFile);
    try {
        await fs.promises.unlink(resolved);
        return true;
    } catch (err) {
        if (err && err.code === 'ENOENT') {
            return false;
        }
        throw err;
    }
}

function getContentTypeForExtension(ext) {
    const normalized = String(ext || '').trim().toLowerCase().replace(/^\./, '');
    return ALLOWED_DOCUMENT_TYPES[normalized]?.contentType || 'application/octet-stream';
}

function buildContentDisposition(mode, displayName) {
    const dispositionType = mode === 'inline' ? 'inline' : 'attachment';
    const cleanName = sanitizeDisplayFileName(displayName, 'bin');
    const asciiFallback = cleanName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
    const utf8Encoded = encodeURIComponent(cleanName);
    return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}

module.exports = {
    FileValidationError,
    ensureUploadDirectories,
    sanitizeDisplayFileName,
    hasValidFileSignature,
    validateUploadedDocument,
    saveUploadedFile,
    resolveSafeStoredPath,
    storedFileExists,
    deleteStoredFileIfExists,
    getContentTypeForExtension,
    buildContentDisposition
};
