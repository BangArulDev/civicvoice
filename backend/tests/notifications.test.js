const fs = require('fs');
const os = require('os');
const path = require('path');

const tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civicvoice-notif-test-'));
process.env.UPLOAD_DIR = tempUploadDir;

const request = require('supertest');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const pool = require('../src/db/pool');

describe('Notifications & Triage/Anonymous Notification Integration Tests', () => {
  const timestamp = Date.now();
  let validPngBuffer;

  let categoryId;
  let dpuSkpdId;

  let warga1Id;
  let warga2Id;
  let operatorId;
  let dpuUserId;

  let warga1Token;
  let warga2Token;
  let operatorToken;
  let dpuToken;

  let wargaComplaintId;
  let anonComplaintId;
  let wargaNotificationId;

  beforeAll(async () => {
    validPngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 255, g: 180, b: 0 },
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

    const catRes = await pool.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ('Jalan Rusak', 'Laporan jalan rusak', TRUE)
       ON CONFLICT (name) DO UPDATE SET is_active = TRUE
       RETURNING id;`
    );
    categoryId = catRes.rows[0].id;

    const roleRows = await pool.query(
      "SELECT id, name FROM roles WHERE name IN ('warga', 'operator', 'skpd');"
    );
    const roleMap = {};
    roleRows.rows.forEach((r) => {
      roleMap[r.name] = r.id;
    });

    const passHash = await bcrypt.hash('Password123!', 4);

    const emails = {
      warga1: `warga1_notif_${timestamp}@example.com`,
      warga2: `warga2_notif_${timestamp}@example.com`,
      operator: `op_notif_${timestamp}@civicvoice.grobo.go.id`,
      dpu: `dpu_notif_${timestamp}@civicvoice.grobo.go.id`,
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

    warga1Id = await insertUser(emails.warga1, 'Warga Satu Notif', 'warga');
    warga2Id = await insertUser(emails.warga2, 'Warga Dua Notif', 'warga');
    operatorId = await insertUser(emails.operator, 'Operator Notif', 'operator');
    dpuUserId = await insertUser(emails.dpu, 'Petugas DPU Notif', 'skpd', dpuSkpdId);

    const login = async (email) => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email,
        password: 'Password123!',
      });
      return res.body.accessToken;
    };

    warga1Token = await login(emails.warga1);
    warga2Token = await login(emails.warga2);
    operatorToken = await login(emails.operator);
    dpuToken = await login(emails.dpu);
  }, 30000);

  afterAll(async () => {
    const complaintIds = [wargaComplaintId, anonComplaintId].filter(Boolean);
    if (complaintIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE entity_id = ANY($1::text[]);', [
        complaintIds,
      ]);
      await pool.query('DELETE FROM complaints WHERE id = ANY($1::uuid[]);', [complaintIds]);
    }

    const userIds = [warga1Id, warga2Id, operatorId, dpuUserId].filter(Boolean);
    if (userIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[]);', [userIds]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[]);', [userIds]);
    }

    if (fs.existsSync(tempUploadDir)) {
      fs.rmSync(tempUploadDir, { recursive: true, force: true });
    }

    await pool.end();
  });

  it('menolak GET /notifications tanpa token dengan 401', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect(res.status).toBe(401);
  });

  it('aduan anonim tanpa akun tidak membuat notifikasi pelapor, sedangkan SKPD dan operator tetap mendapat notifikasi tugas/return', async () => {
    const anonCreate = await request(app)
      .post('/api/v1/complaints')
      .field('title', 'Aduan Anonim Uji Notifikasi')
      .field('categoryId', categoryId)
      .field('description', 'Pelapor anonim tanpa token')
      .field('lat', -7.0881)
      .field('lng', 110.9167)
      .attach('photos', validPngBuffer, 'anon.png');

    expect(anonCreate.status).toBe(201);
    anonComplaintId = anonCreate.body.id;

    await request(app)
      .patch(`/api/v1/triage/${anonComplaintId}/verify`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ action: 'verify' });

    await request(app)
      .post(`/api/v1/complaints/${anonComplaintId}/disposition`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ skpdId: dpuSkpdId });

    // Tidak boleh ada notifikasi bertipe status_changed untuk aduan anonim ini
    const statusNotifRes = await pool.query(
      "SELECT * FROM notifications WHERE complaint_id = $1 AND type = 'status_changed';",
      [anonComplaintId]
    );
    expect(statusNotifRes.rows.length).toBe(0);

    // Petugas DPU menerima notifikasi 'assigned'
    const dpuNotifRes = await request(app)
      .get('/api/v1/notifications?unread=true')
      .set('Authorization', `Bearer ${dpuToken}`);
    expect(dpuNotifRes.status).toBe(200);
    expect(dpuNotifRes.body.data.some((n) => n.type === 'assigned' && n.complaintId === anonComplaintId)).toBe(true);

    // SKPD kembalikan aduan -> operator menerima notifikasi 'returned'
    await request(app)
      .post(`/api/v1/complaints/${anonComplaintId}/return`)
      .set('Authorization', `Bearer ${dpuToken}`)
      .send({ reason: 'Salah alamat uji' });

    const opNotifRes = await request(app)
      .get('/api/v1/notifications?unread=true')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opNotifRes.status).toBe(200);
    expect(opNotifRes.body.data.some((n) => n.type === 'returned' && n.complaintId === anonComplaintId)).toBe(true);
  });

  it('notifikasi hanya bisa dibaca pemiliknya (404 untuk orang lain) dan unreadCount berkurang setelah dibaca', async () => {
    const createRes = await request(app)
      .post('/api/v1/complaints')
      .set('Authorization', `Bearer ${warga1Token}`)
      .field('title', 'Aduan Warga1 Notifikasi')
      .field('categoryId', categoryId)
      .field('description', 'Untuk menguji read dan unreadCount')
      .field('lat', -7.0881)
      .field('lng', 110.9167)
      .attach('photos', validPngBuffer, 'warga1.png');

    wargaComplaintId = createRes.body.id;

    // Verify dan disposisi agar warga1 mendapat 2 notifikasi unread
    await request(app)
      .patch(`/api/v1/triage/${wargaComplaintId}/verify`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ action: 'verify' });

    await request(app)
      .post(`/api/v1/complaints/${wargaComplaintId}/disposition`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ skpdId: dpuSkpdId });

    // Ambil daftar notifikasi warga1
    const listBefore = await request(app)
      .get('/api/v1/notifications?page=1&limit=20')
      .set('Authorization', `Bearer ${warga1Token}`);

    expect(listBefore.status).toBe(200);
    expect(listBefore.body.unreadCount).toBe(2);
    expect(listBefore.body.data.length).toBe(2);

    wargaNotificationId = listBefore.body.data[0].id;

    // Warga2 tidak boleh menandai dibaca notifikasi milik Warga1 (404)
    const intruderRead = await request(app)
      .patch(`/api/v1/notifications/${wargaNotificationId}/read`)
      .set('Authorization', `Bearer ${warga2Token}`);
    expect(intruderRead.status).toBe(404);
    expect(intruderRead.body.error.code).toBe('NOT_FOUND');

    // Warga1 menandai 1 notifikasi sebagai dibaca
    const ownerRead = await request(app)
      .patch(`/api/v1/notifications/${wargaNotificationId}/read`)
      .set('Authorization', `Bearer ${warga1Token}`);
    expect(ownerRead.status).toBe(200);
    expect(ownerRead.body.id).toBe(wargaNotificationId);
    expect(ownerRead.body.readAt).not.toBeNull();

    // unreadCount berkurang menjadi 1 dan filter ?unread=true hanya menampilkan 1 item
    const listAfterUnread = await request(app)
      .get('/api/v1/notifications?unread=true')
      .set('Authorization', `Bearer ${warga1Token}`);
    expect(listAfterUnread.status).toBe(200);
    expect(listAfterUnread.body.unreadCount).toBe(1);
    expect(listAfterUnread.body.data.length).toBe(1);
    expect(listAfterUnread.body.data[0].id).not.toBe(wargaNotificationId);
  });
});
