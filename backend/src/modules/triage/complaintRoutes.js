const express = require('express');
const { authenticate, authorize } = require('../../common/middleware');
const triageController = require('./controller');

const router = express.Router();

/**
 * POST /complaints/:id/disposition
 * Disposisi aduan terverifikasi ke SKPD tujuan oleh Operator dan Admin.
 */
router.post(
  '/:id/disposition',
  authenticate,
  authorize('operator', 'admin'),
  triageController.disposeComplaint
);

/**
 * POST /complaints/:id/return
 * Mengembalikan aduan salah alamat dari SKPD pemegang saat ini ke antrean operator.
 */
router.post(
  '/:id/return',
  authenticate,
  authorize('skpd'),
  triageController.returnComplaint
);

module.exports = router;
