const express = require('express');
const router = express.Router();
const pesanController = require('../controllers/pesan.controller');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const { validateRequest } = require('../middlewares/validate.middleware');
const { kirimPesanSchema } = require('../validators/pesan.validator');

router.use(authenticateJWT);

// GET /api/v1/pesan - Kotak masuk & pesan terkirim akun aktif
router.get('/', pesanController.getMessages);

// GET /api/v1/pesan/kontak - Daftar email pengguna terdaftar di database
router.get('/kontak', pesanController.getContacts);

// POST /api/v1/pesan - Kirim pesan ke email terdaftar + notifikasi SMTP keluar
router.post('/', validateRequest(kirimPesanSchema), pesanController.sendMessage);

// PATCH /api/v1/pesan/:id/baca - Tandai pesan masuk sudah dibaca
router.patch('/:id/baca', pesanController.markAsRead);

module.exports = router;
