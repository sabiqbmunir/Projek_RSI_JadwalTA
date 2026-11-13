const { errorResponse } = require('../utils/response');

/**
 * Normalisasi peran pengguna ke standar sistem
 */
function normalizeRole(role) {
    if (!role) return '';
    const r = role.toLowerCase().trim();
    if (r === 'superadmin' || r === 'admin_dosen_ta') return 'SuperAdmin';
    if (r === 'admin' || r === 'dosen') return 'Admin';
    if (r === 'user' || r === 'mahasiswa') return 'User';
    return role;
}

/**
 * Middleware untuk verifikasi role jika diperlukan
 */
function requireRole(allowedRoles) {
    const rolesArray = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    const normalizedAllowed = rolesArray.map(normalizeRole);

    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return errorResponse(res, 'Anda harus login untuk mengakses endpoint ini', [], 401, 'ERR-AUTH-01');
        }

        const userRole = normalizeRole(req.user.role);

        if (normalizedAllowed.includes(userRole)) {
            return next();
        }

        return errorResponse(
            res,
            'Akses ditolak: Anda tidak memiliki izin untuk resource ini',
            [`Peran '${userRole}' tidak diizinkan.`],
            403,
            'ERR-AUTH-03'
        );
    };
}

module.exports = {
    normalizeRole,
    requireRole
};
