const express = require('express');
const multer = require('multer');
const { authenticate, authorize } = require('../../common/middleware');
const slaController = require('./controller');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
    fields: 10,
    fieldSize: 64 * 1024, // Maks 64 KB per field teks
  },
});

function handleEvidenceUpload(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(422).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Ukuran berkas foto bukti melebihi batas maksimal 5 MB',
            details: [{ field: 'photo', issue: 'file_too_large' }],
          },
        });
      }
      return res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: err.message,
          details: [{ field: 'photo', issue: err.code.toLowerCase() }],
        },
      });
    } else if (err) {
      return next(err);
    }
    next();
  });
}

/**
 * PATCH /complaints/:id/status
 * Ubah status progres penanganan (diterima, diproses, selesai) oleh SKPD pemegang.
 */
router.patch(
  '/:id/status',
  authenticate,
  authorize('skpd'),
  slaController.updateComplaintStatus
);

/**
 * POST /complaints/:id/evidence
 * Unggah foto bukti penyelesaian oleh SKPD pemegang.
 */
router.post(
  '/:id/evidence',
  authenticate,
  authorize('skpd'),
  handleEvidenceUpload,
  slaController.uploadEvidence
);

/**
 * GET /complaints/:id/sla
 * Sisa waktu dan status SLA aduan (operator, admin, atau SKPD pemegang).
 */
router.get(
  '/:id/sla',
  authenticate,
  authorize('operator', 'admin', 'skpd'),
  slaController.getComplaintSla
);

module.exports = router;
