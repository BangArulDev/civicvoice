const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/common/config');

describe('M2 Triage, Disposition & SLA Integration Tests', () => {
  const timestamp = Date.now();
  let validPngBuffer;

  let catRoadId;
  let catTrashId;
  let dpuSkpdId;
  let dlhSkpdId;

  let wargaUserId;
  let operatorUserId;
  let dpuUserId;
  let dlhUserId;
  let orphanSkpdUserId;

  let wargaToken;
  let operatorToken;
  let dpuToken;
  let dlhToken;
  let orphanSkpdToken;

  let mainComplaintId;
  let freshComplaintId;
  let rejectComplaintId;

  const createdComplaintDirs = [];

  beforeAll(async () => {
    validPngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 20, g: 160, b: 90 },
      },
    })
      .png()
      .toBuffer();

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

    // Pastikan 4 SKPD uji tersedia
    const dpuRes = await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Dinas Pekerjaan Umum', 'DPU', 'Infrastruktur jalan')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    dpuSkpdId = dpuRes.rows[0].id;

    const dlhRes = await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Dinas Lingkungan Hidup (Kebersihan)', 'DLH', 'Persampahan dan kebersihan')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    dlhSkpdId = dlhRes.rows[0].id;

    await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Dinas Perhubungan', 'DISHUB', 'Penerangan jalan umum dan lalu lintas')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE;`
    );

    await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Satpol PP', 'SATPOLPP', 'Ketertiban umum dan penertiban')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE;`
    );

    // Pastikan dua kategori aktif tersedia
    const cat1Res = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ('Jalan Rusak', 'Laporan jalan berlubang', TRUE)
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    catRoadId = cat1Res.rows[0].id;

    const cat2Res = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ('Sampah Menumpuk', 'Laporan tumpukan sampah', TRUE)
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    catTrashId = cat2Res.rows[0].id;

    // Ambil role IDs
    const roleRows = await pool.query(
      "SELECT id, name FROM roles WHERE name IN ('warga', 'operator', 'skpd');"
    );
    const roleMap = {};
    roleRows.rows.forEach((r) => {
      roleMap[r.name] = r.id;
    });

    const passHash = await bcrypt.hash('Password123!', 4);

    const wargaEmail = `warga_flow_${timestamp}@example.com`;
    const opEmail = `op_flow_${timestamp}@civicvoice.grobo.go.id`;
    const dpuEmail = `dpu_flow_${timestamp}@civicvoice.grobo.go.id`;
    const dlhEmail = `dlh_flow_${timestamp}@civicvoice.grobo.go.id`;
    const orphanEmail = `orphan_skpd_${timestamp}@civicvoice.grobo.go.id`;

    const uWarga = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, 'Warga Flow', $3, TRUE) RETURNING id;`,
      [wargaEmail, passHash, roleMap.warga]
    );
    wargaUserId = uWarga.rows[0].id;

    const uOp = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, 'Operator Flow', $3, TRUE) RETURNING id;`,
      [opEmail, passHash, roleMap.operator]
    );
    operatorUserId = uOp.rows[0].id;

    const uDpu = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
       VALUES ($1, $2, 'Petugas DPU Flow', $3, $4, TRUE) RETURNING id;`,
      [dpuEmail, passHash, roleMap.skpd, dpuSkpdId]
    );
    dpuUserId = uDpu.rows[0].id;

    const uDlh = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
       VALUES ($1, $2, 'Petugas DLH Flow', $3, $4, TRUE) RETURNING id;`,
      [dlhEmail, passHash, roleMap.skpd, dlhSkpdId]
    );
    dlhUserId = uDlh.rows[0].id;

    const uOrphan = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
       VALUES ($1, $2, 'Petugas Tanpa SKPD', $3, NULL, TRUE) RETURNING id;`,
      [orphanEmail, passHash, roleMap.skpd]
    );
    orphanSkpdUserId = uOrphan.rows[0].id;

    const login = async (email) => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email,
        password: 'Password123!',
      });
      return res.body.accessToken;
    };

    wargaToken = await login(wargaEmail);
    operatorToken = await login(opEmail);
    dpuToken = await login(dpuEmail);
    dlhToken = await login(dlhEmail);
    orphanSkpdToken = await login(orphanEmail);
  }, 30000);

  afterAll(async () => {
    for (const dir of createdComplaintDirs) {
      if (fs.existsSync(dir)) {
        try {
          fs.rmSync(dir, { recursive: true, force: true });
        } catch (e) {}
      }
    }

    const complaintIds = [mainComplaintId, freshComplaintId, rejectComplaintId].filter(Boolean);
    if (complaintIds.length > 0) {
      await pool.query('DELETE FROM complaints WHERE id = ANY($1::uuid[]);', [complaintIds]);
    }

    const userIds = [wargaUserId, operatorUserId, dpuUserId, dlhUserId, orphanSkpdUserId].filter(
      Boolean
    );
    if (userIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[]);', [userIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[]);', [userIds]);
    }

    await pool.end();
  });

  describe('1. Alur Penuh: Warga Kirim -> Operator Verify -> Operator Disposisi -> SKPD Tasks', () => {
    it('warga berhasil membuat aduan baru dan masuk antrean triage', async () => {
      const res = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaToken}`)
        .field('title', 'Jalan Berlubang Dekat Alun-Alun Purwodadi')
        .field('categoryId', catRoadId)
        .field('description', 'Lubang lebar sekitar 1 meter di jalur utama.')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .field('accuracyM', 10)
        .attach('photos', validPngBuffer, 'jalan.png');

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('baru');
      mainComplaintId = res.body.id;
      createdComplaintDirs.push(path.join(config.uploadDir, 'complaints', mainComplaintId));

      // Buat 2 aduan tambahan untuk pengujian kasus error & penolakan
      const cFresh = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaToken}`)
        .field('title', 'Aduan Belum Diverifikasi')
        .field('categoryId', catRoadId)
        .field('description', 'Untuk uji disposisi sebelum verify')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .attach('photos', validPngBuffer, 'fresh.png');
      freshComplaintId = cFresh.body.id;
      createdComplaintDirs.push(path.join(config.uploadDir, 'complaints', freshComplaintId));

      const cReject = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaToken}`)
        .field('title', 'Aduan Uji Tolak')
        .field('categoryId', catRoadId)
        .field('description', 'Untuk uji reject')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .attach('photos', validPngBuffer, 'reject.png');
      rejectComplaintId = cReject.body.id;
      createdComplaintDirs.push(path.join(config.uploadDir, 'complaints', rejectComplaintId));
    });

    it('menolak disposisi dari status "baru" dengan status 409', async () => {
      const res = await request(app)
        .post(`/api/v1/complaints/${freshComplaintId}/disposition`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ skpdId: dpuSkpdId, note: 'Coba disposisi prematur' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toBe('Aduan belum diverifikasi atau sudah didisposisi');
    });

    it('menolak reject tanpa reason dengan status 422', async () => {
      const res = await request(app)
        .patch(`/api/v1/triage/${rejectComplaintId}/verify`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ action: 'reject' });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('operator berhasil menolak aduan dengan reason dan mencatat history serta audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/triage/${rejectComplaintId}/verify`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ action: 'reject', reason: 'Aduan merupakan duplikat laporan sebelumnya' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ditolak');

      const historyRes = await pool.query(
        'SELECT status, note FROM status_history WHERE complaint_id = $1 ORDER BY id DESC LIMIT 1;',
        [rejectComplaintId]
      );
      expect(historyRes.rows[0].status).toBe('ditolak');
      expect(historyRes.rows[0].note).toBe('Aduan merupakan duplikat laporan sebelumnya');

      const auditRes = await pool.query(
        "SELECT action, user_id FROM audit_logs WHERE entity_id = $1 AND action = 'complaint.reject';",
        [rejectComplaintId]
      );
      expect(auditRes.rows.length).toBe(1);
      expect(auditRes.rows[0].user_id).toBe(operatorUserId);
    });

    it('operator berhasil memverifikasi aduan utama dan mengubah prioritas serta kategori', async () => {
      const res = await request(app)
        .patch(`/api/v1/triage/${mainComplaintId}/verify`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          action: 'verify',
          categoryId: catRoadId,
          priority: 3,
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('diverifikasi');
      expect(res.body.priority).toBe(3);
      expect(res.body.categoryId).toBe(catRoadId);

      // Verifikasi ulang aduan yang sudah diverifikasi harus ditolak 409
      const repeatRes = await request(app)
        .patch(`/api/v1/triage/${mainComplaintId}/verify`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ action: 'verify' });
      expect(repeatRes.status).toBe(409);
    });

    it('operator mendisposisikan aduan ke Dinas PU dan mengisi sla_tracking tepat +72 jam', async () => {
      const res = await request(app)
        .post(`/api/v1/complaints/${mainComplaintId}/disposition`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({
          skpdId: dpuSkpdId,
          note: 'Mohon segera ditambal karena jalan utama',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.complaintId).toBe(mainComplaintId);
      expect(res.body.skpdId).toBe(dpuSkpdId);
      expect(res.body.operatorId).toBe(operatorUserId);
      expect(res.body).toHaveProperty('disposedAt');
      expect(res.body).toHaveProperty('dueAt');

      // Cek presisi 72 jam dari respons
      const diffMsResp = new Date(res.body.dueAt).getTime() - new Date(res.body.disposedAt).getTime();
      expect(diffMsResp).toBe(72 * 3600 * 1000);

      // Cek langsung di database dispositions & sla_tracking
      const dbCheck = await pool.query(
        `SELECT d.disposed_at, s.due_at
         FROM dispositions d
         JOIN sla_tracking s ON d.complaint_id = s.complaint_id
         WHERE d.complaint_id = $1 AND d.returned_at IS NULL;`,
        [mainComplaintId]
      );
      expect(dbCheck.rows.length).toBe(1);
      const diffMsDb =
        new Date(dbCheck.rows[0].due_at).getTime() - new Date(dbCheck.rows[0].disposed_at).getTime();
      expect(diffMsDb).toBe(72 * 3600 * 1000);
    });

    it('aduan muncul di GET /skpd/tasks petugas Dinas PU dan TIDAK muncul untuk DLH', async () => {
      const dpuRes = await request(app)
        .get('/api/v1/skpd/tasks?status=didisposisi&page=1&limit=20')
        .set('Authorization', `Bearer ${dpuToken}`);

      expect(dpuRes.status).toBe(200);
      expect(Array.isArray(dpuRes.body.data)).toBe(true);
      const task = dpuRes.body.data.find((t) => t.id === mainComplaintId);
      expect(task).toBeDefined();
      expect(task.status).toBe('didisposisi');
      expect(task.priority).toBe(3);
      expect(task).toHaveProperty('dueAt');
      expect(typeof task.remainingSeconds).toBe('number');
      expect(task.remainingSeconds).toBeGreaterThan(71 * 3600);

      const dlhRes = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${dlhToken}`);

      expect(dlhRes.status).toBe(200);
      const dlhTask = dlhRes.body.data.find((t) => t.id === mainComplaintId);
      expect(dlhTask).toBeUndefined();
    });

    it('GET /complaints/:id mengizinkan SKPD pemegang (beserta history & disposition) dan menolak SKPD lain 403', async () => {
      const dpuDetail = await request(app)
        .get(`/api/v1/complaints/${mainComplaintId}`)
        .set('Authorization', `Bearer ${dpuToken}`);

      expect(dpuDetail.status).toBe(200);
      expect(dpuDetail.body.id).toBe(mainComplaintId);
      expect(Array.isArray(dpuDetail.body.history)).toBe(true);
      expect(dpuDetail.body.history.length).toBeGreaterThanOrEqual(3);
      expect(dpuDetail.body.disposition).toBeDefined();
      expect(dpuDetail.body.disposition.skpdId).toBe(dpuSkpdId);

      // Petugas DLH tidak boleh melihat aduan milik DPU
      const dlhDetail = await request(app)
        .get(`/api/v1/complaints/${mainComplaintId}`)
        .set('Authorization', `Bearer ${dlhToken}`);

      expect(dlhDetail.status).toBe(403);
      expect(dlhDetail.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Kontrol Akses RBAC Lintas Peran', () => {
    it('warga mendapat 403 di semua endpoint operator dan SKPD', async () => {
      const r1 = await request(app)
        .get('/api/v1/triage/queue')
        .set('Authorization', `Bearer ${wargaToken}`);
      expect(r1.status).toBe(403);

      const r2 = await request(app)
        .patch(`/api/v1/triage/${freshComplaintId}/verify`)
        .set('Authorization', `Bearer ${wargaToken}`)
        .send({ action: 'verify' });
      expect(r2.status).toBe(403);

      const r3 = await request(app)
        .post(`/api/v1/complaints/${freshComplaintId}/disposition`)
        .set('Authorization', `Bearer ${wargaToken}`)
        .send({ skpdId: dpuSkpdId });
      expect(r3.status).toBe(403);

      const r4 = await request(app)
        .post(`/api/v1/complaints/${mainComplaintId}/return`)
        .set('Authorization', `Bearer ${wargaToken}`)
        .send({ reason: 'Coba return sebagai warga' });
      expect(r4.status).toBe(403);

      const r5 = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${wargaToken}`);
      expect(r5.status).toBe(403);
    });

    it('petugas SKPD tanpa skpd_id mendapat 403 di GET /skpd/tasks', async () => {
      const res = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${orphanSkpdToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('petugas SKPD lain mendapat 403 saat mencoba mengembalikan aduan yang bukan miliknya', async () => {
      const res = await request(app)
        .post(`/api/v1/complaints/${mainComplaintId}/return`)
        .set('Authorization', `Bearer ${dlhToken}`)
        .send({ reason: 'Bukan wewenang kami' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('3. Pengembalian Aduan (Return) oleh SKPD & Disposisi Ulang oleh Operator', () => {
    it('SKPD pemegang berhasil mengembalikan aduan ke status diverifikasi dan menghapus SLA', async () => {
      const returnRes = await request(app)
        .post(`/api/v1/complaints/${mainComplaintId}/return`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ reason: 'Lokasi ini sebenarnya tumpukan sampah, wewenang DLH' });

      expect(returnRes.status).toBe(200);
      expect(returnRes.body.status).toBe('diverifikasi');
      expect(returnRes.body.skpdId).toBeNull();

      // Pastikan sla_tracking sudah terhapus
      const slaRes = await pool.query('SELECT * FROM sla_tracking WHERE complaint_id = $1;', [
        mainComplaintId,
      ]);
      expect(slaRes.rows.length).toBe(0);

      // Pastikan returned_at dan return_reason terisi pada disposition lama
      const dispRes = await pool.query(
        'SELECT returned_at, return_reason FROM dispositions WHERE complaint_id = $1 ORDER BY id DESC LIMIT 1;',
        [mainComplaintId]
      );
      expect(dispRes.rows[0].returned_at).not.toBeNull();
      expect(dispRes.rows[0].return_reason).toBe(
        'Lokasi ini sebenarnya tumpukan sampah, wewenang DLH'
      );

      // Pastikan tidak lagi muncul di tugas DPU
      const dpuTasks = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${dpuToken}`);
      expect(dpuTasks.body.data.find((t) => t.id === mainComplaintId)).toBeUndefined();

      // Pastikan muncul lagi di antrean triage operator
      let queueRes = await request(app)
        .get('/api/v1/triage/queue?limit=100')
        .set('Authorization', `Bearer ${operatorToken}`);
      if (queueRes.body.total > 100) {
        const lastPage = Math.ceil(queueRes.body.total / 100);
        queueRes = await request(app)
          .get(`/api/v1/triage/queue?page=${lastPage}&limit=100`)
          .set('Authorization', `Bearer ${operatorToken}`);
      }
      expect(queueRes.body.data.find((q) => q.id === mainComplaintId)).toBeDefined();
    });

    it('operator dapat mendisposisikan ulang aduan yang dikembalikan ke SKPD baru (DLH)', async () => {
      const reDisposeRes = await request(app)
        .post(`/api/v1/complaints/${mainComplaintId}/disposition`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ skpdId: dlhSkpdId, note: 'Disposisi ulang ke DLH sesuai catatan DPU' });

      expect(reDisposeRes.status).toBe(201);
      expect(reDisposeRes.body.skpdId).toBe(dlhSkpdId);

      // Sekarang muncul di tugas DLH
      const dlhTasks = await request(app)
        .get('/api/v1/skpd/tasks')
        .set('Authorization', `Bearer ${dlhToken}`);
      expect(dlhTasks.body.data.find((t) => t.id === mainComplaintId)).toBeDefined();
    });

    it('seluruh perubahan status tercatat lengkap di status_history dan audit_logs', async () => {
      const historyRes = await pool.query(
        'SELECT status, note FROM status_history WHERE complaint_id = $1 ORDER BY id ASC;',
        [mainComplaintId]
      );
      const statuses = historyRes.rows.map((r) => r.status);
      expect(statuses).toEqual([
        'baru',
        'diverifikasi',
        'didisposisi',
        'diverifikasi',
        'didisposisi',
      ]);

      const auditRes = await pool.query(
        'SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY id ASC;',
        [mainComplaintId]
      );
      const actions = auditRes.rows.map((r) => r.action);
      expect(actions).toEqual([
        'complaint.verify',
        'complaint.disposition',
        'complaint.return',
        'complaint.disposition',
      ]);
    });
  });

  describe('4. Daftar SKPD Tujuan Disposisi (GET /api/v1/skpd)', () => {
    it('harus menolak permintaan tanpa token dengan status 401', async () => {
      const res = await request(app).get('/api/v1/skpd');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('harus menolak warga dengan status 403', async () => {
      const res = await request(app)
        .get('/api/v1/skpd')
        .set('Authorization', `Bearer ${wargaToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('harus mengembalikan daftar SKPD aktif terurut nama untuk operator (minimal 4 SKPD)', async () => {
      const res = await request(app)
        .get('/api/v1/skpd')
        .set('Authorization', `Bearer ${operatorToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(4);

      res.body.data.forEach((item) => {
        expect(typeof item.id).toBe('number');
        expect(typeof item.name).toBe('string');
      });

      const names = res.body.data.map((item) => item.name);
      const sortedNames = [...names].sort((a, b) => a.localeCompare(b));
      expect(names).toEqual(sortedNames);
    });
  });
});
