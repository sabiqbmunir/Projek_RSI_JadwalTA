const express = require('express');
const router = express.Router();
const dokumenController = require('../controllers/dokumen.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { uploadSingleDocument } = require('../middlewares/upload.middleware');
const {
    idParamSchema,
    uploadPendaftaranBodySchema,
    listPendaftaranQuerySchema,
    listRekognisiQuerySchema,
    updateBerkasStatusBodySchema
} = require('../validators/dokumen.validator');

// Dokumen Pendaftaran Mahasiswa
router.get(
    '/pendaftaran',
    authenticateJWT,
    validateRequest(listPendaftaranQuerySchema, 'query'),
    dokumenController.listPendaftaran
);

router.post(
    '/pendaftaran',
    authenticateJWT,
    requireRole('User'),
    uploadSingleDocument,
    validateRequest(uploadPendaftaranBodySchema),
    dokumenController.uploadPendaftaran
);

router.get(
    '/pendaftaran/:id/file',
    authenticateJWT,
    validateRequest(idParamSchema, 'params'),
    dokumenController.downloadPendaftaranFile
);

router.delete(
    '/pendaftaran/:id',
    authenticateJWT,
    requireRole(['User', 'SuperAdmin']),
    validateRequest(idParamSchema, 'params'),
    dokumenController.deletePendaftaran
);

// Update status Dokumen_Pendaftaran (approve / reject) & sinkronkan status Berkas_Pendaftaran - khusus SuperAdmin
router.patch(
    '/pendaftaran/:id/status',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(idParamSchema, 'params'),
    validateRequest(updateBerkasStatusBodySchema),
    dokumenController.updateDokumenPendaftaranStatus
);

// Dokumen Rekognisi Mahasiswa
router.get(
    '/rekognisi',
    authenticateJWT,
    validateRequest(listRekognisiQuerySchema, 'query'),
    dokumenController.listRekognisi
);

router.post(
    '/rekognisi',
    authenticateJWT,
    requireRole('User'),
    uploadSingleDocument,
    dokumenController.uploadRekognisi
);

router.get(
    '/rekognisi/:id/file',
    authenticateJWT,
    validateRequest(idParamSchema, 'params'),
    dokumenController.downloadRekognisiFile
);

router.delete(
    '/rekognisi/:id',
    authenticateJWT,
    requireRole(['User', 'SuperAdmin']),
    validateRequest(idParamSchema, 'params'),
    dokumenController.deleteRekognisi
);

// Update status Rekognisi (approve / reject) - khusus SuperAdmin
router.patch(
    '/rekognisi/:id/status',
    authenticateJWT,
    requireRole('SuperAdmin'),
    validateRequest(idParamSchema, 'params'),
    validateRequest(updateBerkasStatusBodySchema),
    dokumenController.updateRekognisiStatus
);

module.exports = router;
