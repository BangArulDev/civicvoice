const express = require('express');
const { authenticate, authorize } = require('../../common/middleware');
const triageController = require('./controller');

const router = express.Router();

/**
 * GET /triage/queue
 * Antrean triase aduan ('baru' dan 'diverifikasi') untuk Operator dan Admin.
 */
router.get(
  '/queue',
  authenticate,
  authorize('operator', 'admin'),
  triageController.getTriageQueue
);

/**
 * PATCH /triage/:id/verify
 * Verifikasi, tolak, atau ubah kategori/prioritas aduan oleh Operator dan Admin.
 */
router.patch(
  '/:id/verify',
  authenticate,
  authorize('operator', 'admin'),
  triageController.verifyComplaint
);

module.exports = router;
