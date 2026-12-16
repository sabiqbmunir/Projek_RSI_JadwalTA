/**
 * Jadwal penilaian Rekognisi: rentang hari, dosen penilai, dan deadline (tanpa jam/ruangan).
 */
const express = require('express');
const controller = require('../controllers/jadwalRekognisi.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { idParamSchema, createSchema, updateSchema, nilaiSchema } = require('../validators/jadwalRekognisi.validator');

const router = express.Router();
router.use(authenticateJWT);

const superAdmin = requireRole('SuperAdmin');
const idParam = validateRequest(idParamSchema, 'params');

// Admin: semua dokumen. Dosen: tugasnya sendiri. Mahasiswa: dokumennya sendiri.
router.get('/', requireRole(['SuperAdmin', 'Admin', 'User']), controller.list);

router.post('/', superAdmin, validateRequest(createSchema), controller.create);
router.put('/:id', superAdmin, idParam, validateRequest(updateSchema), controller.update);
router.delete('/:id', superAdmin, idParam, controller.remove);

// Dosen yang ditugaskan mengisi hasil penilaian
router.patch('/:id/penilaian', requireRole('Dosen'), idParam, validateRequest(nilaiSchema), controller.nilai);

module.exports = router;
