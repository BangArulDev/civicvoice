const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const pool = require('../src/db/pool');
const adminService = require('../src/modules/admin/service');

describe('Admin User Management & Audit Logs Integration Tests', () => {
  const timestamp = Date.now();
  const demoPassword = 'PasswordAdminTest123!';

  const primaryAdminEmail = `admin_primary_${timestamp}@example.com`;
  const wargaEmail = `warga_rbac_${timestamp}@example.com`;
  const createdOperatorEmail = `op_created_${timestamp}@example.com`;
  const createdSkpdEmail = `skpd_created_${timestamp}@example.com`;
  const createdAdmin2Email = `admin_second_${timestamp}@example.com`;
  const wildcardUserEmail = `wildcard_user_${timestamp}@example.com`;

  const createdUserIds = [];
  let primaryAdminId;
  let primaryAdminToken;
  let wargaId;
  let wargaToken;
  let dpuSkpdId;
  let dpuSkpdName;

  let createdOperatorId;
  let createdSkpdId;
  let createdAdmin2Id;

  beforeAll(async () => {
    // Pastikan peran dan minimal 1 SKPD aktif tersedia di basis data
    await pool.query(`
      INSERT INTO roles (name, description) VALUES
      ('warga', 'Warga'),
      ('operator', 'Operator'),
      ('skpd', 'Petugas SKPD'),
      ('admin', 'Administrator')
      ON CONFLICT (name) DO NOTHING;
    `);

    const skpdRes = await pool.query(
      'SELECT id, name FROM skpd WHERE is_active = TRUE ORDER BY id ASC LIMIT 1;'
    );
    if (skpdRes.rows.length > 0) {
      dpuSkpdId = skpdRes.rows[0].id;
      dpuSkpdName = skpdRes.rows[0].name;
    } else {
      const insertedSkpd = await pool.query(
        `INSERT INTO skpd (name, code, is_active)
         VALUES ($1, $2, TRUE)
         RETURNING id, name;`,
        [`SKPD Uji Admin ${timestamp}`, `SKPD_ADM_${timestamp}`]
      );
      dpuSkpdId = insertedSkpd.rows[0].id;
      dpuSkpdName = insertedSkpd.rows[0].name;
    }

    const passwordHash = await bcrypt.hash(demoPassword, 4);
    const rolesRes = await pool.query('SELECT id, name FROM roles;');
    const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.name, r.id]));

    const adminInsert = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, 'Admin Utama Test', $3, TRUE)
       RETURNING id;`,
      [primaryAdminEmail, passwordHash, roleMap.admin]
    );
    primaryAdminId = adminInsert.rows[0].id;
    createdUserIds.push(primaryAdminId);

    const wargaInsert = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, 'Warga Biasa Test', $3, TRUE)
       RETURNING id;`,
      [wargaEmail, passwordHash, roleMap.warga]
    );
    wargaId = wargaInsert.rows[0].id;
    createdUserIds.push(wargaId);

    // Pengguna dengan karakter '%' literal di full_name untuk menguji escaping ILIKE
    const wildcardInsert = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role_id, is_active)
       VALUES ($1, $2, 'Petugas 100% Aman', $3, TRUE)
       RETURNING id;`,
      [wildcardUserEmail, passwordHash, roleMap.warga]
    );
    createdUserIds.push(wildcardInsert.rows[0].id);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: primaryAdminEmail, password: demoPassword });
    primaryAdminToken = adminLogin.body.accessToken;

    const wargaLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: wargaEmail, password: demoPassword });
    wargaToken = wargaLogin.body.accessToken;
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[]) OR entity_id = ANY($2::text[]);', [
        createdUserIds,
        createdUserIds,
      ]);
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[]);', [createdUserIds]);
    }
    await pool.end();
  });

  describe('1. Pembuatan Pengguna (POST /api/v1/admin/users) & Validasi', () => {
    it('admin berhasil membuat akun operator dan tidak membocorkan password_hash', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: createdOperatorEmail,
          password: demoPassword,
          fullName: 'Operator Baru Uji',
          role: 'operator',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.email).toBe(createdOperatorEmail);
      expect(res.body.fullName).toBe('Operator Baru Uji');
      expect(res.body.role).toBe('operator');
      expect(res.body.skpdId).toBeNull();
      expect(res.body.isActive).toBe(true);
      expect(res.body).not.toHaveProperty('password_hash');
      expect(res.body).not.toHaveProperty('passwordHash');
      expect(res.body).not.toHaveProperty('password');

      createdOperatorId = res.body.id;
      createdUserIds.push(createdOperatorId);

      // Verifikasi hash tersimpan memakai bcryptjs cost 12
      const dbUser = await pool.query('SELECT password_hash FROM users WHERE id = $1;', [
        createdOperatorId,
      ]);
      expect(bcrypt.getRounds(dbUser.rows[0].password_hash)).toBe(12);
    });

    it('admin berhasil membuat akun petugas SKPD dengan skpdId valid', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: createdSkpdEmail,
          password: demoPassword,
          fullName: 'Petugas SKPD Uji',
          role: 'skpd',
          skpdId: dpuSkpdId,
        });

      expect(res.status).toBe(201);
      expect(res.body.role).toBe('skpd');
      expect(res.body.skpdId).toBe(dpuSkpdId);
      expect(res.body.skpdName).toBe(dpuSkpdName);

      createdSkpdId = res.body.id;
      createdUserIds.push(createdSkpdId);
    });

    it('menolak email duplikat dengan 409', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: createdOperatorEmail,
          password: demoPassword,
          fullName: 'Duplikat',
          role: 'operator',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('menolak role skpd tanpa skpdId atau skpdId tidak valid dengan 422', async () => {
      const missingSkpd = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: `skpd_no_id_${timestamp}@example.com`,
          password: demoPassword,
          fullName: 'SKPD Tanpa ID',
          role: 'skpd',
        });

      expect(missingSkpd.status).toBe(422);
      expect(missingSkpd.body.error.code).toBe('VALIDATION_ERROR');

      const invalidSkpd = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: `skpd_bad_id_${timestamp}@example.com`,
          password: demoPassword,
          fullName: 'SKPD ID Palsu',
          role: 'skpd',
          skpdId: 9999999,
        });

      expect(invalidSkpd.status).toBe(422);
      expect(invalidSkpd.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('menolak role selain skpd yang menyertakan skpdId dengan 422', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: `op_with_skpd_${timestamp}@example.com`,
          password: demoPassword,
          fullName: 'Operator Salah SKPD',
          role: 'operator',
          skpdId: dpuSkpdId,
        });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('2. Kontrol Akses RBAC Non-Admin', () => {
    it('menolak permintaan tanpa token dengan 401 dan peran selain admin dengan 403 di semua endpoint admin', async () => {
      const opLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdOperatorEmail, password: demoPassword });
      const opToken = opLogin.body.accessToken;

      const skpdLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdSkpdEmail, password: demoPassword });
      const skpdToken = skpdLogin.body.accessToken;

      // Tanpa token -> 401
      const noAuth = await request(app).get('/api/v1/admin/users');
      expect(noAuth.status).toBe(401);

      // Warga, operator, skpd -> 403 di seluruh endpoint admin
      for (const token of [wargaToken, opToken, skpdToken]) {
        const getUsers = await request(app)
          .get('/api/v1/admin/users')
          .set('Authorization', `Bearer ${token}`);
        expect(getUsers.status).toBe(403);

        const postUser = await request(app)
          .post('/api/v1/admin/users')
          .set('Authorization', `Bearer ${token}`)
          .send({
            email: `forbid_${timestamp}@example.com`,
            password: demoPassword,
            fullName: 'Ditolak',
            role: 'operator',
          });
        expect(postUser.status).toBe(403);

        const patchUser = await request(app)
          .patch(`/api/v1/admin/users/${wargaId}`)
          .set('Authorization', `Bearer ${token}`)
          .send({ isActive: false });
        expect(patchUser.status).toBe(403);

        const getLogs = await request(app)
          .get('/api/v1/admin/audit-logs')
          .set('Authorization', `Bearer ${token}`);
        expect(getLogs.status).toBe(403);
      }
    });
  });

  describe('3. Aturan Keamanan Admin: Diri Sendiri & Admin Aktif Terakhir', () => {
    it('admin tidak dapat menonaktifkan atau menurunkan perannya sendiri (409)', async () => {
      const deactivateSelf = await request(app)
        .patch(`/api/v1/admin/users/${primaryAdminId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ isActive: false });

      expect(deactivateSelf.status).toBe(409);
      expect(deactivateSelf.body.error.code).toBe('CONFLICT');

      const demoteSelf = await request(app)
        .patch(`/api/v1/admin/users/${primaryAdminId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ role: 'operator' });

      expect(demoteSelf.status).toBe(409);
      expect(demoteSelf.body.error.code).toBe('CONFLICT');
    });

    it('tidak dapat menghilangkan admin aktif terakhir meski dua admin mencoba saling menonaktifkan secara bersamaan', async () => {
      const createAdmin2 = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({
          email: createdAdmin2Email,
          password: demoPassword,
          fullName: 'Admin Kedua Uji',
          role: 'admin',
        });
      expect(createAdmin2.status).toBe(201);
      createdAdmin2Id = createAdmin2.body.id;
      createdUserIds.push(createdAdmin2Id);

      const admin2Login = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdAdmin2Email, password: demoPassword });
      const admin2Token = admin2Login.body.accessToken;

      // Nonaktifkan sementara admin lain di luar 2 admin uji agar tersisa tepat 2 admin aktif
      const otherAdminsRes = await pool.query(
        `SELECT u.id
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE r.name = 'admin' AND u.is_active = TRUE AND u.id NOT IN ($1, $2);`,
        [primaryAdminId, createdAdmin2Id]
      );
      const otherAdminIds = otherAdminsRes.rows.map((r) => r.id);

      try {
        if (otherAdminIds.length > 0) {
          await pool.query('UPDATE users SET is_active = FALSE WHERE id = ANY($1::uuid[]);', [
            otherAdminIds,
          ]);
        }

        // 1. Uji konkurensi langsung di lapisan transaksi (menjamin penguncian FOR UPDATE menolak 409)
        const serviceResults = await Promise.allSettled([
          adminService.updateUser({
            targetUserId: createdAdmin2Id,
            actorId: primaryAdminId,
            isActive: false,
            ip: '127.0.0.1',
          }),
          adminService.updateUser({
            targetUserId: primaryAdminId,
            actorId: createdAdmin2Id,
            isActive: false,
            ip: '127.0.0.1',
          }),
        ]);

        const fulfilled = serviceResults.filter((r) => r.status === 'fulfilled');
        const rejected = serviceResults.filter((r) => r.status === 'rejected');
        expect(fulfilled.length).toBe(1);
        expect(rejected.length).toBe(1);
        expect(rejected[0].reason.status).toBe(409);
        expect(rejected[0].reason.code).toBe('CONFLICT');

        // Aktifkan kembali kedua admin untuk pengujian konkurensi HTTP
        await pool.query('UPDATE users SET is_active = TRUE WHERE id = ANY($1::uuid[]);', [
          [primaryAdminId, createdAdmin2Id],
        ]);

        // 2. Dua admin saling menonaktifkan lewat HTTP bersamaan:
        // satu berhasil (200) dan satu ditolak (409 di transaksi atau 401 di authenticate bila commit duluan)
        const [res1, res2] = await Promise.all([
          request(app)
            .patch(`/api/v1/admin/users/${createdAdmin2Id}`)
            .set('Authorization', `Bearer ${primaryAdminToken}`)
            .send({ isActive: false }),
          request(app)
            .patch(`/api/v1/admin/users/${primaryAdminId}`)
            .set('Authorization', `Bearer ${admin2Token}`)
            .send({ isActive: false }),
        ]);

        const statuses = [res1.status, res2.status].sort((a, b) => a - b);
        expect(statuses[0]).toBe(200);
        expect([401, 409]).toContain(statuses[1]);

        // Pastikan masih tersisa tepat 1 admin aktif di DB
        const remainingRes = await pool.query(
          `SELECT u.id
           FROM users u
           JOIN roles r ON u.role_id = r.id
           WHERE r.name = 'admin' AND u.is_active = TRUE AND u.id IN ($1, $2);`,
          [primaryAdminId, createdAdmin2Id]
        );
        expect(remainingRes.rows.length).toBe(1);

        // Pastikan primaryAdmin aktif kembali untuk pengujian berikutnya
        if (remainingRes.rows[0].id !== primaryAdminId) {
          await pool.query('UPDATE users SET is_active = TRUE WHERE id = $1;', [primaryAdminId]);
          await pool.query('UPDATE users SET is_active = FALSE WHERE id = $1;', [createdAdmin2Id]);
        }
      } finally {
        if (otherAdminIds.length > 0) {
          await pool.query('UPDATE users SET is_active = TRUE WHERE id = ANY($1::uuid[]);', [
            otherAdminIds,
          ]);
        }
      }
    });
  });

  describe('4. Penonaktifan Pengguna & Pencabutan Token Serta Perubahan Peran Langsung', () => {
    it('pengguna yang dinonaktifkan ditolak di login (pesan seragam), refresh, dan access token lama lalu bisa login lagi saat diaktifkan', async () => {
      // Login dulu sebagai petugas SKPD untuk mendapatkan accessToken dan refreshToken aktif
      const skpdLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdSkpdEmail, password: demoPassword });
      expect(skpdLoginRes.status).toBe(200);
      const oldAccessToken = skpdLoginRes.body.accessToken;
      const oldRefreshToken = skpdLoginRes.body.refreshToken;

      // Sebelum dinonaktifkan, access token bisa akses /auth/me
      const meBefore = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${oldAccessToken}`);
      expect(meBefore.status).toBe(200);

      // Admin menonaktifkan akun petugas SKPD
      const deactivateRes = await request(app)
        .patch(`/api/v1/admin/users/${createdSkpdId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ isActive: false });
      expect(deactivateRes.status).toBe(200);
      expect(deactivateRes.body.isActive).toBe(false);

      // 1. Access token lama langsung ditolak 401 oleh middleware authenticate
      const meAfter = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${oldAccessToken}`);
      expect(meAfter.status).toBe(401);

      // 2. Refresh token lama langsung ditolak 401
      const refreshAfter = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: oldRefreshToken });
      expect(refreshAfter.status).toBe(401);

      // 3. Login ditolak 401 dengan pesan yang identik dengan kredensial salah (tidak bocor alasan nonaktif)
      const wrongPassLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: primaryAdminEmail, password: 'KataSandinyaSalah999' });
      const inactiveLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdSkpdEmail, password: demoPassword });

      expect(inactiveLogin.status).toBe(401);
      expect(inactiveLogin.body.error.message).toBe(wrongPassLogin.body.error.message);

      // 4. Aktifkan kembali -> bisa login kembali (200)
      const reactivateRes = await request(app)
        .patch(`/api/v1/admin/users/${createdSkpdId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ isActive: true });
      expect(reactivateRes.status).toBe(200);
      expect(reactivateRes.body.isActive).toBe(true);

      const reloginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdSkpdEmail, password: demoPassword });
      expect(reloginRes.status).toBe(200);
      expect(reloginRes.body).toHaveProperty('accessToken');
    });

    it('perubahan peran langsung berlaku pada access token lama dan mengosongkan skpdId saat pindah dari skpd', async () => {
      // Operator login dan dapat mengakses /triage/queue
      const opLoginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: createdOperatorEmail, password: demoPassword });
      const opAccessToken = opLoginRes.body.accessToken;
      const opRefreshToken = opLoginRes.body.refreshToken;

      const queueBefore = await request(app)
        .get('/api/v1/triage/queue')
        .set('Authorization', `Bearer ${opAccessToken}`);
      expect(queueBefore.status).toBe(200);

      // Admin ubah peran operator menjadi warga
      const demoteOp = await request(app)
        .patch(`/api/v1/admin/users/${createdOperatorId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ role: 'warga' });
      expect(demoteOp.status).toBe(200);
      expect(demoteOp.body.role).toBe('warga');

      // Token yang SAMA langsung mendapat 403 di /triage/queue pada permintaan berikutnya
      const queueAfter = await request(app)
        .get('/api/v1/triage/queue')
        .set('Authorization', `Bearer ${opAccessToken}`);
      expect(queueAfter.status).toBe(403);

      // Refresh token lama juga ikut dicabut (401)
      const refreshAfterRoleChange = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: opRefreshToken });
      expect(refreshAfterRoleChange.status).toBe(401);

      // Ubah petugas SKPD menjadi operator -> skpdId otomatis dikosongkan menjadi null
      const changeSkpdToOp = await request(app)
        .patch(`/api/v1/admin/users/${createdSkpdId}`)
        .set('Authorization', `Bearer ${primaryAdminToken}`)
        .send({ role: 'operator' });
      expect(changeSkpdToOp.status).toBe(200);
      expect(changeSkpdToOp.body.role).toBe('operator');
      expect(changeSkpdToOp.body.skpdId).toBeNull();
      expect(changeSkpdToOp.body.skpdName).toBeNull();
    });
  });

  describe('5. Daftar Pengguna (Filter & Escape %) serta Audit Logs', () => {
    it('GET /admin/users mendukung filter isActive, q, dan escaping karakter % serta _', async () => {
      // q='%' hanya boleh cocok dengan pengguna yang benar-benar memiliki karakter '%' di nama/email
      const percentRes = await request(app)
        .get('/api/v1/admin/users')
        .query({ q: '%', limit: 100 })
        .set('Authorization', `Bearer ${primaryAdminToken}`);

      expect(percentRes.status).toBe(200);
      expect(percentRes.body.data.length).toBeGreaterThanOrEqual(1);
      for (const user of percentRes.body.data) {
        const hay = `${user.email} ${user.fullName}`;
        expect(hay.includes('%')).toBe(true);
      }

      // Filter q spesifik + isActive=true
      const specificRes = await request(app)
        .get('/api/v1/admin/users')
        .query({ q: '100% Aman', isActive: 'true' })
        .set('Authorization', `Bearer ${primaryAdminToken}`);

      expect(specificRes.status).toBe(200);
      expect(specificRes.body.data.some((u) => u.email === wildcardUserEmail)).toBe(true);
    });

    it('GET /admin/audit-logs mencatat user.created & user.updated dengan userName pelaku dan filter bekerja', async () => {
      const createdLogs = await request(app)
        .get('/api/v1/admin/audit-logs')
        .query({ action: 'user.created', userId: primaryAdminId })
        .set('Authorization', `Bearer ${primaryAdminToken}`);

      expect(createdLogs.status).toBe(200);
      expect(createdLogs.body.data.length).toBeGreaterThanOrEqual(2);
      const firstCreated = createdLogs.body.data[0];
      expect(firstCreated.action).toBe('user.created');
      expect(firstCreated.userId).toBe(primaryAdminId);
      expect(firstCreated.userName).toBe('Admin Utama Test');

      const today = new Date().toISOString().slice(0, 10);
      const updatedLogs = await request(app)
        .get('/api/v1/admin/audit-logs')
        .query({
          action: 'user.updated',
          userId: primaryAdminId,
          from: today,
          to: today,
        })
        .set('Authorization', `Bearer ${primaryAdminToken}`);

      expect(updatedLogs.status).toBe(200);
      const opDemoteLog = updatedLogs.body.data.find(
        (log) => log.entity === 'user' && log.entityId === createdOperatorId
      );
      expect(opDemoteLog).toBeDefined();
      expect(opDemoteLog.userName).toBe('Admin Utama Test');
      expect(opDemoteLog.details).toEqual({
        before: { role: 'operator', skpdId: null, isActive: true },
        after: { role: 'warga', skpdId: null, isActive: true },
      });
      // Pastikan tidak ada kata sandi di details audit log
      const serialized = JSON.stringify(opDemoteLog.details).toLowerCase();
      expect(serialized).not.toContain('password');
    });
  });
});
