const pool = require('../../db/pool');

/**
 * Menyimpan satu notifikasi untuk satu pengguna (mendukung klien transaksi).
 */
async function insertNotification({ userId, type, title, body, complaintId = null }, client = pool) {
  const query = `
    INSERT INTO notifications (user_id, type, title, body, complaint_id)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, user_id, type, title, body, complaint_id, read_at, created_at;
  `;
  const { rows } = await client.query(query, [userId, type, title, body, complaintId]);
  return rows[0];
}

/**
 * Menyimpan banyak notifikasi sekaligus dalam satu query batch berparameter.
 */
async function insertManyNotifications(items, client = pool) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const valuesClauses = [];
  const params = [];
  let idx = 1;

  for (const item of items) {
    valuesClauses.push(`($${idx}, $${idx + 1}, $${idx + 2}, $${idx + 3}, $${idx + 4})`);
    params.push(
      item.userId,
      item.type,
      item.title,
      item.body,
      item.complaintId || null
    );
    idx += 5;
  }

  const query = `
    INSERT INTO notifications (user_id, type, title, body, complaint_id)
    VALUES ${valuesClauses.join(', ')}
    RETURNING id, user_id, type, title, body, complaint_id, read_at, created_at;
  `;
  const { rows } = await client.query(query, params);
  return rows;
}

/**
 * Mengambil seluruh ID pengguna aktif untuk peran tertentu (mis. 'operator', 'admin').
 */
async function findActiveUserIdsByRole(roleName, client = pool) {
  const query = `
    SELECT u.id
    FROM users u
    JOIN roles r ON u.role_id = r.id
    WHERE r.name = $1 AND u.is_active = TRUE;
  `;
  const { rows } = await client.query(query, [roleName]);
  return rows.map((r) => r.id);
}

/**
 * Mengambil seluruh ID petugas aktif milik suatu SKPD.
 */
async function findActiveUserIdsBySkpd(skpdId, client = pool) {
  const query = `
    SELECT id
    FROM users
    WHERE skpd_id = $1 AND is_active = TRUE;
  `;
  const { rows } = await client.query(query, [skpdId]);
  return rows.map((r) => r.id);
}

/**
 * Mengambil daftar notifikasi milik pengguna beserta total dan unreadCount.
 */
async function listUserNotifications({ userId, page = 1, limit = 20, unread = false }) {
  const offset = (page - 1) * limit;
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (unread) {
    conditions.push('read_at IS NULL');
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM notifications
    ${whereClause};
  `;
  const countRes = await pool.query(countQuery, params);
  const total = parseInt(countRes.rows[0].total, 10);

  const unreadQuery = `
    SELECT COUNT(*) AS unread_count
    FROM notifications
    WHERE user_id = $1 AND read_at IS NULL;
  `;
  const unreadRes = await pool.query(unreadQuery, [userId]);
  const unreadCount = parseInt(unreadRes.rows[0].unread_count, 10);

  const dataQuery = `
    SELECT id, user_id, type, title, body, complaint_id, read_at, created_at
    FROM notifications
    ${whereClause}
    ORDER BY created_at DESC, id DESC
    LIMIT $2 OFFSET $3;
  `;
  const { rows } = await pool.query(dataQuery, [userId, limit, offset]);

  return { rows, total, unreadCount };
}

/**
 * Menandai notifikasi milik pengguna sebagai sudah dibaca.
 * Hanya memperbarui bila id dan user_id cocok.
 */
async function markNotificationAsRead({ id, userId }) {
  const query = `
    UPDATE notifications
    SET read_at = COALESCE(read_at, now())
    WHERE id = $1 AND user_id = $2
    RETURNING id, user_id, type, title, body, complaint_id, read_at, created_at;
  `;
  const { rows } = await pool.query(query, [id, userId]);
  return rows[0] || null;
}

module.exports = {
  insertNotification,
  insertManyNotifications,
  findActiveUserIdsByRole,
  findActiveUserIdsBySkpd,
  listUserNotifications,
  markNotificationAsRead,
};
