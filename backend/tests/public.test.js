const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const pool = require('../src/db/pool');
const { publicCache } = require('../src/modules/public/cache');
const publicRepository = require('../src/modules/public/repository');
const { resetPublicRateLimit } = require('../src/modules/public/routes');

function countDecimals(num) {
  const str = String(num);
  const parts = str.split('.');
  return parts[1] ? parts[1].length : 0;
}

describe('M4 Public Transparency, Heatmap, Summary, CSV & Cache Tests', () => {
  const timestamp = Date.now();
  const reporterEmail = `rahasia_pelapor_publik_${timestamp}@example.com`;
  const reporterName = 'Nama Rahasia Pelapor Publik';

  let reporterUserId;
  let testCategoryId;
  let otherCategoryId;
  let testSkpdId;
  let emptySkpdId;

  const createdComplaintIds = [];
  let cBaruId;
  let cDiverifikasiId;
  let cDitolakId;
  let cDoneOnTimeId;
  let cDoneLateId;
  let cDiprosesOverdueId;
  let cDidisposisiOnTrackId;
  let cCsvInjectionId;

  beforeAll(async () => {
    publicCache.clear();
    resetPublicRateLimit();

    const cat1Res = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ($1, 'Kategori uji publik 1', TRUE)
       RETURNING id;`,
      [`Kategori Publik Uji ${timestamp}`]
    );
    testCategoryId = cat1Res.rows[0].id;

    const cat2Res = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ($1, 'Kategori uji publik 2', TRUE)
       RETURNING id;`,
      [`Kategori Publik Lain ${timestamp}`]
    );
    otherCategoryId = cat2Res.rows[0].id;

    const skpd1Res = await pool.query(
      `INSERT INTO skpd (name, code, description, is_active)
       VALUES ($1, $2, 'SKPD uji publik utama', TRUE)
       RETURNING id;`,
      [`Dinas Publik Uji ${timestamp}`, `DPU_${timestamp}`]
    );
    testSkpdId = skpd1Res.rows[0].id;

    const skpd2Res = await pool.query(
      `INSERT INTO skpd (name, code, description, is_active)
       VALUES ($1, $2, 'SKPD uji publik tanpa data', TRUE)
       RETURNING id;`,
      [`Dinas Publik Kosong ${timestamp}`, `DPK_${timestamp}`]
    );
    emptySkpdId = skpd2Res.rows[0].id;

    const roleRes = await pool.query("SELECT id FROM roles WHERE name = 'warga' LIMIT 1;");
    const passHash = await bcrypt.hash('Password123!', 4);
    const userRes = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id;`,
      [reporterEmail, passHash, reporterName, roleRes.rows[0].id]
    );
    reporterUserId = userRes.rows[0].id;

    const insertComplaint = async ({
      suffix,
      title,
      categoryId = testCategoryId,
      status,
      skpdId = null,
      lat = -7.088123,
      lng = 110.916789,
      createdAt,
      updatedAt,
    }) => {
      const ticketNo = `CVP-${String(timestamp).slice(-6)}-${suffix}`;
      const res = await pool.query(
        `INSERT INTO complaints (
          ticket_no, reporter_id, is_anonymous, category_id, title, description,
          location, gps_accuracy_m, location_source, priority, status, skpd_id,
          created_at, updated_at
        )
        VALUES (
          $1, $2, FALSE, $3, $4, 'Kronologi uji publik',
          ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography,
          10.5, 'auto', 2, $7, $8, $9, $10
        )
        RETURNING id;`,
        [ticketNo, reporterUserId, categoryId, title, lng, lat, status, skpdId, createdAt, updatedAt || createdAt]
      );
      const id = res.rows[0].id;
      createdComplaintIds.push(id);

      await pool.query(
        `INSERT INTO complaint_photos (complaint_id, photo_url, caption)
         VALUES ($1, $2, 'Foto sebelum');`,
        [id, `/uploads/complaints/${id}/before1.jpg`]
      );

      return id;
    };

    // Rentang waktu khusus Juni 2021 untuk isolasi hitungan manual summary
    const tBase = new Date('2021-06-10T00:00:00Z');
    const tLateBase = new Date('2021-06-12T00:00:00Z');
    const tOverdueBase = new Date('2021-06-13T00:00:00Z');
    const tOnTrackBase = new Date('2021-06-14T00:00:00Z');

    // 1. Status non-publik (TIDAK BOLEH muncul di mana pun)
    cBaruId = await insertComplaint({
      suffix: '01',
      title: 'Aduan Rahasia Baru',
      status: 'baru',
      createdAt: tBase,
    });
    cDiverifikasiId = await insertComplaint({
      suffix: '02',
      title: 'Aduan Rahasia Diverifikasi',
      status: 'diverifikasi',
      createdAt: tBase,
    });
    cDitolakId = await insertComplaint({
      suffix: '03',
      title: 'Aduan Rahasia Ditolak',
      status: 'ditolak',
      createdAt: tBase,
    });

    // 2. Status selesai tepat waktu (durasi = 10 jam)
    const completedOnTime = new Date('2021-06-10T10:00:00Z');
    cDoneOnTimeId = await insertComplaint({
      suffix: '04',
      title: 'Jalan Rusak Selesai Tepat Waktu',
      status: 'selesai',
      skpdId: testSkpdId,
      lat: -7.088123,
      lng: 110.916789,
      createdAt: tBase,
      updatedAt: completedOnTime,
    });
    await pool.query(
      `INSERT INTO dispositions (complaint_id, skpd_id, disposed_at)
       VALUES ($1, $2, '2021-06-10T01:00:00Z');`,
      [cDoneOnTimeId, testSkpdId]
    );
    await pool.query(
      `INSERT INTO sla_tracking (complaint_id, due_at, completed_at)
       VALUES ($1, '2021-06-13T01:00:00Z', $2);`,
      [cDoneOnTimeId, completedOnTime]
    );
    await pool.query(
      `INSERT INTO resolution_evidence (complaint_id, photo_url, thumb_url, note)
       VALUES ($1, $2, $3, 'Sudah ditambal');`,
      [
        cDoneOnTimeId,
        `/uploads/evidence/${cDoneOnTimeId}/after1.jpg`,
        `/uploads/evidence/${cDoneOnTimeId}/after1_thumb.jpg`,
      ]
    );

    // 3. Status selesai terlambat (durasi = 96 jam > 72 jam)
    const completedLate = new Date('2021-06-16T00:00:00Z');
    cDoneLateId = await insertComplaint({
      suffix: '05',
      title: 'Lampu Mati Selesai Terlambat',
      categoryId: otherCategoryId,
      status: 'selesai',
      skpdId: testSkpdId,
      lat: -7.123456,
      lng: 110.854321,
      createdAt: tLateBase,
      updatedAt: completedLate,
    });
    await pool.query(
      `INSERT INTO dispositions (complaint_id, skpd_id, disposed_at)
       VALUES ($1, $2, '2021-06-12T01:00:00Z');`,
      [cDoneLateId, testSkpdId]
    );
    await pool.query(
      `INSERT INTO sla_tracking (complaint_id, due_at, completed_at)
       VALUES ($1, '2021-06-15T01:00:00Z', $2);`,
      [cDoneLateId, completedLate]
    );
    await pool.query(
      `INSERT INTO resolution_evidence (complaint_id, photo_url, thumb_url, note)
       VALUES ($1, $2, $3, 'Lampu diganti');`,
      [
        cDoneLateId,
        `/uploads/evidence/${cDoneLateId}/after2.jpg`,
        `/uploads/evidence/${cDoneLateId}/after2_thumb.jpg`,
      ]
    );

    // 4. Status diproses lewat tenggat (belum selesai, due_at di masa lalu)
    cDiprosesOverdueId = await insertComplaint({
      suffix: '06',
      title: 'Drainase Diproses Lewat Tenggat',
      status: 'diproses',
      skpdId: testSkpdId,
      createdAt: tOverdueBase,
    });
    await pool.query(
      `INSERT INTO dispositions (complaint_id, skpd_id, disposed_at)
       VALUES ($1, $2, '2021-06-13T01:00:00Z');`,
      [cDiprosesOverdueId, testSkpdId]
    );
    await pool.query(
      `INSERT INTO sla_tracking (complaint_id, due_at, breached_at)
       VALUES ($1, '2021-06-16T01:00:00Z', '2021-06-16T02:00:00Z');`,
      [cDiprosesOverdueId]
    );

    // 5. Status didisposisi masih dalam tenggat (due_at di masa depan) + judul berbahaya CSV injection
    cDidisposisiOnTrackId = await insertComplaint({
      suffix: '07',
      title: '=SUM(1,1), "uji injection"',
      status: 'didisposisi',
      skpdId: testSkpdId,
      createdAt: tOnTrackBase,
    });
    cCsvInjectionId = cDidisposisiOnTrackId;
    await pool.query(
      `INSERT INTO dispositions (complaint_id, skpd_id, disposed_at)
       VALUES ($1, $2, '2021-06-14T01:00:00Z');`,
      [cDidisposisiOnTrackId, testSkpdId]
    );
    await pool.query(
      `INSERT INTO sla_tracking (complaint_id, due_at)
       VALUES ($1, now() + INTERVAL '48 hours');`,
      [cDidisposisiOnTrackId]
    );
  });

  afterAll(async () => {
    delete process.env.PUBLIC_RATE_LIMIT;
    resetPublicRateLimit();
    publicCache.clear();

    if (createdComplaintIds.length > 0) {
      await pool.query('DELETE FROM complaints WHERE id = ANY($1::uuid[]);', [
        createdComplaintIds,
      ]);
    }
    if (reporterUserId) {
      await pool.query('DELETE FROM users WHERE id = $1;', [reporterUserId]);
    }
    const skpdIds = [testSkpdId, emptySkpdId].filter(Boolean);
    if (skpdIds.length > 0) {
      await pool.query('DELETE FROM skpd WHERE id = ANY($1::int[]);', [skpdIds]);
    }
    const catIds = [testCategoryId, otherCategoryId].filter(Boolean);
    if (catIds.length > 0) {
      await pool.query('DELETE FROM categories WHERE id = ANY($1::int[]);', [catIds]);
    }

    await pool.end();
  });

  describe('1. Akses Publik Tanpa Token & Aturan Status/Privasi', () => {
    it('semua endpoint publik dapat diakses tanpa token Authorization', async () => {
      const rHeat = await request(app).get('/api/v1/public/heatmap');
      expect(rHeat.status).toBe(200);

      const rSum = await request(app).get('/api/v1/public/summary');
      expect(rSum.status).toBe(200);

      const rList = await request(app).get('/api/v1/public/complaints');
      expect(rList.status).toBe(200);

      const rDetail = await request(app).get(`/api/v1/public/complaints/${cDoneOnTimeId}`);
      expect(rDetail.status).toBe(200);

      const rCsv = await request(app).get('/api/v1/public/export.csv');
      expect(rCsv.status).toBe(200);
    });

    it('aduan berstatus baru, diverifikasi, ditolak, dan belum selesai mengembalikan 404 pada detail publik serta tidak muncul di daftar/CSV', async () => {
      for (const nonSelesaiId of [cBaruId, cDiverifikasiId, cDitolakId, cDiprosesOverdueId]) {
        const res = await request(app).get(`/api/v1/public/complaints/${nonSelesaiId}`);
        expect(res.status).toBe(404);
      }

      const listRes = await request(app).get(
        `/api/v1/public/complaints?skpdId=${testSkpdId}&limit=50`
      );
      expect(listRes.status).toBe(200);
      const listIds = listRes.body.data.map((item) => item.id);
      expect(listIds).toContain(cDoneOnTimeId);
      expect(listIds).toContain(cDoneLateId);
      expect(listIds).not.toContain(cBaruId);
      expect(listIds).not.toContain(cDiverifikasiId);
      expect(listIds).not.toContain(cDitolakId);
      expect(listIds).not.toContain(cDiprosesOverdueId);
      expect(listIds).not.toContain(cDidisposisiOnTrackId);

      // Pastikan CSV tidak memuat aduan baru, diverifikasi, atau ditolak
      const csvRes = await request(app).get(`/api/v1/public/export.csv?categoryId=${testCategoryId}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.text).not.toContain('Aduan Rahasia Baru');
      expect(csvRes.text).not.toContain('Aduan Rahasia Diverifikasi');
      expect(csvRes.text).not.toContain('Aduan Rahasia Ditolak');
    });

    it('tidak membocorkan identitas pelapor dan membulatkan koordinat maksimal 3 desimal', async () => {
      const detailRes = await request(app).get(`/api/v1/public/complaints/${cDoneOnTimeId}`);
      expect(detailRes.status).toBe(200);

      const bodyStr = JSON.stringify(detailRes.body);
      expect(bodyStr).not.toContain(reporterEmail);
      expect(bodyStr).not.toContain(reporterName);
      expect(bodyStr).not.toContain(reporterUserId);
      expect(detailRes.body).not.toHaveProperty('reporterId');
      expect(detailRes.body).not.toHaveProperty('reporter_id');
      expect(detailRes.body).not.toHaveProperty('email');

      // Koordinat asli: -7.088123, 110.916789 -> dibulatkan 3 desimal: -7.088, 110.917
      expect(detailRes.body.location.lat).toBe(-7.088);
      expect(detailRes.body.location.lng).toBe(110.917);
      expect(countDecimals(detailRes.body.location.lat)).toBeLessThanOrEqual(3);
      expect(countDecimals(detailRes.body.location.lng)).toBeLessThanOrEqual(3);

      // Foto sebelum memakai thumbnail (_thumb.jpg) dan foto sesudah dari bukti penyelesaian
      expect(detailRes.body.beforePhotos[0]).toMatch(/_thumb\.jpg$/);
      expect(detailRes.body.afterPhotos[0]).toContain('/uploads/evidence/');
    });
  });

  describe('2. Filter, Validasi 422, dan Hitungan Summary Manual', () => {
    it('menolak status non-publik dan from > to dengan status 422', async () => {
      const badStatus1 = await request(app).get('/api/v1/public/heatmap?status=baru');
      expect(badStatus1.status).toBe(422);

      const badStatus2 = await request(app).get('/api/v1/public/heatmap?status=ditolak');
      expect(badStatus2.status).toBe(422);

      const badDateHeat = await request(app).get(
        '/api/v1/public/heatmap?from=2026-12-20&to=2026-12-10'
      );
      expect(badDateHeat.status).toBe(422);

      const badDateSum = await request(app).get(
        '/api/v1/public/summary?from=2026-12-20&to=2026-12-10'
      );
      expect(badDateSum.status).toBe(422);
    });

    it('filter kategori, SKPD, status, dan tanggal pada heatmap dan daftar selesai bekerja', async () => {
      const heatRes = await request(app).get(
        `/api/v1/public/heatmap?skpdId=${testSkpdId}&status=selesai&from=2021-06-01&to=2021-06-30`
      );
      expect(heatRes.status).toBe(200);
      expect(heatRes.body).toHaveProperty('generatedAt');
      const totalCount = heatRes.body.cells.reduce((acc, cell) => acc + cell.count, 0);
      expect(totalCount).toBe(2);

      const listCatRes = await request(app).get(
        `/api/v1/public/complaints?categoryId=${otherCategoryId}&skpdId=${testSkpdId}`
      );
      expect(listCatRes.status).toBe(200);
      expect(listCatRes.body.total).toBe(1);
      expect(listCatRes.body.data[0].id).toBe(cDoneLateId);
      expect(listCatRes.body.data[0].thumbUrl).toMatch(/_thumb\.jpg$/);
    });

    it('summary menghitung resolvedPercent, avgResolutionHours, dan slaCompliance sesuai hitungan manual', async () => {
      const sumRes = await request(app).get(
        '/api/v1/public/summary?from=2021-06-01&to=2021-06-30'
      );
      expect(sumRes.status).toBe(200);

      // Total publik di Juni 2021: 4 (D selesai tepat waktu, E selesai terlambat, F diproses overdue, G didisposisi on track)
      expect(sumRes.body.totalComplaints).toBe(4);
      // 2 selesai dari 4 publik = 50%
      expect(sumRes.body.resolvedPercent).toBe(50);
      // Rata-rata durasi: (10 jam + 96 jam) / 2 = 53 jam
      expect(sumRes.body.avgResolutionHours).toBe(53);

      const testSkpdCompliance = sumRes.body.slaCompliance.find((s) => s.skpdId === testSkpdId);
      expect(testSkpdCompliance).toBeDefined();
      // Tepat waktu = 1 (D); Pembagi = 2 selesai (D, E) + 1 belum selesai lewat due_at (F) = 3 -> 33.33%
      expect(testSkpdCompliance.compliancePercent).toBe(33.33);

      const emptySkpdCompliance = sumRes.body.slaCompliance.find((s) => s.skpdId === emptySkpdId);
      expect(emptySkpdCompliance).toBeDefined();
      expect(emptySkpdCompliance.compliancePercent).toBeNull();
    });
  });

  describe('3. Ekspor CSV (Proteksi Injection & Escaping)', () => {
    it('mengamankan judul berawalan "=" dengan tanda kutip tunggal dan meng-escape koma serta kutip', async () => {
      const res = await request(app).get(
        `/api/v1/public/export.csv?categoryId=${testCategoryId}&skpdId=${testSkpdId}`
      );

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('civicvoice-data-publik.csv');

      // Judul asli: =SUM(1,1), "uji injection" -> "'=SUM(1,1), ""uji injection"""
      expect(res.text).toContain('"\'=SUM(1,1), ""uji injection"""');

      // Pastikan tidak ada data pelapor bocor di CSV
      expect(res.text).not.toContain(reporterEmail);
      expect(res.text).not.toContain(reporterName);

      // Cek koordinat di CSV maksimal 3 desimal
      const lines = res.text.trim().split('\n').slice(1);
      expect(lines.length).toBe(3); // D, F, G pada testCategoryId + testSkpdId
      for (const line of lines) {
        const cols = line.split(',');
        const lngVal = Number(cols[cols.length - 1]);
        const latVal = Number(cols[cols.length - 2]);
        expect(countDecimals(latVal)).toBeLessThanOrEqual(3);
        expect(countDecimals(lngVal)).toBeLessThanOrEqual(3);
      }
    });
  });

  describe('4. Cache Dalam Memori (TTL 60 Detik)', () => {
    afterEach(() => {
      jest.restoreAllMocks();
      publicCache.clear();
    });

    it('dua panggilan identik dalam TTL tidak menjalankan query DB kedua, dan perubahan terlihat setelah cache dibersihkan', async () => {
      publicCache.clear();

      const heatSpy = jest.spyOn(publicRepository, 'getHeatmapCells');
      const sumSpy = jest.spyOn(publicRepository, 'getSummaryStats');

      const queryStr = `from=2021-06-01&to=2021-06-30`;

      const h1 = await request(app).get(`/api/v1/public/heatmap?${queryStr}`);
      expect(h1.status).toBe(200);
      expect(h1.headers['cache-control']).toBe('public, max-age=30');

      const h2 = await request(app).get(`/api/v1/public/heatmap?${queryStr}`);
      expect(h2.status).toBe(200);
      expect(heatSpy).toHaveBeenCalledTimes(1);

      const s1 = await request(app).get(`/api/v1/public/summary?${queryStr}`);
      expect(s1.status).toBe(200);
      expect(s1.body.totalComplaints).toBe(4);

      const s2 = await request(app).get(`/api/v1/public/summary?${queryStr}`);
      expect(s2.status).toBe(200);
      expect(sumSpy).toHaveBeenCalledTimes(1);

      // Ubah status aduan 'baru' menjadi 'diterima' di DB sementara cache aktif
      await pool.query(
        "UPDATE complaints SET status = 'diterima', skpd_id = $2 WHERE id = $1;",
        [cBaruId, testSkpdId]
      );

      // Sebelum cache dibersihkan, summary masih memakai hasil cache (4)
      const sCached = await request(app).get(`/api/v1/public/summary?${queryStr}`);
      expect(sCached.body.totalComplaints).toBe(4);
      expect(sumSpy).toHaveBeenCalledTimes(1);

      // Setelah cache dibersihkan, perubahan data di DB langsung terlihat (5)
      publicCache.clear();
      const sFresh = await request(app).get(`/api/v1/public/summary?${queryStr}`);
      expect(sFresh.body.totalComplaints).toBe(5);
      expect(sumSpy).toHaveBeenCalledTimes(2);

      // Kembalikan status cBaruId ke 'baru'
      await pool.query("UPDATE complaints SET status = 'baru', skpd_id = NULL WHERE id = $1;", [
        cBaruId,
      ]);
    });
  });

  describe('5. Rate Limit Publik (PUBLIC_RATE_LIMIT)', () => {
    it('mengembalikan 429 setelah melewati batas permintaan publik', async () => {
      process.env.PUBLIC_RATE_LIMIT = '3';
      resetPublicRateLimit();

      const r1 = await request(app).get('/api/v1/public/summary');
      const r2 = await request(app).get('/api/v1/public/summary');
      const r3 = await request(app).get('/api/v1/public/summary');
      const r4 = await request(app).get('/api/v1/public/summary');

      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(200);
      expect(r4.status).toBe(429);
      expect(r4.body.error.code).toBe('TOO_MANY_REQUESTS');

      delete process.env.PUBLIC_RATE_LIMIT;
      resetPublicRateLimit();
    });
  });
});
