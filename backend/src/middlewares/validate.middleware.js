const { errorResponse } = require('../utils/response');

/**
 * Middleware validasi skema Zod
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} source
 * @param {number} errorStatusCode
 */
function validateRequest(schema, source = 'body', errorStatusCode = 422) {
    return (req, res, next) => {
        // Dukungan skema Joi (dipakai constraint.validator.js). Sebelumnya middleware hanya memanggil
        // schema.parse (Zod), sehingga semua request dengan skema Joi selalu gagal 422.
        if (typeof schema.parse !== 'function' && typeof schema.validate === 'function') {
            const { error, value } = schema.validate(req[source], { abortEarly: false, stripUnknown: false });
            if (error) {
                const formattedErrors = error.details.map((d) => ({
                    field: d.path.join('.'),
                    message: d.message
                }));
                return errorResponse(res, formattedErrors[0]?.message || 'Lengkapi data yang wajib diisi', formattedErrors, errorStatusCode, 'ERR-VAL-02');
            }
            req[source] = value;
            return next();
        }

        try {
            const dataToValidate = req[source];
            const parsed = schema.parse(dataToValidate);
            req[source] = parsed;
            next();
        } catch (err) {
            if (err.errors) {
                const formattedErrors = err.errors.map(e => ({
                    field: e.path.join('.'),
                    message: e.message
                }));

                const firstMsg = formattedErrors[0]?.message || 'Lengkapi data yang wajib diisi';
                return errorResponse(res, firstMsg, formattedErrors, errorStatusCode, 'ERR-VAL-02');
            }

            return errorResponse(res, 'Format data tidak valid', [err.message], errorStatusCode, 'ERR-VAL-01');
        }
    };
}

module.exports = {
    validateRequest
};
