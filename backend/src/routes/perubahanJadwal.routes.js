/**
 * Pengajuan perubahan jadwal sidang oleh dosen (tabel Reschedule) dan keputusan Admin TA.
 * Perubahan langsung oleh admin ada di jadwal.routes.js (PATCH /jadwal/:id, POST /jadwal/:id/batal).
 */
const express = require('express');
const controller = require('../controllers/perubahanJadwal.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { idParamSchema, ajukanSchema, setujuiSchema, tolakSchema } = require('../validators/perubahanJadwal.validator');

const router = express.Router();
router.use(authenticateJWT);

const superAdmin = requireRole('SuperAdmin');
const dosen = requireRole('Dosen');
const idParam = validateRequest(idParamSchema, 'params');

// Admin: semua pengajuan. Dosen: pengajuannya sendiri.
router.get('/', requireRole(['SuperAdmin', 'Dosen']), controller.list);

router.post('/', dosen, validateRequest(ajukanSchema), controller.ajukan);
router.patch('/:id/tarik', dosen, idParam, controller.tarik);

router.post('/:id/setujui', superAdmin, idParam, validateRequest(setujuiSchema), controller.setujui);
router.post('/:id/tolak', superAdmin, idParam, validateRequest(tolakSchema), controller.tolak);

module.exports = router;
