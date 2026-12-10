/**
 * template.routes.js - Routes untuk download template formulir
 */
const express = require('express');
const path = require('path');
const fs = require('fs');

const router = express.Router();

/**
 * GET /api/v1/templates/:filename
 * Download template formulir
 * Public endpoint (tidak perlu auth)
 */
router.get('/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    
    // Whitelist allowed templates untuk security
    const allowedTemplates = [
      'FORM-TA-03-Pendaftaran-Sempro.doc',
      'FORM-TA-04-Pendaftaran-Sidang-TA.doc',
      'FORM-TA-08-Pendaftaran-Sidang-TA.doc',
    ];

    if (!allowedTemplates.includes(filename)) {
      return res.status(404).json({
        status: 'error',
        message: 'Template tidak ditemukan',
        errors: [],
      });
    }

    const filePath = path.join(__dirname, '../../public/templates', filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        status: 'error',
        message: 'File template tidak ditemukan',
        errors: [],
      });
    }

    // Set headers untuk download file .doc
    res.setHeader('Content-Type', 'application/msword');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Send file
    res.sendFile(filePath);
  } catch (error) {
    console.error('Error downloading template:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengunduh template',
      errors: [error.message],
    });
  }
});

/**
 * GET /api/v1/templates
 * List semua template yang tersedia
 * Public endpoint
 */
router.get('/', (req, res) => {
  try {
    const templates = [
      {
        id: 'sempro',
        filename: 'FORM-TA-03-Pendaftaran-Sempro.doc',
        name: 'Form Pendaftaran Seminar Proposal',
        description: 'Template formulir pendaftaran untuk Seminar Proposal (Sempro)',
        downloadUrl: '/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.doc',
        fileType: 'Microsoft Word Document (.doc)',
        size: '~15 KB',
      },
      {
        id: 'sidang-ta',
        filename: 'FORM-TA-08-Pendaftaran-Sidang-TA.doc',
        name: 'Form Pendaftaran Sidang Tugas Akhir (FORM TA-08)',
        description: 'Template formulir pendaftaran resmi untuk Sidang Akhir Tugas Akhir',
        downloadUrl: '/api/v1/templates/FORM-TA-08-Pendaftaran-Sidang-TA.doc',
        fileType: 'Microsoft Word Document (.doc)',
        size: '~26 KB',
      },
    ];

    res.status(200).json({
      status: 'success',
      data: templates,
      message: 'Daftar template berhasil diambil',
      errors: [],
    });
  } catch (error) {
    console.error('Error getting templates:', error);
    res.status(500).json({
      status: 'error',
      message: 'Gagal mengambil daftar template',
      errors: [error.message],
    });
  }
});

module.exports = router;
