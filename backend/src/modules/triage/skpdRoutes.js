const express = require('express');
const { authenticate, authorize } = require('../../common/middleware');
const triageController = require('./controller');

const router = express.Router();

/**
 * GET /skpd
 * Daftar SKPD aktif tujuan disposisi untuk Operator dan Admin.
 */
router.get(
  '/',
  authenticate,
  authorize('operator', 'admin'),
  triageController.listSkpd
);

/**
 * GET /skpd/tasks
 * Daftar tugas aduan aktif untuk petugas SKPD pengguna.
 */
router.get(
  '/tasks',
  authenticate,
  authorize('skpd'),
  triageController.listSkpdTasks
);

module.exports = router;
