/**
 * sesi.routes.js - master sesi sidang (jam tiap sesi), dipakai form constraint & generate jadwal.
 */
const express = require('express');
const { authenticateJWT } = require('../middlewares/auth.middleware');
const sesiRepository = require('../repositories/sesi.repository');
const { successResponse } = require('../utils/response');

const router = express.Router();

// GET /api/v1/sesi
router.get('/', authenticateJWT, async (req, res, next) => {
  try {
    const data = await sesiRepository.getSesiList();
    return successResponse(res, data, 'Daftar sesi berhasil diambil');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
