const pool = require('../../db/pool');

// Escape karakter khusus LIKE/ILIKE agar input pengguna seperti % dan _ tidak dianggap wildcard
function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

async function listUsers({ page = 1, limit = 20, role = null, isActive = undefined, q = null }) {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];
  let paramIndex = 1;

  if (role) {
    conditions.push(`r.name = $${paramIndex}`);
    params.push(role);
    paramIndex++;
  }

  if (typeof isActive === 'boolean') {
    conditions.push(`u.is_active = $${paramIndex}`);
    params.push(isActive);
    paramIndex++;
  }

  if (q) {
    const pattern = `%${escapeLikePattern(q)}%`;
    conditions.push(
      `(u.email ILIKE $${paramIndex} ESCAPE '\\' OR u.full_name ILIKE $${paramIndex} ESCAPE '\\')`
    );
    params.push(pattern);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM users u
    JOIN roles r ON u.role_id = r.id
    ${whereClause};
  `;
  const countResult = await pool.query(countQuery, params);
  const total = parseInt(countResult.rows[0].total, 10);

  // Satu query JOIN ke roles dan skpd untuk menghindari query N+1
  const dataQuery = `
    SELECT
      u.id,
      u.email,
      u.full_name,
      r.name AS role,
      u.skpd_id,
      s.name AS skpd_name,
      u.is_active,
      u.created_at
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN skpd s ON u.skpd_id = s.id
    ${whereClause}
    ORDER BY u.created_at DESC, u.id DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
  `;
  params.push(limit, offset);

  const { rows } = await pool.query(dataQuery, params);

  return {
    rows,
    total,
  };
}

async function listAuditLogs({
  page = 1,
  limit = 20,
  action = null,
  userId = null,
  from = null,
  to = null,
}) {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];
  let paramIndex = 1;

  if (action) {
    conditions.push(`al.action = $${paramIndex}`);
    params.push(action);
    paramIndex++;
  }

  if (userId) {
    conditions.push(`al.user_id = $${paramIndex}`);
    params.push(userId);
    paramIndex++;
  }

  if (from) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      conditions.push(`al.created_at >= $${paramIndex}::date`);
    } else {
      conditions.push(`al.created_at >= $${paramIndex}::timestamptz`);
    }
    params.push(from);
    paramIndex++;
  }

  if (to) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      conditions.push(`al.created_at < ($${paramIndex}::date + INTERVAL '1 day')`);
    } else {
      conditions.push(`al.created_at <= $${paramIndex}::timestamptz`);
    }
    params.push(to);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM audit_logs al
    ${whereClause};
  `;
  const countResult = await pool.query(countQuery, params);
  const total = parseInt(countResult.rows[0].total, 10);

  // LEFT JOIN ke users agar nama pelaku langsung tersedia tanpa query tambahan (bebas N+1)
  const dataQuery = `
    SELECT
      al.id,
      al.user_id,
      u.full_name AS user_name,
      al.action,
      al.entity,
      al.entity_id,
      al.ip,
      al.details,
      al.created_at
    FROM audit_logs al
    LEFT JOIN users u ON al.user_id = u.id
    ${whereClause}
    ORDER BY al.created_at DESC, al.id DESC
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
  `;
  params.push(limit, offset);

  const { rows } = await pool.query(dataQuery, params);

  return {
    rows,
    total,
  };
}

async function findUserByEmail(db, email) {
  const query = `
    SELECT id
    FROM users
    WHERE LOWER(email) = LOWER($1)
    LIMIT 1;
  `;
  const { rows } = await db.query(query, [email]);
  return rows[0] || null;
}

async function findRoleByName(db, roleName) {
  const query = `
    SELECT id, name
    FROM roles
    WHERE name = $1
    LIMIT 1;
  `;
  const { rows } = await db.query(query, [roleName]);
  return rows[0] || null;
}

async function findActiveSkpdById(db, skpdId) {
  const query = `
    SELECT id, name
    FROM skpd
    WHERE id = $1 AND is_active = TRUE
    LIMIT 1;
  `;
  const { rows } = await db.query(query, [skpdId]);
  return rows[0] || null;
}

async function insertUser(client, { email, passwordHash, fullName, roleId, skpdId }) {
  const query = `
    WITH inserted AS (
      INSERT INTO users (email, password_hash, full_name, role_id, skpd_id, is_active)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      RETURNING id, email, full_name, role_id, skpd_id, is_active, created_at
    )
    SELECT
      i.id,
      i.email,
      i.full_name,
      r.name AS role,
      i.skpd_id,
      s.name AS skpd_name,
      i.is_active,
      i.created_at
    FROM inserted i
    JOIN roles r ON i.role_id = r.id
    LEFT JOIN skpd s ON i.skpd_id = s.id;
  `;
  const { rows } = await client.query(query, [
    email,
    passwordHash,
    fullName,
    roleId,
    skpdId || null,
  ]);
  return rows[0];
}

// Kunci transaksi khusus agar pemeriksaan jumlah admin aktif antar request tidak mengalami deadlock
async function acquireAdminMutationLock(client) {
  await client.query('SELECT pg_advisory_xact_lock(91201);');
}

async function findUserByIdForUpdate(client, userId) {
  const query = `
    SELECT
      u.id,
      u.email,
      u.full_name,
      u.role_id,
      r.name AS role,
      u.skpd_id,
      s.name AS skpd_name,
      u.is_active,
      u.created_at
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN skpd s ON u.skpd_id = s.id
    WHERE u.id = $1
    FOR UPDATE OF u;
  `;
  const { rows } = await client.query(query, [userId]);
  return rows[0] || null;
}

// Mengunci seluruh baris admin aktif dalam transaksi agar dua admin bersamaan tidak bisa menghapus admin terakhir
async function lockActiveAdminsForUpdate(client) {
  const query = `
    SELECT u.id
    FROM users u
    JOIN roles r ON u.role_id = r.id
    WHERE r.name = 'admin' AND u.is_active = TRUE
    ORDER BY u.id
    FOR UPDATE OF u;
  `;
  const { rows } = await client.query(query);
  return rows;
}

async function updateUserAccount(client, { userId, roleId, skpdId, isActive }) {
  const query = `
    WITH updated AS (
      UPDATE users
      SET role_id = $2,
          skpd_id = $3,
          is_active = $4,
          updated_at = now()
      WHERE id = $1
      RETURNING id, email, full_name, role_id, skpd_id, is_active, created_at
    )
    SELECT
      u.id,
      u.email,
      u.full_name,
      r.name AS role,
      u.skpd_id,
      s.name AS skpd_name,
      u.is_active,
      u.created_at
    FROM updated u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN skpd s ON u.skpd_id = s.id;
  `;
  const { rows } = await client.query(query, [userId, roleId, skpdId, isActive]);
  return rows[0];
}

async function revokeAllUserRefreshTokens(client, userId) {
  await client.query(
    `
    UPDATE refresh_tokens
    SET revoked_at = now()
    WHERE user_id = $1 AND revoked_at IS NULL;
    `,
    [userId]
  );
}

async function insertAuditLog(client, { userId, action, entity, entityId, ip, details = null }) {
  const query = `
    INSERT INTO audit_logs (user_id, action, entity, entity_id, ip, details)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, created_at;
  `;
  const { rows } = await client.query(query, [
    userId || null,
    action,
    entity || null,
    entityId || null,
    ip || null,
    details ? JSON.stringify(details) : null,
  ]);
  return rows[0];
}

module.exports = {
  listUsers,
  listAuditLogs,
  findUserByEmail,
  findRoleByName,
  findActiveSkpdById,
  insertUser,
  acquireAdminMutationLock,
  findUserByIdForUpdate,
  lockActiveAdminsForUpdate,
  updateUserAccount,
  revokeAllUserRefreshTokens,
  insertAuditLog,
};
