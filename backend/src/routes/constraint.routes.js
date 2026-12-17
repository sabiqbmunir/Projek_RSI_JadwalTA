/**
 * constraint.routes.js - halangan dosen (menu "Constraint Jadwal Dosen").
 * Dosen dianggap selalu tersedia; yang dicatat hanya kapan dosen berhalangan.
 */
const express = require('express');
const controller = require('../controllers/constraint.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { createConstraintSchema, idParamSchema } = require('../validators/constraint.validator');

const router = express.Router();

// GET /api/v1/constraint?nip=&tanggal_mulai=&tanggal_akhir= - daftar halangan
router.get('/', authenticateJWT, requireRole(['SuperAdmin', 'Dosen']), controller.getConstraintList);

// POST /api/v1/constraint - catat halangan (seharian atau sesi tertentu, satu tanggal atau rentang)
router.post('/', authenticateJWT, requireRole('SuperAdmin'), validateRequest(createConstraintSchema), controller.createConstraint);

// DELETE /api/v1/constraint/:id - hapus halangan
router.delete('/:id', authenticateJWT, requireRole('SuperAdmin'), validateRequest(idParamSchema, 'params'), controller.deleteConstraint);

module.exports = router;
