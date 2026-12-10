const { errorResponse } = require('../utils/response');

/**
 * Middleware validasi skema Zod
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} source
 * @param {number} errorStatusCode
 */
function validateRequest(schema, source = 'body', errorStatusCode = 422) {
    return (req, res, next) => {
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
