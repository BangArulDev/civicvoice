const fs = require('fs');
const os = require('os');
const path = require('path');

// Gunakan direktori UPLOAD_DIR sementara agar test tidak mengotori folder uploads utama
const tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civicvoice-sla-test-'));
process.env.UPLOAD_DIR = tempUploadDir;

const request = require('supertest');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const pool = require('../src/db/pool');
const slaService = require('../src/modules/sla/service');

describe('M3 SLA, Progress Status, Evidence & Scheduler Integration Tests', () => {
  const timestamp = Date.now();
  let validPngBuffer;
  const fakeImageBuffer = Buffer.from('BUKAN_GAMBAR_ASLI_HANYA_TEKS');

  let categoryId;
  let dpuSkpdId;
  let dlhSkpdId;

  let wargaUserId;
  let operatorUserId;
  let adminUserId;
  let dpuUserId;
  let dlhUserId;

  let wargaToken;
  let operatorToken;
  let dpuToken;
  let dlhToken;

  let fullFlowComplaintId;
  let fullFlowTicketNo;
  let guardComplaintId;
  let slaSchedulerComplaintId;
  let undisposedComplaintId;

  beforeAll(async () => {
    validPngBuffer = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 3,
        background: { r: 30, g: 140, b: 220 },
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

    const dpuRes = await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Dinas Pekerjaan Umum', 'DPU', 'Infrastruktur jalan')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    dpuSkpdId = dpuRes.rows[0].id;

    const dlhRes = await pool.query(
      `INSERT INTO skpd (name, code, description)
       VALUES ('Dinas Lingkungan Hidup (Kebersihan)', 'DLH', 'Persampahan')
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    dlhSkpdId = dlhRes.rows[0].id;

    const catRes = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ('Jalan Rusak', 'Laporan jalan rusak', TRUE)
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    categoryId = catRes.rows[0].id;

    const roleRows = await pool.query(
      "SELECT id, name FROM roles WHERE name IN ('warga', 'operator', 'skpd', 'admin');"
    );
    const roleMap = {};
    roleRows.rows.forEach((r) => {
      roleMap[r.name] = r.id;
    });

    const passHash = await bcrypt.hash('Password123!', 4);

    const emails = {
      warga: `warga_sla_${timestamp}@example.com`,
      operator: `op_sla_${timestamp}@civicvoice.grobo.go.id`,
      admin: `admin_sla_${timestamp}@civicvoice.grobo.go.id`,
      dpu: `dpu_sla_${timestamp}@civicvoice.grobo.go.id`,
      dlh: `dlh_sla_${timestamp}@civicvoice.grobo.go.id`,
    };

    const insertUser = async (email, fullName, roleName, skpdId = null) => {
      const res = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id;`,
        [email, passHash, fullName, roleMap[roleName], skpdId]
      );
      return res.rows[0].id;
    };

    wargaUserId = await insertUser(emails.warga, 'Warga SLA', 'warga');
    operatorUserId = await insertUser(emails.operator, 'Operator SLA', 'operator');
    adminUserId = await insertUser(emails.admin, 'Admin SLA', 'admin');
    dpuUserId = await insertUser(emails.dpu, 'Petugas DPU SLA', 'skpd', dpuSkpdId);
    dlhUserId = await insertUser(emails.dlh, 'Petugas DLH SLA', 'skpd', dlhSkpdId);

    const login = async (email) => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email,
        password: 'Password123!',
      });
      return res.body.accessToken;
    };

    wargaToken = await login(emails.warga);
    operatorToken = await login(emails.operator);
    dpuToken = await login(emails.dpu);
    dlhToken = await login(emails.dlh);
  }, 30000);

  afterAll(async () => {
    const complaintIds = [
      fullFlowComplaintId,
      guardComplaintId,
      slaSchedulerComplaintId,
      undisposedComplaintId,
    ].filter(Boolean);

    if (complaintIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE entity_id = ANY($1::text[]);', [
        complaintIds,
      ]);
      await pool.query('DELETE FROM complaints WHERE id = ANY($1::uuid[]);', [complaintIds]);
    }

    const userIds = [wargaUserId, operatorUserId, adminUserId, dpuUserId, dlhUserId].filter(
      Boolean
    );
    if (userIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[]);', [userIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[]);', [userIds]);
    }

    if (fs.existsSync(tempUploadDir)) {
      fs.rmSync(tempUploadDir, { recursive: true, force: true });
    }

    await pool.end();
  });

  const createVerifiedAndDisposedComplaint = async (title) => {
    const createRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${wargaToken}`)
      .field('title', title)
      .field('categoryId', categoryId)
      .field('description', 'Deskripsi pengujian M3 SLA')
      .field('lat', -7.0881)
      .field('lng', 110.9167)
      .field('accuracyM', 10)
      .attach('photos', validPngBuffer, 'aduan.png');

    const complaintId = createRes.body.id;

    await request(app)
      .patch(`/api/v1/triage/${complaintId}/verify`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ action: 'verify', priority: 2 });

    await request(app)
      .post(`/api/v1/complaints/${complaintId}/disposition`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ skpdId: dpuSkpdId, note: 'Segera ditangani' });

    return { id: complaintId, ticketNo: createRes.body.ticketNo };
  };

  describe('1. Alur Penuh Penanganan SKPD & Notifikasi ke Warga', () => {
    it('menjalankan alur penuh: kirim -> verify -> disposisi -> terima -> proses -> unggah bukti -> selesai', async () => {
      const created = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaToken}`)
        .field('title', 'Jalan Berlubang Alur Penuh M3')
        .field('categoryId', categoryId)
        .field('description', 'Lubang cukup dalam di pertigaan')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .attach('photos', validPngBuffer, 'awal.png');

      expect(created.status).toBe(201);
      fullFlowComplaintId = created.body.id;
      fullFlowTicketNo = created.body.ticketNo;

      // Verify & disposisi
      const vRes = await request(app)
        .patch(`/api/v1/triage/${fullFlowComplaintId}/verify`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ action: 'verify', priority: 2 });
      expect(vRes.status).toBe(200);

      const dRes = await request(app)
        .post(`/api/v1/complaints/${fullFlowComplaintId}/disposition`)
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ skpdId: dpuSkpdId, note: 'Mohon segera ditambal' });
      expect(dRes.status).toBe(201);

      // SKPD menerima
      const rcvRes = await request(app)
        .patch(`/api/v1/complaints/${fullFlowComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'diterima', note: 'Tim lapangan menerima tugas' });
      expect(rcvRes.status).toBe(200);
      expect(rcvRes.body.status).toBe('diterima');

      // SKPD memproses
      const procRes = await request(app)
        .patch(`/api/v1/complaints/${fullFlowComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'diproses', note: 'Sedang dilakukan penambalan aspal' });
      expect(procRes.status).toBe(200);
      expect(procRes.body.status).toBe('diproses');

      // SKPD unggah bukti penyelesaian
      const evRes = await request(app)
        .post(`/api/v1/complaints/${fullFlowComplaintId}/evidence`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .field('note', 'Aspal sudah ditambal rapi')
        .attach('photo', validPngBuffer, 'selesai.png');
      expect(evRes.status).toBe(201);
      expect(evRes.body.complaintId).toBe(fullFlowComplaintId);
      expect(evRes.body.photoUrl).toMatch(/^\/uploads\/evidence\//);
      expect(evRes.body.thumbUrl).toMatch(/_thumb\.jpg$/);
      expect(evRes.body.note).toBe('Aspal sudah ditambal rapi');

      // Pastikan berkas fisik benar-benar ada di tempUploadDir
      const relPhoto = evRes.body.photoUrl.replace(/^\/uploads\//, '');
      const relThumb = evRes.body.thumbUrl.replace(/^\/uploads\//, '');
      expect(fs.existsSync(path.join(tempUploadDir, relPhoto))).toBe(true);
      expect(fs.existsSync(path.join(tempUploadDir, relThumb))).toBe(true);

      // SKPD menyelesaikan aduan
      const doneRes = await request(app)
        .patch(`/api/v1/complaints/${fullFlowComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'selesai', note: 'Perbaikan selesai dilaksanakan' });
      expect(doneRes.status).toBe(200);
      expect(doneRes.body.status).toBe('selesai');

      // Cek GET /complaints/:id memuat daftar bukti penyelesaian (photoUrl dan thumbUrl)
      const detailRes = await request(app)
        .get(`/api/v1/complaints/${fullFlowComplaintId}`)
        .set('Authorization', `Bearer ${operatorToken}`);
      expect(detailRes.status).toBe(200);
      expect(Array.isArray(detailRes.body.evidence)).toBe(true);
      expect(detailRes.body.evidence.length).toBe(1);
      expect(detailRes.body.evidence[0].photoUrl).toBe(evRes.body.photoUrl);
      expect(detailRes.body.evidence[0].thumbUrl).toBe(evRes.body.thumbUrl);

      // Cek GET /complaints/:id/sla berstatus completed
      const slaRes = await request(app)
        .get(`/api/v1/complaints/${fullFlowComplaintId}/sla`)
        .set('Authorization', `Bearer ${operatorToken}`);
      expect(slaRes.status).toBe(200);
      expect(slaRes.body.state).toBe('completed');
      expect(slaRes.body.completedAt).not.toBeNull();

      // Cek semua notifikasi warga untuk aduan ini terbentuk dengan urutan yang benar
      const notifDb = await pool.query(
        `SELECT type, title, body
         FROM notifications
         WHERE user_id = $1 AND complaint_id = $2
         ORDER BY id ASC;`,
        [wargaUserId, fullFlowComplaintId]
      );
      expect(notifDb.rows.length).toBe(5);
      expect(notifDb.rows.every((n) => n.type === 'status_changed')).toBe(true);
      expect(notifDb.rows[0].title).toContain('Diverifikasi');
      expect(notifDb.rows[1].title).toContain('Didisposisikan');
      expect(notifDb.rows[2].body).toContain('diterima');
      expect(notifDb.rows[3].body).toContain('diproses');
      expect(notifDb.rows[4].body).toContain('selesai');
      expect(notifDb.rows.every((n) => n.body.includes(fullFlowTicketNo))).toBe(true);
    });
  });

  describe('2. Validasi Transisi Status, Bukti Wajib, RBAC, dan Batasan Foto Bukti', () => {
    it('menolak lompat status (didisposisi langsung ke selesai) dengan 409 dan RBAC 403', async () => {
      const created = await createVerifiedAndDisposedComplaint('Aduan Uji Guard Status');
      guardComplaintId = created.id;

      // Warga mendapat 403 pada endpoint status, evidence, dan sla
      const rWargaStatus = await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${wargaToken}`)
        .send({ status: 'diterima' });
      expect(rWargaStatus.status).toBe(403);

      const rWargaEvidence = await request(app)
        .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
        .set('Authorization', `Bearer ${wargaToken}`)
        .attach('photo', validPngBuffer, 'ev.png');
      expect(rWargaEvidence.status).toBe(403);

      const rWargaSla = await request(app)
        .get(`/api/v1/complaints/${guardComplaintId}/sla`)
        .set('Authorization', `Bearer ${wargaToken}`);
      expect(rWargaSla.status).toBe(403);

      // Petugas SKPD lain (DLH) mendapat 403
      const rDlhStatus = await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${dlhToken}`)
        .send({ status: 'diterima' });
      expect(rDlhStatus.status).toBe(403);

      const rDlhEvidence = await request(app)
        .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
        .set('Authorization', `Bearer ${dlhToken}`)
        .attach('photo', validPngBuffer, 'ev.png');
      expect(rDlhEvidence.status).toBe(403);

      const rDlhSla = await request(app)
        .get(`/api/v1/complaints/${guardComplaintId}/sla`)
        .set('Authorization', `Bearer ${dlhToken}`);
      expect(rDlhSla.status).toBe(403);

      // Lompat status: didisposisi -> selesai ditolak 409
      const jumpRes = await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'selesai' });
      expect(jumpRes.status).toBe(409);
      expect(jumpRes.body.error.code).toBe('CONFLICT');

      // Unggah bukti sebelum diterima (masih didisposisi) ditolak 409
      const earlyEvRes = await request(app)
        .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .attach('photo', validPngBuffer, 'early.png');
      expect(earlyEvRes.status).toBe(409);
    });

    it('menolak status selesai tanpa bukti (422 evidence_required), file bukan gambar (422), dan foto ke-6 (422)', async () => {
      // Transisi sah ke diterima -> diproses tanpa mengunggah bukti
      await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'diterima' });

      await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'diproses' });

      // Coba selesai tanpa bukti -> 422 evidence_required
      const noEvidenceRes = await request(app)
        .patch(`/api/v1/complaints/${guardComplaintId}/status`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .send({ status: 'selesai' });

      expect(noEvidenceRes.status).toBe(422);
      expect(noEvidenceRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(noEvidenceRes.body.error.details[0].issue).toBe('evidence_required');

      // Berkas bukan gambar ditolak 422
      const fakeRes = await request(app)
        .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .attach('photo', fakeImageBuffer, 'palsu.jpg');

      expect(fakeRes.status).toBe(422);
      expect(fakeRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(fakeRes.body.error.details[0].issue).toBe('invalid_image_type');

      // Unggah 5 foto bukti berhasil, lalu foto ke-6 ditolak 422
      for (let i = 1; i <= 5; i++) {
        const upRes = await request(app)
          .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
          .set('Authorization', `Bearer ${dpuToken}`)
          .field('note', `Bukti ke-${i}`)
          .attach('photo', validPngBuffer, `bukti_${i}.png`);
        expect(upRes.status).toBe(201);
      }

      const sixthRes = await request(app)
        .post(`/api/v1/complaints/${guardComplaintId}/evidence`)
        .set('Authorization', `Bearer ${dpuToken}`)
        .field('note', 'Bukti ke-6')
        .attach('photo', validPngBuffer, 'bukti_6.png');

      expect(sixthRes.status).toBe(422);
      expect(sixthRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /complaints/:id/sla mengembalikan 404 untuk aduan yang belum didisposisi', async () => {
      const createRes = await request(app)
        .post('/api/v1/complaints')
        .set('Authorization', `Bearer ${wargaToken}`)
        .field('title', 'Aduan Belum Didisposisi')
        .field('categoryId', categoryId)
        .field('description', 'Untuk uji 404 SLA')
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .attach('photos', validPngBuffer, 'baru.png');

      undisposedComplaintId = createRes.body.id;

      const slaRes = await request(app)
        .get(`/api/v1/complaints/${undisposedComplaintId}/sla`)
        .set('Authorization', `Bearer ${operatorToken}`);
      expect(slaRes.status).toBe(404);
      expect(slaRes.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('3. Penjadwal SLA (runSlaCheck): Warning, Breach, Eskalasi & Idempotensi', () => {
    it('memproses warning (6 jam lagi) dan breach (masa lalu) secara idempoten tanpa duplikasi serta mengabaikan aduan selesai', async () => {
      const created = await createVerifiedAndDisposedComplaint('Aduan Uji Penjadwal SLA');
      slaSchedulerComplaintId = created.id;

      // Pastikan aduan yang sudah selesai (fullFlowComplaintId) walau due_at di masa lalu TIDAK pernah ditandai breach
      await pool.query(
        "UPDATE sla_tracking SET due_at = now() - INTERVAL '5 hours' WHERE complaint_id = $1;",
        [fullFlowComplaintId]
      );

      // Isolasikan baris sla_tracking lain (mis. dari seed:demo) selama uji runSlaCheck lalu pulihkan di finally
      const otherOpenRes = await pool.query(
        `SELECT complaint_id, due_at
         FROM sla_tracking
         WHERE complaint_id NOT IN ($1, $2) AND completed_at IS NULL;`,
        [fullFlowComplaintId, slaSchedulerComplaintId]
      );
      const otherOpenRows = otherOpenRes.rows;

      try {
        if (otherOpenRows.length > 0) {
          await pool.query(
            `UPDATE sla_tracking
             SET due_at = now() + INTERVAL '30 days'
             WHERE complaint_id = ANY($1::uuid[]);`,
            [otherOpenRows.map((r) => r.complaint_id)]
          );
        }

        // 1. Ubah due_at aduan uji menjadi 6 jam lagi (<= 12 jam) -> warned = 1
        await pool.query(
          "UPDATE sla_tracking SET due_at = now() + INTERVAL '6 hours' WHERE complaint_id = $1;",
          [slaSchedulerComplaintId]
        );

        const warnRun1 = await slaService.runSlaCheck(new Date());
        expect(warnRun1.warned).toBe(1);
        expect(warnRun1.breached).toBe(0);

        // Cek notifikasi sla_warning terkirim ke petugas DPU
        const warnNotifs = await pool.query(
          `SELECT type, user_id FROM notifications
           WHERE complaint_id = $1 AND type = 'sla_warning';`,
          [slaSchedulerComplaintId]
        );
        expect(warnNotifs.rows.some((n) => n.user_id === dpuUserId)).toBe(true);

        // Cek GET /complaints/:id/sla berstatus warning
        const slaWarnRes = await request(app)
          .get(`/api/v1/complaints/${slaSchedulerComplaintId}/sla`)
          .set('Authorization', `Bearer ${dpuToken}`);
        expect(slaWarnRes.status).toBe(200);
        expect(slaWarnRes.body.state).toBe('warning');

        // Panggilan kedua tidak memicu duplikasi
        const warnRun2 = await slaService.runSlaCheck(new Date());
        expect(warnRun2.warned).toBe(0);
        expect(warnRun2.breached).toBe(0);

        // 2. Ubah due_at ke masa lalu -> breached = 1
        await pool.query(
          "UPDATE sla_tracking SET due_at = now() - INTERVAL '1 hour' WHERE complaint_id = $1;",
          [slaSchedulerComplaintId]
        );

        const breachRun1 = await slaService.runSlaCheck(new Date());
        expect(breachRun1.breached).toBe(1);

        // Cek notifikasi sla_breached terkirim ke petugas SKPD, operator, dan admin
        const breachNotifs = await pool.query(
          `SELECT user_id FROM notifications
           WHERE complaint_id = $1 AND type = 'sla_breached';`,
          [slaSchedulerComplaintId]
        );
        const notifiedUserIds = breachNotifs.rows.map((r) => r.user_id);
        expect(notifiedUserIds).toContain(dpuUserId);
        expect(notifiedUserIds).toContain(operatorUserId);
        expect(notifiedUserIds).toContain(adminUserId);
        expect(notifiedUserIds).not.toContain(dlhUserId);

        // Cek audit_logs mencatat sla.breached
        const auditRes = await pool.query(
          "SELECT action FROM audit_logs WHERE entity_id = $1 AND action = 'sla.breached';",
          [slaSchedulerComplaintId]
        );
        expect(auditRes.rows.length).toBe(1);

        // Cek GET /complaints/:id/sla berstatus breached dengan remainingSeconds negatif
        const slaBreachRes = await request(app)
          .get(`/api/v1/complaints/${slaSchedulerComplaintId}/sla`)
          .set('Authorization', `Bearer ${operatorToken}`);
        expect(slaBreachRes.status).toBe(200);
        expect(slaBreachRes.body.state).toBe('breached');
        expect(slaBreachRes.body.remainingSeconds).toBeLessThan(0);

        // Panggilan kedua berturut-turut harus idempoten (0 dan tanpa notifikasi ganda)
        const countBefore = breachNotifs.rows.length;
        const breachRun2 = await slaService.runSlaCheck(new Date());
        expect(breachRun2.warned).toBe(0);
        expect(breachRun2.breached).toBe(0);

        const breachNotifsAfter = await pool.query(
          `SELECT COUNT(*) AS total FROM notifications
           WHERE complaint_id = $1 AND type = 'sla_breached';`,
          [slaSchedulerComplaintId]
        );
        expect(parseInt(breachNotifsAfter.rows[0].total, 10)).toBe(countBefore);

        // Pastikan aduan yang sudah selesai tetap tidak ditandai breached
        const finishedSla = await pool.query(
          'SELECT breached_at, completed_at FROM sla_tracking WHERE complaint_id = $1;',
          [fullFlowComplaintId]
        );
        expect(finishedSla.rows[0].completed_at).not.toBeNull();
        expect(finishedSla.rows[0].breached_at).toBeNull();
      } finally {
        for (const row of otherOpenRows) {
          await pool.query('UPDATE sla_tracking SET due_at = $1 WHERE complaint_id = $2;', [
            row.due_at,
            row.complaint_id,
          ]);
        }
      }
    });
  });
});
