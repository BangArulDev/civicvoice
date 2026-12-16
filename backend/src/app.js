const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./common/config');
const { errorHandler, notFound } = require('./common/middleware');
const pool = require('./db/pool');

// Impor router modul
const authRouter = require('./modules/auth/routes');
const adminRouter = require('./modules/admin/routes');
const complaintRouter = require('./modules/complaint/routes');
const categoryRouter = require('./modules/complaint/categoryRoutes');
const triageRouter = require('./modules/triage/routes');
const complaintTriageRouter = require('./modules/triage/complaintRoutes');
const skpdTriageRouter = require('./modules/triage/skpdRoutes');
const slaRouter = require('./modules/sla/routes');
const notifierRouter = require('./modules/notifier/routes');
const publicRouter = require('./modules/public/routes');

const app = express();

// 1. Keamanan Header HTTP (Helmet dengan konfigurasi default: CORP same-origin)
app.use(helmet());

// 2. Akses Lintas Domain (CORS)
// Selalu kirim sebagai array agar library `cors` memverifikasi Origin secara ketat
// dan tidak memancarkan header Access-Control-Allow-Origin untuk origin yang tidak terdaftar.
const allowedCorsOrigins = config.corsOrigin
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedCorsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    credentials: true,
  })
);

// 3. Penyajian Berkas Unggahan Statis (/uploads)
// Menambahkan header Cross-Origin-Resource-Policy: cross-origin KHUSUS pada route ini saja,
// agar berkas foto dari port 3000 dapat dimuat dengan aman di browser halaman frontend (port 3001).
// Header X-Content-Type-Options: nosniff juga disertakan untuk mencegah MIME-sniffing.
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(config.uploadDir)
);

// 4. Parsing Request Body (JSON & URL-Encoded) dengan batas ukuran aman (10 MB)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 5. Pembatasan Laju Permintaan Umum (Rate Limiter)
// Dikecualikan saat mode test agar tidak menghambat pengujian otomatis
if (config.env !== 'test') {
  const generalLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Melebihi batas permintaan, silakan coba lagi beberapa saat lagi',
        details: [],
      },
    },
  });
  app.use(generalLimiter);
}

// 6. Router API dengan Prefix /api/v1
const apiV1Router = express.Router();

/**
 * GET /api/v1/health
 * Memeriksa status kesehatan server dan koneksi PostgreSQL + PostGIS.
 */
apiV1Router.get('/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT PostGIS_Version();');
    const postgisVersion =
      result.rows[0]?.postgis_version || Object.values(result.rows[0] || {})[0] || 'terpasang';

    return res.status(200).json({
      status: 'ok',
      db: true,
      postgis: postgisVersion,
    });
  } catch (error) {
    console.error('[HEALTH CHECK FAILED] Gagal menghubungi database:', error.message);
    return res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Basis data tidak dapat diakses',
        details: [],
      },
    });
  }
});

// Daftarkan sub-router modul ke /api/v1
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/categories', categoryRouter);
apiV1Router.use('/complaints', complaintRouter);
apiV1Router.use('/complaints', complaintTriageRouter);
apiV1Router.use('/complaints', slaRouter);
apiV1Router.use('/triage', triageRouter);
apiV1Router.use('/skpd', skpdTriageRouter);
apiV1Router.use('/notifications', notifierRouter);
apiV1Router.use('/public', publicRouter);

// Daftarkan router utama dengan prefix /api/v1
app.use('/api/v1', apiV1Router);

// 7. Penanganan Rute Tidak Ditemukan (404) & Global Error Handler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
