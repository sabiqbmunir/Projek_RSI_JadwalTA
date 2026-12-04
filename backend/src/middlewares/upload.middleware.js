const multer = require('multer');
const { MAX_FILE_SIZE_MB, MAX_FILE_SIZE_BYTES } = require('../config/upload');
const { errorResponse } = require('../utils/response');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
        files: 1
    }
});

/**
 * Middleware multer single-file dengan penanganan MulterError sesuai format JSON API standar.
 */
function uploadSingleDocument(req, res, next) {
    const single = upload.single('file');
    single(req, res, (err) => {
        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return errorResponse(
                    res,
                    `Ukuran file melebihi batas maksimal ${MAX_FILE_SIZE_MB} MB`,
                    [err.message],
                    413,
                    'ERR-UPL-03'
                );
            }
            if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
                return errorResponse(
                    res,
                    'Unggah tepat 1 file melalui field "file"',
                    [err.message],
                    400,
                    'ERR-UPL-01'
                );
            }
            return errorResponse(res, 'Gagal memproses file unggahan', [err.message], 400, 'ERR-UPL-01');
        }

        return next(err);
    });
}

module.exports = {
    uploadSingleDocument
};
