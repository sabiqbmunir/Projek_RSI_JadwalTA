const { errorResponse } = require('../utils/response');

function errorHandler(err, req, res, next) {
    console.error('Unhandled Error:', err);

    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || 500;
    const message = err.isOperational ? err.message : 'Layanan tidak tersedia. Silakan coba lagi.';
    const errorCode = err.errorCode || 'ERR-SYS-01';

    // Jangan bocorkan pesan error internal (mis. teks error SQL Server) ke klien
    const errors = err.isOperational ? [err.message] : [];
    return errorResponse(res, message, errors, statusCode, errorCode);
}

module.exports = {
    errorHandler
};
