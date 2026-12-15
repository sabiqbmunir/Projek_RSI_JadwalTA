/**
 * constraint.validator.js - Validator untuk constraint jadwal dosen
 */
const Joi = require('joi');

const createConstraintSchema = Joi.object({
  nip: Joi.string().trim().required().messages({
    'string.empty': 'NIP dosen wajib diisi',
    'any.required': 'NIP dosen wajib diisi',
  }),
  tanggal: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Tanggal harus berformat YYYY-MM-DD',
    'any.required': 'Tanggal wajib diisi',
  }),
  sesiIds: Joi.array().items(Joi.number().integer().min(1).max(255)).default([]), // divalidasi lagi terhadap master dbo.Sesi di service
  statusKetersediaan: Joi.string().valid('tersedia', 'diblokir').default('tersedia'),
  blokirSeharian: Joi.boolean().default(false),
  tahap: Joi.string().valid('sempro', 'sidang_akhir', 'keduanya').optional(),
  maksSesiPerHari: Joi.number().integer().min(0).max(9).optional(),
  catatan: Joi.string().trim().max(200).optional().allow(''),
});

const updateConstraintSchema = Joi.object({
  tanggal: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Tanggal harus berformat YYYY-MM-DD',
    'any.required': 'Tanggal wajib diisi',
  }),
  sesiIds: Joi.array().items(Joi.number().integer().min(1).max(255)).default([]), // divalidasi lagi terhadap master dbo.Sesi di service
});

const deleteRangeSchema = Joi.object({
  tanggal_mulai: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Tanggal mulai harus berformat YYYY-MM-DD',
    'any.required': 'Tanggal mulai wajib diisi',
  }),
  tanggal_akhir: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required().messages({
    'string.pattern.base': 'Tanggal akhir harus berformat YYYY-MM-DD',
    'any.required': 'Tanggal akhir wajib diisi',
  }),
});

module.exports = {
  createConstraintSchema,
  updateConstraintSchema,
  deleteRangeSchema,
};
