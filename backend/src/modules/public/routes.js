const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../../common/config');
const publicController = require('./controller');

const router = express.Router();

const publicRateLimitStore = new rateLimit.MemoryStore();

// Rate limit khusus rute publik (dapat diatur lewat PUBLIC_RATE_LIMIT, bawaan 300 req/menit per IP)
const publicRateLimiter = rateLimit({
  windowMs: config.rateLimit.publicWindowMs || 60 * 1000,
  limit: () => parseInt(process.env.PUBLIC_RATE_LIMIT, 10) || config.rateLimit.publicMax || 300,
  store: publicRateLimitStore,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Melebihi batas permintaan publik per menit, silakan coba sebentar lagi',
      details: [],
    },
  },
});

router.use(publicRateLimiter);

router.get('/heatmap', publicController.getHeatmap);
router.get('/summary', publicController.getSummary);
router.get('/complaints', publicController.listPublicComplaints);
router.get('/complaints/:id', publicController.getPublicComplaint);
router.get('/export.csv', publicController.exportPublicCsv);

module.exports = router;
module.exports.resetPublicRateLimit = () => publicRateLimitStore.resetAll();
