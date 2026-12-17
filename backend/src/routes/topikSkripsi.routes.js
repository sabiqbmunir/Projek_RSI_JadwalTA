const express = require('express');
const router = express.Router();
const topikSkripsiController = require('../controllers/topikSkripsi.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/rbac.middleware');

/**
 * @swagger
 * tags:
 *   name: Topik Skripsi
 *   description: Manajemen topik/kepakaran skripsi mahasiswa
 */

/**
 * @swagger
 * /api/topik-skripsi/mahasiswa:
 *   get:
 *     summary: Mendapatkan daftar mahasiswa beserta topik kepakaran
 *     tags: [Topik Skripsi]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: per_page
 *         schema:
 *           type: integer
 *           default: 15
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Daftar mahasiswa berhasil diambil
 */
router.get(
    '/mahasiswa',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    topikSkripsiController.getMahasiswaWithTopik
);

/**
 * @swagger
 * /api/topik-skripsi/kepakaran:
 *   get:
 *     summary: Mendapatkan daftar kepakaran yang tersedia
 *     tags: [Topik Skripsi]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Daftar kepakaran berhasil diambil
 */
router.get(
    '/kepakaran',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    topikSkripsiController.getAvailableKepakaran
);

/**
 * @swagger
 * /api/topik-skripsi/{nim}:
 *   get:
 *     summary: Mendapatkan topik kepakaran mahasiswa berdasarkan NIM
 *     tags: [Topik Skripsi]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: nim
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Topik kepakaran ditemukan
 *       404:
 *         description: Topik kepakaran belum diisi
 */
router.get(
    '/:nim',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    topikSkripsiController.getTopikByNim
);

/**
 * @swagger
 * /api/topik-skripsi/{nim}:
 *   put:
 *     summary: Update atau insert topik kepakaran mahasiswa
 *     tags: [Topik Skripsi]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: nim
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - topik
 *             properties:
 *               topik:
 *                 type: string
 *                 example: DIKE
 *                 description: Salah satu dari ISHC, CSE, DIKE, Cyber Security, Enterprise Architecture
 *     responses:
 *       200:
 *         description: Topik kepakaran berhasil diperbarui/ditambahkan
 *       400:
 *         description: Validasi error
 */
router.put(
    '/:nim',
    authenticateJWT,
    requireRole(['SuperAdmin', 'Admin']),
    topikSkripsiController.updateTopikSkripsi
);

module.exports = router;
