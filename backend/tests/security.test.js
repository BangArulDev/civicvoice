const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Gunakan direktori unggahan sementara agar test keamanan tidak mengotori folder uploads utama
const tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civicvoice-sec-test-'));
process.env.UPLOAD_DIR = tempUploadDir;

const request = require('supertest');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/common/config');
const cryptoHelper = require('../src/common/crypto');
const complaintRepository = require('../src/modules/complaint/repository');

describe('Uji Keamanan Otomatis CivicVoice (Langkah 13B)', () => {
  const timestamp = Date.now();
  const plainPassword = 'PasswordAmanTest123!';

  const wargaAEmail = `sec_warga_a_${timestamp}@example.com`;
  const wargaBEmail = `sec_warga_b_${timestamp}@example.com`;
  const operatorEmail = `sec_operator_${timestamp}@example.com`;
  const skpd1Email = `sec_skpd1_${timestamp}@example.com`;
  const skpd2Email = `sec_skpd2_${timestamp}@example.com`;
  const adminEmail = `sec_admin_${timestamp}@example.com`;

  let validPngBuffer;
  let categoryId;
  let skpd1Id;
  let skpd2Id;

  let wargaAId;
  let wargaBId;
  let operatorId;
  let skpd1UserId;
  let skpd2UserId;
  let adminId;

  let wargaAToken;
  let wargaBToken;
  let operatorToken;
  let skpd1Token;
  let skpd2Token;
  let adminToken;

  let complaintWargaBId;
  let complaintWargaBTicket;
  let wargaBNotifId;

  const createdComplaintIds = [];
  const createdUserIds = [];
  let prodApp = null;
  let prodPool = null;

  beforeAll(async () => {
    // 1. Siapkan gambar PNG valid minimal (16x16)
    validPngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 25, g: 110, b: 200 },
      },
    })
      .png()
      .toBuffer();

    // 2. Pastikan tabel pendukung dan batas wilayah aktif tersedia
    await pool.query(`
      CREATE TABLE IF NOT EXISTS ticket_counters (
        day DATE PRIMARY KEY,
        last_no INT NOT NULL DEFAULT 0
      );
    `);

    const areaCheck = await pool.query('SELECT COUNT(*) AS count FROM service_areas;');
    if (parseInt(areaCheck.rows[0].count, 10) === 0) {
      await pool.query(`
        INSERT INTO service_areas (name, geom, is_active)
        VALUES (
          'Kabupaten Grobogan',
          ST_GeogFromText('SRID=4326;MULTIPOLYGON(((110.55 -7.45, 111.15 -7.45, 111.15 -6.95, 110.55 -6.95, 110.55 -7.45)))'),
          TRUE
        );
      `);
    }

    await pool.query(`
      INSERT INTO roles (name, description) VALUES
      ('warga', 'Warga'),
      ('operator', 'Operator'),
      ('skpd', 'Petugas SKPD'),
      ('admin', 'Administrator')
      ON CONFLICT (name) DO NOTHING;
    `);

    // 3. Buat kategori dan dua SKPD terisolasi untuk uji keamanan
    const catRes = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ($1, 'Kategori khusus uji keamanan', TRUE)
       RETURNING id;`,
      [`Kategori Keamanan ${timestamp}`]
    );
    categoryId = catRes.rows[0].id;

    const s1Res = await pool.query(
      `INSERT INTO skpd (name, code, description, is_active)
       VALUES ($1, $2, 'SKPD Uji Keamanan 1', TRUE)
       RETURNING id;`,
      [`SKPD Keamanan 1 ${timestamp}`, `SEC1_${timestamp}`]
    );
    skpd1Id = s1Res.rows[0].id;

    const s2Res = await pool.query(
      `INSERT INTO skpd (name, code, description, is_active)
       VALUES ($1, $2, 'SKPD Uji Keamanan 2', TRUE)
       RETURNING id;`,
      [`SKPD Keamanan 2 ${timestamp}`, `SEC2_${timestamp}`]
    );
    skpd2Id = s2Res.rows[0].id;

    await pool.query(
      `INSERT INTO category_skpd (category_id, skpd_id, is_primary)
       VALUES ($1, $2, TRUE)
       ON CONFLICT DO NOTHING;`,
      [categoryId, skpd1Id]
    );

    // 4. Buat seluruh aktor pengguna (Warga A, Warga B, Operator, SKPD 1, SKPD 2, Admin)
    const rolesRes = await pool.query('SELECT id, name FROM roles;');
    const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.name, r.id]));
    const passwordHash = await bcrypt.hash(plainPassword, 12);

    const insertUser = async (email, fullName, roleName, skpdId = null) => {
      const res = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id;`,
        [email, passwordHash, fullName, roleMap[roleName], skpdId]
      );
      createdUserIds.push(res.rows[0].id);
      return res.rows[0].id;
    };

    wargaAId = await insertUser(wargaAEmail, 'Warga A Keamanan', 'warga');
    wargaBId = await insertUser(wargaBEmail, 'Warga B Keamanan', 'warga');
    operatorId = await insertUser(operatorEmail, 'Operator Keamanan', 'operator');
    skpd1UserId = await insertUser(skpd1Email, 'Petugas SKPD 1', 'skpd', skpd1Id);
    skpd2UserId = await insertUser(skpd2Email, 'Petugas SKPD 2', 'skpd', skpd2Id);
    adminId = await insertUser(adminEmail, 'Admin Keamanan', 'admin');

    const loginUser = async (email) => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email,
        password: plainPassword,
      });
      expect(res.status).toBe(200);
      return res.body.accessToken;
    };

    wargaAToken = await loginUser(wargaAEmail);
    wargaBToken = await loginUser(wargaBEmail);
    operatorToken = await loginUser(operatorEmail);
    skpd1Token = await loginUser(skpd1Email);
    skpd2Token = await loginUser(skpd2Email);
    adminToken = await loginUser(adminEmail);

    // 5. Buat aduan milik Warga B lalu verifikasi & disposisikan ke SKPD 1
    const createRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${wargaBToken}`)
      .field('title', 'Aduan Uji Otorisasi Warga B')
      .field('categoryId', categoryId)
      .field('description', 'Kronologi aduan milik warga B untuk uji IDOR dan lintas SKPD')
      .field('lat', -7.0881)
      .field('lng', 110.9167)
      .field('accuracyM', 10)
      .attach('photos', validPngBuffer, 'bukti_warga_b.png');
    expect(createRes.status).toBe(201);

    complaintWargaBId = createRes.rows ? createRes.rows[0].id : createRes.body.id;
    complaintWargaBTicket = createRes.body.ticketNo;
    createdComplaintIds.push(complaintWargaBId);

    const verifyRes = await request(app)
      .patch(`/api/v1/triage/${complaintWargaBId}/verify`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ action: 'verify', priority: 2 });
    expect(verifyRes.status).toBe(200);

    const dispRes = await request(app)
      .post(`/api/v1/complaints/${complaintWargaBId}/disposition`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ skpdId: skpd1Id, note: 'Disposisi ke SKPD 1 untuk uji keamanan' });
    expect(dispRes.status).toBe(201);

    const notifRes = await pool.query(
      'SELECT id FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 1;',
      [wargaBId]
    );
    wargaBNotifId = notifRes.rows[0]?.id;
  });

  afterAll(async () => {
    if (fs.existsSync(tempUploadDir)) {
      try {
        fs.rmSync(tempUploadDir, { recursive: true, force: true });
      } catch (_) {
        // Abaikan error pembersihan direktori sementara
      }
    }

    if (createdComplaintIds.length > 0) {
      await pool.query('DELETE FROM notifications WHERE complaint_id = ANY($1::uuid[]);', [
        createdComplaintIds,
      ]);
      await pool.query('DELETE FROM complaints WHERE id = ANY($1::uuid[]);', [createdComplaintIds]);
    }

    if (createdUserIds.length > 0) {
      await pool.query(
        'DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[]);',
        [createdUserIds, [...createdUserIds, ...createdComplaintIds, wargaAEmail, wargaBEmail]]
      );
      await pool.query('DELETE FROM refresh_tokens WHERE user_id = ANY($1::uuid[]);', [
        createdUserIds,
      ]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[]);', [createdUserIds]);
    }

    await pool.query('DELETE FROM audit_logs WHERE entity_id = $1;', [
      `bruteforce_${timestamp}@example.com`,
    ]);

    if (categoryId && skpd1Id) {
      await pool.query('DELETE FROM category_skpd WHERE category_id = $1 AND skpd_id = $2;', [
        categoryId,
        skpd1Id,
      ]);
    }
    if (categoryId) {
      await pool.query('DELETE FROM categories WHERE id = $1;', [categoryId]);
    }
    const skpdIds = [skpd1Id, skpd2Id].filter(Boolean);
    if (skpdIds.length > 0) {
      await pool.query('DELETE FROM skpd WHERE id = ANY($1::int[]);', [skpdIds]);
    }

    if (prodPool) {
      await prodPool.end();
    }
    await pool.end();
  });

  describe('1. Perlindungan SQL Injection (NFR-S-03 / OWASP A03)', () => {
    const sqliPayloads = [
      "' OR '1'='1",
      "'; DROP TABLE users;--",
      "1' UNION SELECT NULL, password_hash, NULL FROM users--",
    ];

    it('menolak atau menetralkan payload SQLi pada login, pencarian admin (q), filter publik, dan parameter path tiket tanpa 500 serta menjaga tabel tetap utuh', async () => {
      const beforeUsers = await pool.query('SELECT COUNT(*)::int AS total FROM users;');
      const beforeComplaints = await pool.query('SELECT COUNT(*)::int AS total FROM complaints;');

      for (const payload of sqliPayloads) {
        // a. Parameter login (email & password)
        const loginEmailRes = await request(app).post('/api/v1/auth/login').send({
          email: payload,
          password: 'PasswordSalah123!',
        });
        expect(loginEmailRes.status).toBe(422);
        expect(loginEmailRes.body).not.toHaveProperty('accessToken');

        const loginPassRes = await request(app).post('/api/v1/auth/login').send({
          email: wargaAEmail,
          password: payload,
        });
        expect(loginPassRes.status).toBe(401);
        expect(loginPassRes.body).not.toHaveProperty('accessToken');

        // b. Pencarian admin (?q=)
        const adminSearchRes = await request(app)
          .get('/api/v1/admin/users')
          .query({ q: payload })
          .set('Authorization', `Bearer ${adminToken}`);
        expect(adminSearchRes.status).toBe(200);
        expect(adminSearchRes.body.data).toEqual([]);
        expect(adminSearchRes.body.total).toBe(0);

        // c. Filter query publik
        const pubHeatmap = await request(app)
          .get('/api/v1/public/heatmap')
          .query({ categoryId: payload, status: payload, from: payload });
        expect(pubHeatmap.status).toBe(422);

        const pubSummary = await request(app)
          .get('/api/v1/public/summary')
          .query({ from: payload, to: payload });
        expect(pubSummary.status).toBe(422);

        const pubList = await request(app)
          .get('/api/v1/public/complaints')
          .query({ skpdId: payload, categoryId: payload });
        expect(pubList.status).toBe(422);

        const pubCsv = await request(app)
          .get('/api/v1/public/export.csv')
          .query({ categoryId: payload, skpdId: payload });
        expect(pubCsv.status).toBe(422);

        // d. Parameter path tiket (/complaints/track/:ticketNo)
        const trackRes = await request(app).get(
          `/api/v1/complaints/track/${encodeURIComponent(payload)}`
        );
        expect(trackRes.status).toBe(404);
        expect(trackRes.body.error.code).toBe('NOT_FOUND');
      }

      // Pastikan tabel users dan complaints tidak terhapus atau berkurang
      const afterUsers = await pool.query('SELECT COUNT(*)::int AS total FROM users;');
      const afterComplaints = await pool.query('SELECT COUNT(*)::int AS total FROM complaints;');
      expect(afterUsers.rows[0].total).toBe(beforeUsers.rows[0].total);
      expect(afterComplaints.rows[0].total).toBe(beforeComplaints.rows[0].total);
    });
  });

  describe('2. Perlindungan XSS Tersimpan & Content-Type (NFR-S-03 / OWASP A03)', () => {
    it('menyimpan payload XSS sebagai teks JSON aman dan tidak ada endpoint yang mengembalikan HTML', async () => {
      const xssTitle = '<script>alert(1)</script><img src=x onerror=alert(1)>';
      const xssDescription =
        'Kronologi <script>alert(1)</script> dan atribut <svg onload=alert(1) onerror="alert(2)">';

      const createRes = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaAToken}`)
        .field('title', xssTitle)
        .field('categoryId', categoryId)
        .field('description', xssDescription)
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .attach('photos', validPngBuffer, 'xss_test.png');

      expect(createRes.status).toBe(201);
      const xssComplaintId = createRes.body.id;
      createdComplaintIds.push(xssComplaintId);

      // Respons detail harus application/json (bukan text/html) dan mengembalikan teks apa adanya dalam JSON
      const detailRes = await request(app)
        .get(`/api/v1/complaints/${xssComplaintId}`)
        .set('Authorization', `Bearer ${wargaAToken}`);

      expect(detailRes.status).toBe(200);
      expect(detailRes.headers['content-type']).toMatch(/application\/json/i);
      expect(detailRes.headers['x-content-type-options']).toBe('nosniff');
      expect(detailRes.body.title).toBe(xssTitle);
      expect(detailRes.body.description).toBe(xssDescription);

      // Pastikan seluruh endpoint utama maupun respons error tidak mengembalikan HTML
      const endpoints = [
        request(app).get('/api/v1/complaints/mine').set('Authorization', `Bearer ${wargaAToken}`),
        request(app).get('/api/v1/triage/queue').set('Authorization', `Bearer ${operatorToken}`),
        request(app).get('/api/v1/public/heatmap'),
        request(app).get('/api/v1/public/summary'),
        request(app).get('/api/v1/public/complaints'),
        request(app).get('/api/v1/public/export.csv'),
        request(app).get('/api/v1/rute-tidak-ada/%3Cscript%3Ealert(1)%3C%2Fscript%3E'),
      ];

      const responses = await Promise.all(endpoints);
      for (const res of responses) {
        expect(res.headers['content-type']).not.toMatch(/text\/html/i);
        expect(res.headers['x-content-type-options']).toBe('nosniff');
      }
    });
  });

  describe('3. Otorisasi: IDOR, Eskalasi Hak, & Token JWT Tidak Sah (NFR-S-01 / FR-A-03 / OWASP A01 & A07)', () => {
    it('mencegah IDOR: Warga A tidak dapat membaca aduan atau menandai notifikasi milik Warga B', async () => {
      const readOtherRes = await request(app)
        .get(`/api/v1/complaints/${complaintWargaBId}`)
        .set('Authorization', `Bearer ${wargaAToken}`);
      expect(readOtherRes.status).toBe(403);
      expect(readOtherRes.body.error.code).toBe('FORBIDDEN');

      const mineRes = await request(app)
        .get('/api/v1/complaints/mine')
        .set('Authorization', `Bearer ${wargaAToken}`);
      expect(mineRes.status).toBe(200);
      expect(mineRes.body.data.some((c) => c.id === complaintWargaBId)).toBe(false);

      if (wargaBNotifId) {
        const readOtherNotif = await request(app)
          .patch(`/api/v1/notifications/${wargaBNotifId}/read`)
          .set('Authorization', `Bearer ${wargaAToken}`);
        expect(readOtherNotif.status).toBe(404);
      }
    });

    it('mencegah eskalasi hak: Warga ditolak 403 pada seluruh endpoint Operator, SKPD, dan Admin', async () => {
      const forbiddenRequests = [
        // Endpoint Operator
        request(app).get('/api/v1/triage/queue').set('Authorization', `Bearer ${wargaAToken}`),
        request(app)
          .patch(`/api/v1/triage/${complaintWargaBId}/verify`)
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({ action: 'verify' }),
        request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/disposition`)
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({ skpdId: skpd1Id }),
        request(app).get('/api/v1/skpd').set('Authorization', `Bearer ${wargaAToken}`),
        // Endpoint SKPD & SLA
        request(app).get('/api/v1/skpd/tasks').set('Authorization', `Bearer ${wargaAToken}`),
        request(app)
          .patch(`/api/v1/complaints/${complaintWargaBId}/status`)
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({ status: 'diterima' }),
        request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/evidence`)
          .set('Authorization', `Bearer ${wargaAToken}`),
        request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/return`)
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({ reason: 'Percobaan warga' }),
        request(app)
          .get(`/api/v1/complaints/${complaintWargaBId}/sla`)
          .set('Authorization', `Bearer ${wargaAToken}`),
        // Endpoint Admin
        request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${wargaAToken}`),
        request(app)
          .post('/api/v1/admin/users')
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({
            email: `eskalasi_${timestamp}@example.com`,
            password: plainPassword,
            fullName: 'Eskalasi',
            role: 'admin',
          }),
        request(app)
          .patch(`/api/v1/admin/users/${wargaBId}`)
          .set('Authorization', `Bearer ${wargaAToken}`)
          .send({ role: 'admin' }),
        request(app).get('/api/v1/admin/audit-logs').set('Authorization', `Bearer ${wargaAToken}`),
      ];

      const results = await Promise.all(forbiddenRequests);
      for (const res of results) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('mencegah akses lintas SKPD: petugas SKPD 2 tidak bisa membaca atau mengubah aduan milik SKPD 1', async () => {
      const skpd2Tasks = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${skpd2Token}`);
      expect(skpd2Tasks.status).toBe(200);
      expect(skpd2Tasks.body.data.some((c) => c.id === complaintWargaBId)).toBe(false);

      const crossRequests = [
        request(app)
          .get(`/api/v1/complaints/${complaintWargaBId}`)
          .set('Authorization', `Bearer ${skpd2Token}`),
        request(app)
          .patch(`/api/v1/complaints/${complaintWargaBId}/status`)
          .set('Authorization', `Bearer ${skpd2Token}`)
          .send({ status: 'diterima' }),
        request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/evidence`)
          .set('Authorization', `Bearer ${skpd2Token}`)
          .attach('photo', validPngBuffer, 'cross_skpd.png'),
        request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/return`)
          .set('Authorization', `Bearer ${skpd2Token}`)
          .send({ reason: 'Salah SKPD' }),
        request(app)
          .get(`/api/v1/complaints/${complaintWargaBId}/sla`)
          .set('Authorization', `Bearer ${skpd2Token}`),
      ];

      const results = await Promise.all(crossRequests);
      for (const res of results) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('menolak token palsu, kedaluwarsa, dan alg:none dengan 401 serta memastikan masa berlaku token <= 15 menit', async () => {
      const decodedValid = jwt.decode(adminToken);
      expect(decodedValid.exp - decodedValid.iat).toBeLessThanOrEqual(900);

      // 1. Token dipalsukan (ditandatangani dengan secret salah)
      const forgedToken = jwt.sign(
        { sub: adminId, email: adminEmail, role: 'admin', skpdId: null },
        'rahasia_palsu_penyerang'
      );

      // 2. Token kedaluwarsa
      const expiredToken = jwt.sign(
        { sub: adminId, email: adminEmail, role: 'admin', skpdId: null },
        config.jwt.accessSecret,
        { expiresIn: -10 }
      );

      // 3. Token dengan algoritma 'none' tanpa tanda tangan
      const b64Url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
      const algNoneToken = `${b64Url({ alg: 'none', typ: 'JWT' })}.${b64Url({
        sub: adminId,
        email: adminEmail,
        role: 'admin',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 600,
      })}.`;

      for (const badToken of [forgedToken, expiredToken, algNoneToken]) {
        const resMe = await request(app)
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${badToken}`);
        expect(resMe.status).toBe(401);
        expect(resMe.body.error.code).toBe('UNAUTHORIZED');

        const resAdmin = await request(app)
          .get('/api/v1/admin/users')
          .set('Authorization', `Bearer ${badToken}`);
        expect(resAdmin.status).toBe(401);

        // Pastikan optionalAuth juga menolak token palsu/alg:none
        const resOptional = await request(app)
          .post('/api/v1/complaints')
          .set('Authorization', `Bearer ${badToken}`)
          .field('title', 'Uji Token Buruk');
        expect(resOptional.status).toBe(401);
      }
    });
  });

  describe('4. Perlindungan Brute Force & Rate Limiting (NFR-S-04 / OWASP A07)', () => {
    beforeAll(() => {
      // Muat instance Express dengan NODE_ENV=production secara terisolasi agar limiter aktif
      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      jest.isolateModules(() => {
        prodApp = require('../src/app');
        prodPool = require('../src/db/pool');
      });
      process.env.NODE_ENV = prevEnv;
    });

    it('memicu rate limit 429 saat percobaan login salah berulang (brute force)', async () => {
      const targetEmail = `bruteforce_${timestamp}@example.com`;

      for (let i = 1; i <= config.rateLimit.authMax; i++) {
        const res = await request(prodApp).post('/api/v1/auth/login').send({
          email: targetEmail,
          password: 'PasswordSalahTerus123!',
        });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(prodApp).post('/api/v1/auth/login').send({
        email: targetEmail,
        password: 'PasswordSalahTerus123!',
      });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.error.code).toBe('TOO_MANY_REQUESTS');
    });

    it('membatasi pembuatan aduan maksimal 5 aduan per jam per pengguna (429 pada percobaan ke-6)', async () => {
      for (let i = 1; i <= config.rateLimit.complaintMax; i++) {
        const res = await request(prodApp)
          .post('/api/v1/complaints')
          .set('Authorization', `Bearer ${wargaAToken}`)
          .field('title', `Aduan Uji Rate Limit #${i}`)
          .field('categoryId', categoryId)
          .field('description', 'Pengujian batas laju aduan per jam')
          .field('lat', -7.0881)
          .field('lng', 110.9167)
          .field('accuracyM', 10)
          .attach('photos', validPngBuffer, `rate_${i}.png`);

        expect(res.status).toBe(201);
        createdComplaintIds.push(res.body.id);
      }

      const sixthRes = await request(prodApp)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaAToken}`)
        .field('title', 'Aduan Ke-6 Harus Ditolak')
        .field('categoryId', categoryId)
        .field('description', 'Harus terkena rate limit 429')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .attach('photos', validPngBuffer, 'rate_6.png');

      expect(sixthRes.status).toBe(429);
      expect(sixthRes.body.error.code).toBe('TOO_MANY_REQUESTS');
    });
  });

  describe('5. Validasi Upload Berbahaya & Netralisasi Path (FR-M1-07 / OWASP A04 & A08)', () => {
    it('menolak berkas .php dan .html berekstensi .jpg (termasuk magic bytes JPEG palsu), SVG, serta ukuran > 5 MB dengan 422', async () => {
      const phpPayload = Buffer.from('<?php system($_GET["cmd"]); ?>');
      const htmlPayload = Buffer.from('<!DOCTYPE html><html><script>alert(1)</script></html>');
      // Simulasi polyglot: magic bytes JPEG dipalsukan di awal skrip PHP
      const spoofedMagicPhp = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]),
        phpPayload,
      ]);
      const svgPayload = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><circle r="10"/></svg>'
      );
      const heicPayload = Buffer.from([
        0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
      ]);
      const oversizedPayload = Buffer.alloc(5 * 1024 * 1024 + 1024, 0x41);

      const badUploads = [
        { buf: phpPayload, file: 'shell.jpg', expectedIssue: 'invalid_image_type' },
        { buf: htmlPayload, file: 'phishing.jpg', expectedIssue: 'invalid_image_type' },
        { buf: spoofedMagicPhp, file: 'polyglot.jpg', expectedIssue: 'invalid_image_type' },
        { buf: svgPayload, file: 'xss.svg', expectedIssue: 'invalid_image_type' },
        { buf: svgPayload, file: 'xss_disguised.jpg', expectedIssue: 'invalid_image_type' },
        {
          buf: heicPayload,
          file: { filename: 'foto.heic', contentType: 'image/heic' },
          expectedIssue: 'invalid_image_type',
        },
        { buf: heicPayload, file: 'heic_disguised.jpg', expectedIssue: 'invalid_image_type' },
        {
          buf: validPngBuffer,
          file: { filename: 'spoof_mime.png', contentType: 'image/svg+xml' },
          expectedIssue: 'invalid_image_type',
        },
        {
          buf: validPngBuffer,
          file: { filename: 'spoof_heic.png', contentType: 'image/heic' },
          expectedIssue: 'invalid_image_type',
        },
        { buf: oversizedPayload, file: 'terlalu_besar.jpg', expectedIssue: 'file_too_large' },
      ];

      for (const item of badUploads) {
        const res = await request(app)
          .post('/api/v1/complaints')
          .set('Authorization', `Bearer ${wargaAToken}`)
          .field('title', 'Upload Berbahaya')
          .field('categoryId', categoryId)
          .field('description', 'Pengujian penolakan berkas berbahaya')
          .field('lat', -7.0881)
          .field('lng', 110.9167)
          .field('accuracyM', 10)
          .attach('photos', item.buf, item.file);

        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.details.some((d) => d.issue === item.expectedIssue)).toBe(true);
      }
    });

    it('menolak berkas berbahaya pada endpoint bukti penyelesaian SKPD (POST /complaints/:id/evidence)', async () => {
      // Ubah status aduan SKPD 1 ke 'diterima' dulu agar validasi status terpenuhi
      const statusRes = await request(app)
        .patch(`/api/v1/complaints/${complaintWargaBId}/status`)
        .set('Authorization', `Bearer ${skpd1Token}`)
        .send({ status: 'diterima' });
      expect(statusRes.status).toBe(200);

      const spoofedMagicHtml = Buffer.concat([
        Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]),
        Buffer.from('<script>alert(1)</script>'),
      ]);
      const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
      const oversizedPayload = Buffer.alloc(5 * 1024 * 1024 + 512, 0x42);

      for (const [buf, filename] of [
        [spoofedMagicHtml, 'evidence_polyglot.jpg'],
        [svgPayload, 'evidence.svg'],
        [oversizedPayload, 'evidence_big.jpg'],
      ]) {
        const res = await request(app)
          .post(`/api/v1/complaints/${complaintWargaBId}/evidence`)
          .set('Authorization', `Bearer ${skpd1Token}`)
          .attach('photo', buf, filename);

        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('menetralkan path traversal (../../) pada nama berkas dan memastikan berkas tersimpan bukan executable', async () => {
      const res = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaAToken}`)
        .field('title', 'Uji Path Traversal Upload')
        .field('categoryId', categoryId)
        .field('description', 'Nama berkas mengandung ../../')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .attach('photos', validPngBuffer, '../../../evil_traversal.png');

      expect(res.status).toBe(201);
      const complaintId = res.body.id;
      createdComplaintIds.push(complaintId);

      // Tidak ada berkas bernama evil_traversal di luar direktori aduan
      expect(fs.existsSync(path.join(tempUploadDir, 'evil_traversal.png'))).toBe(false);
      expect(fs.existsSync(path.resolve(tempUploadDir, '..', 'evil_traversal.png'))).toBe(false);

      const detailRes = await request(app)
        .get(`/api/v1/complaints/${complaintId}`)
        .set('Authorization', `Bearer ${wargaAToken}`);
      expect(detailRes.status).toBe(200);

      const photoUrl = detailRes.body.photos[0];
      expect(photoUrl).toMatch(
        new RegExp(`^/uploads/complaints/${complaintId}/[0-9a-f-]+\\.jpg$`)
      );

      // Verifikasi file fisik tersimpan aman, berformat JPEG, dan tanpa izin eksekusi (+x)
      const relativeSaved = photoUrl.replace(/^\/uploads\//, '');
      const savedFilePath = path.join(tempUploadDir, relativeSaved);
      expect(fs.existsSync(savedFilePath)).toBe(true);

      const stat = fs.statSync(savedFilePath);
      expect(stat.mode & 0o111).toBe(0);

      const savedBytes = fs.readFileSync(savedFilePath);
      expect(savedBytes[0]).toBe(0xff);
      expect(savedBytes[1]).toBe(0xd8);
      expect(savedBytes[2]).toBe(0xff);

      const thumbFilePath = savedFilePath.replace(/\.jpg$/, '_thumb.jpg');
      expect(fs.existsSync(thumbFilePath)).toBe(true);
      const thumbBytes = fs.readFileSync(thumbFilePath);
      expect(thumbBytes[0]).toBe(0xff);
      expect(thumbBytes[1]).toBe(0xd8);
      expect(thumbBytes[2]).toBe(0xff);

      // Unduhan via HTTP disajikan sebagai image/jpeg dengan nosniff
      const fileHttpRes = await request(app).get(photoUrl);
      expect(fileHttpRes.status).toBe(200);
      expect(fileHttpRes.headers['content-type']).toMatch(/image\/jpeg/i);
      expect(fileHttpRes.headers['x-content-type-options']).toBe('nosniff');

      // Traversal lewat URL /uploads/../../package.json maupun versi ter-encode harus ditolak
      const traversalGet = await request(app).get('/uploads/../../package.json');
      expect(traversalGet.status).toBe(404);

      const encodedTraversalGet = await request(app).get('/uploads/%2e%2e%2fpackage.json');
      expect([403, 404]).toContain(encodedTraversalGet.status);
    });
  });

  describe('6. Pencegahan Kebocoran Data Sensitif (NFR-S-02 / NFR-R-03 / OWASP A01, A02, A05)', () => {
    it('respons error (termasuk 500 tak terduga) tidak membocorkan stack trace atau detail internal', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const repoSpy = jest
        .spyOn(complaintRepository, 'findAllActiveCategories')
        .mockRejectedValueOnce(
          new Error('PG Error at /home/amrul/civicvoice/backend/src/db/pool.js:12: SELECT * FROM users')
        );

      try {
        const res500 = await request(app).get('/api/v1/categories');
        expect(res500.status).toBe(500);
        expect(res500.body).toEqual({
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Terjadi kesalahan internal pada server',
            details: [],
          },
        });

        const raw = JSON.stringify(res500.body);
        expect(raw).not.toMatch(/PG Error|\/home\/amrul|pool\.js|SELECT \*|stack/i);
      } finally {
        repoSpy.mockRestore();
        consoleErrorSpy.mockRestore();
      }
    });

    it('respons publik dan pelacakan tidak memuat reporter_id, email, kolom terenkripsi, atau password_hash', async () => {
      // Buat aduan anonim dari Warga A yang sedang login
      const anonRes = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaAToken}`)
        .field('title', 'Aduan Anonim Uji Kebocoran')
        .field('categoryId', categoryId)
        .field('description', 'Identitas tidak boleh bocor ke publik')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .field('isAnonymous', 'true')
        .attach('photos', validPngBuffer, 'anon_leak_check.png');

      expect(anonRes.status).toBe(201);
      const anonId = anonRes.body.id;
      const anonTicket = anonRes.body.ticketNo;
      createdComplaintIds.push(anonId);

      // Jadikan aduan Warga B selesai langsung di DB agar tampil di seluruh endpoint publik
      await pool.query("UPDATE complaints SET status = 'selesai' WHERE id = $1;", [
        complaintWargaBId,
      ]);

      const responsesToInspect = [
        await request(app).get(`/api/v1/complaints/track/${anonTicket}`),
        await request(app).get(`/api/v1/complaints/track/${complaintWargaBTicket}`),
        await request(app).get('/api/v1/public/complaints'),
        await request(app).get(`/api/v1/public/complaints/${complaintWargaBId}`),
        await request(app).get('/api/v1/public/heatmap'),
        await request(app).get('/api/v1/public/summary'),
        await request(app).get('/api/v1/public/export.csv'),
      ];

      for (const res of responsesToInspect) {
        expect(res.status).toBe(200);
        const bodyText = res.text || JSON.stringify(res.body);
        expect(bodyText).not.toContain(wargaAEmail);
        expect(bodyText).not.toContain(wargaBEmail);
        expect(bodyText).not.toContain(wargaAId);
        expect(bodyText).not.toContain(wargaBId);
        expect(bodyText).not.toMatch(/reporter_id|reporterId|reporter_identity_enc|password_hash/i);
      }

      // Cek juga endpoint auth dan admin tidak pernah memaparkan password_hash
      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${wargaAToken}`);
      expect(meRes.status).toBe(200);
      expect(JSON.stringify(meRes.body)).not.toMatch(/password_hash|passwordHash/i);

      const adminUsersRes = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminUsersRes.status).toBe(200);
      expect(JSON.stringify(adminUsersRes.body)).not.toMatch(/password_hash|passwordHash/i);
    });
  });

  describe('7. Header Keamanan (Helmet) & Kebijakan CORS (NFR-S-05 / OWASP A05)', () => {
    it('menyertakan header keamanan Helmet dan menghapus X-Powered-By pada respons API', async () => {
      const res = await request(app).get('/api/v1/categories');
      expect(res.status).toBe(200);

      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
      expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['content-security-policy']).toBeDefined();
      expect(res.headers['strict-transport-security']).toBeDefined();
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('menolak origin yang tidak terdaftar pada CORS dan mengizinkan origin terdaftar', async () => {
      const allowedOrigin = config.corsOrigin.split(',')[0].trim();
      const evilOrigin = 'https://evil-unregistered-domain.example';

      const evilGet = await request(app)
        .get('/api/v1/categories')
        .set('Origin', evilOrigin);
      expect(evilGet.headers['access-control-allow-origin']).toBeUndefined();

      const evilPreflight = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', evilOrigin)
        .set('Access-Control-Request-Method', 'POST');
      expect(evilPreflight.headers['access-control-allow-origin']).toBeUndefined();

      const allowedGet = await request(app)
        .get('/api/v1/categories')
        .set('Origin', allowedOrigin);
      expect(allowedGet.headers['access-control-allow-origin']).toBe(allowedOrigin);
    });
  });

  describe('8. Penyimpanan Kredensial & Enkripsi Database (FR-A-04 / NFR-S-02 / OWASP A02)', () => {
    it('menyimpan kata sandi di database dalam bentuk hash bcrypt (cost 12), bukan teks biasa', async () => {
      const dbRes = await pool.query('SELECT password_hash FROM users WHERE id = $1;', [wargaAId]);
      const storedHash = dbRes.rows[0].password_hash;

      expect(storedHash).not.toBe(plainPassword);
      expect(storedHash).toMatch(/^\$2[aby]\$12\$/);
      expect(bcrypt.getRounds(storedHash)).toBe(12);
      expect(await bcrypt.compare(plainPassword, storedHash)).toBe(true);
    });

    it('mengenkripsi identitas pelapor anonim dengan AES-256-GCM di database sehingga tidak terbaca tanpa kunci', async () => {
      const anonRes = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaAToken}`)
        .field('title', 'Aduan Anonim Verifikasi DB')
        .field('categoryId', categoryId)
        .field('description', 'Verifikasi ciphertext AES-256-GCM di kolom reporter_identity_enc')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .field('isAnonymous', 'true')
        .attach('photos', validPngBuffer, 'anon_db_check.png');

      expect(anonRes.status).toBe(201);
      const anonId = anonRes.body.id;
      createdComplaintIds.push(anonId);

      const dbRes = await pool.query(
        'SELECT reporter_id, is_anonymous, reporter_identity_enc FROM complaints WHERE id = $1;',
        [anonId]
      );
      const row = dbRes.rows[0];

      expect(row.reporter_id).toBeNull();
      expect(row.is_anonymous).toBe(true);
      expect(Buffer.isBuffer(row.reporter_identity_enc)).toBe(true);
      // Minimal 12 byte IV + 16 byte Auth Tag + ciphertext
      expect(row.reporter_identity_enc.length).toBeGreaterThan(28);

      // Nilai biner mentah tidak boleh memuat teks biasa email maupun userId
      const rawUtf8 = row.reporter_identity_enc.toString('utf8');
      expect(rawUtf8).not.toContain(wargaAEmail);
      expect(rawUtf8).not.toContain(wargaAId);

      // Dekripsi dengan kunci yang salah harus gagal
      const wrongKey = crypto.randomBytes(32);
      const iv = row.reporter_identity_enc.subarray(0, 12);
      const authTag = row.reporter_identity_enc.subarray(12, 28);
      const ciphertext = row.reporter_identity_enc.subarray(28);
      const wrongDecipher = crypto.createDecipheriv('aes-256-gcm', wrongKey, iv);
      wrongDecipher.setAuthTag(authTag);
      expect(() => {
        Buffer.concat([wrongDecipher.update(ciphertext), wrongDecipher.final()]);
      }).toThrow();

      // Dekripsi dengan kunci aplikasi mengembalikan JSON identitas asli
      const decrypted = JSON.parse(cryptoHelper.decrypt(row.reporter_identity_enc));
      expect(decrypted.id).toBe(wargaAId);
      expect(decrypted.email).toBe(wargaAEmail);
    });
  });
});
