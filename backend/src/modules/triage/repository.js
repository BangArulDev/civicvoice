const pool = require('../../db/pool');

/**
 * Mengambil antrean aduan menunggu verifikasi ('baru') atau disposisi ('diverifikasi')
 * secara FIFO (created_at ASC) dengan pagination.
 * Menggunakan JOIN dan LATERAL JOIN dalam 1 query SQL tunggal untuk mencegah N+1 query.
 * Kolom reporter_id dan reporter_identity_enc sengaja tidak dimasukkan dalam SELECT demi privasi pelapor.
 */
async function getTriageQueue({ page = 1, limit = 20 }) {
  const offset = (page - 1) * limit;

  // 1. Hitung total aduan yang berstatus 'baru' atau 'diverifikasi'
  const countQuery = `
    SELECT COUNT(*) AS total
    FROM complaints
    WHERE status IN ('baru', 'diverifikasi');
  `;
  const countRes = await pool.query(countQuery);
  const total = parseInt(countRes.rows[0].total, 10);

  // 2. Query data utama: menggabungkan kategori, dinas usulan, dan foto pertama sekaligus
  const dataQuery = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      c.category_id,
      cat.name AS category_name,
      c.priority,
      c.status,
      ST_Y(c.location::geometry) AS lat,
      ST_X(c.location::geometry) AS lng,
      cp.photo_url AS first_photo_url,
      cskpd.skpd_id AS suggested_skpd_id,
      s.name AS suggested_skpd_name,
      sla.due_at,
      EXTRACT(EPOCH FROM (sla.due_at - now()))::integer AS remaining_seconds,
      c.created_at
    FROM complaints c
    JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    LEFT JOIN LATERAL (
      SELECT skpd_id
      FROM category_skpd
      WHERE category_id = c.category_id
      ORDER BY is_primary DESC, skpd_id ASC
      LIMIT 1
    ) cskpd ON TRUE
    LEFT JOIN skpd s ON cskpd.skpd_id = s.id
    LEFT JOIN LATERAL (
      SELECT photo_url
      FROM complaint_photos
      WHERE complaint_id = c.id
      ORDER BY id ASC
      LIMIT 1
    ) cp ON TRUE
    WHERE c.status IN ('baru', 'diverifikasi')
    ORDER BY c.created_at ASC
    LIMIT $1 OFFSET $2;
  `;

  const { rows } = await pool.query(dataQuery, [limit, offset]);

  return {
    rows,
    total,
  };
}

/**
 * Mengambil data aduan dengan kunci baris (FOR UPDATE) di dalam transaksi
 * untuk mencegah race condition saat transisi status atau disposisi.
 */
async function findComplaintByIdForUpdate(id, client) {
  const query = `
    SELECT id, ticket_no, title, reporter_id, category_id, priority, status, skpd_id
    FROM complaints
    WHERE id = $1
    FOR UPDATE;
  `;
  const { rows } = await client.query(query, [id]);
  return rows[0] || null;
}

/**
 * Mengambil detail lengkap aduan sesuai skema Complaint pada OpenAPI.
 * Tidak menyertakan data identitas pelapor.
 */
async function findComplaintDetailById(id, client = pool) {
  const query = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      c.description,
      c.category_id,
      c.status,
      c.priority,
      c.is_anonymous,
      c.skpd_id,
      ST_Y(c.location::geometry) AS lat,
      ST_X(c.location::geometry) AS lng,
      c.gps_accuracy_m,
      c.location_source,
      c.created_at,
      c.updated_at,
      COALESCE(
        json_agg(cp.photo_url ORDER BY cp.id ASC) FILTER (WHERE cp.photo_url IS NOT NULL),
        '[]'
      ) AS photos
    FROM complaints c
    LEFT JOIN complaint_photos cp ON c.id = cp.complaint_id
    WHERE c.id = $1
    GROUP BY c.id
    LIMIT 1;
  `;
  const { rows } = await client.query(query, [id]);
  return rows[0] || null;
}

/**
 * Memeriksa keberadaan kategori aktif.
 */
async function findActiveCategoryById(categoryId, client = pool) {
  const query = `
    SELECT id, name
    FROM categories
    WHERE id = $1 AND is_active = TRUE
    LIMIT 1;
  `;
  const { rows } = await client.query(query, [categoryId]);
  return rows[0] || null;
}

/**
 * Mencari kategori aktif berdasarkan nama (dipakai oleh klasifikasi kata kunci).
 */
async function findActiveCategoryByName(name, client = pool) {
  const query = `
    SELECT id, name
    FROM categories
    WHERE name = $1 AND is_active = TRUE
    LIMIT 1;
  `;
  const { rows } = await client.query(query, [name]);
  return rows[0] || null;
}

/**
 * Mengambil seluruh daftar SKPD aktif diurutkan menurut nama (ASC).
 */
async function findAllActiveSkpd() {
  const query = `
    SELECT id, name
    FROM skpd
    WHERE is_active = TRUE
    ORDER BY name ASC;
  `;
  const { rows } = await pool.query(query);
  return rows;
}

/**
 * Memeriksa keberadaan SKPD aktif.
 */
async function findActiveSkpdById(skpdId, client = pool) {
  const query = `
    SELECT id, name
    FROM skpd
    WHERE id = $1 AND is_active = TRUE
    LIMIT 1;
  `;
  const { rows } = await client.query(query, [skpdId]);
  return rows[0] || null;
}

/**
 * Memperbarui status, kategori, dan prioritas aduan saat verifikasi atau penolakan.
 */
async function updateComplaintVerification({ id, status, categoryId, priority }, client) {
  const query = `
    UPDATE complaints
    SET status = $2,
        category_id = $3,
        priority = $4,
        updated_at = now()
    WHERE id = $1
    RETURNING id;
  `;
  const { rows } = await client.query(query, [id, status, categoryId, priority]);
  return rows[0];
}

/**
 * Menyimpan catatan disposisi baru ke tabel dispositions.
 */
async function insertDisposition({ complaintId, skpdId, operatorId, note }, client) {
  const query = `
    INSERT INTO dispositions (complaint_id, skpd_id, operator_id, note)
    VALUES ($1, $2, $3, $4)
    RETURNING id, complaint_id, skpd_id, operator_id, note, disposed_at;
  `;
  const { rows } = await client.query(query, [
    complaintId,
    skpdId,
    operatorId,
    note || null,
  ]);
  return rows[0];
}

/**
 * Membuat catatan pelacakan SLA dengan due_at tepat 72 jam setelah disposed_at
 * berdasarkan baris dispositions yang baru dibuat.
 */
async function insertSlaTrackingFromDisposition(dispositionId, client) {
  const query = `
    INSERT INTO sla_tracking (complaint_id, due_at)
    SELECT complaint_id, disposed_at + INTERVAL '72 hours'
    FROM dispositions
    WHERE id = $1
    RETURNING complaint_id, due_at, warned_at, breached_at, completed_at;
  `;
  const { rows } = await client.query(query, [dispositionId]);
  return rows[0];
}

/**
 * Memperbarui status aduan dan skpd_id pada tabel complaints.
 */
async function updateComplaintDisposition({ id, status, skpdId }, client) {
  const query = `
    UPDATE complaints
    SET status = $2,
        skpd_id = $3,
        updated_at = now()
    WHERE id = $1
    RETURNING id;
  `;
  const { rows } = await client.query(query, [id, status, skpdId]);
  return rows[0];
}

/**
 * Mencari disposisi aktif (returned_at IS NULL) untuk suatu aduan beserta informasi SLA dan nama SKPD.
 */
async function findActiveDispositionByComplaintId(
  complaintId,
  client = pool,
  { forUpdate = false } = {}
) {
  const lockClause = forUpdate ? 'FOR UPDATE OF d' : '';
  const query = `
    SELECT
      d.id,
      d.complaint_id,
      d.skpd_id,
      s.name AS skpd_name,
      d.operator_id,
      d.note,
      d.disposed_at,
      sla.due_at
    FROM dispositions d
    JOIN skpd s ON d.skpd_id = s.id
    LEFT JOIN sla_tracking sla ON d.complaint_id = sla.complaint_id
    WHERE d.complaint_id = $1
      AND d.returned_at IS NULL
    ORDER BY d.disposed_at DESC, d.id DESC
    LIMIT 1
    ${lockClause};
  `;
  const { rows } = await client.query(query, [complaintId]);
  return rows[0] || null;
}

/**
 * Menandai disposisi aktif sebagai dikembalikan oleh SKPD.
 */
async function markDispositionReturned({ dispositionId, reason }, client) {
  const query = `
    UPDATE dispositions
    SET returned_at = now(),
        return_reason = $2
    WHERE id = $1
    RETURNING id, returned_at, return_reason;
  `;
  const { rows } = await client.query(query, [dispositionId, reason]);
  return rows[0];
}

/**
 * Menghapus baris SLA ketika aduan dikembalikan oleh SKPD ke operator.
 */
async function deleteSlaTrackingByComplaintId(complaintId, client) {
  const query = `
    DELETE FROM sla_tracking
    WHERE complaint_id = $1;
  `;
  await client.query(query, [complaintId]);
}

/**
 * Mencatat perubahan status ke tabel status_history di dalam transaksi.
 */
async function insertStatusHistory({ complaintId, status, changedBy, note }, client) {
  const query = `
    INSERT INTO status_history (complaint_id, status, changed_by, note)
    VALUES ($1, $2, $3, $4)
    RETURNING id, status, note, created_at;
  `;
  const { rows } = await client.query(query, [
    complaintId,
    status,
    changedBy || null,
    note || null,
  ]);
  return rows[0];
}

/**
 * Mencatat jejak aktivitas ke tabel audit_logs di dalam transaksi.
 */
async function insertAuditLog({ userId, action, entity, entityId, ip }, client) {
  const query = `
    INSERT INTO audit_logs (user_id, action, entity, entity_id, ip)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, created_at;
  `;
  const { rows } = await client.query(query, [
    userId || null,
    action,
    entity || null,
    entityId || null,
    ip || null,
  ]);
  return rows[0];
}

/**
 * Mengambil daftar tugas aktif milik SKPD tertentu dalam 1 query JOIN (tanpa N+1).
 * Hanya menampilkan aduan dengan disposisi aktif (returned_at IS NULL).
 */
async function listSkpdTasks({ skpdId, page = 1, limit = 20, status = null }) {
  const offset = (page - 1) * limit;
  const conditions = ['d.skpd_id = $1', 'd.returned_at IS NULL'];
  const params = [skpdId];
  let paramIdx = 2;

  if (status) {
    conditions.push(`c.status = $${paramIdx}`);
    params.push(status);
    paramIdx++;
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM dispositions d
    JOIN complaints c ON d.complaint_id = c.id
    ${whereClause};
  `;
  const countRes = await pool.query(countQuery, params);
  const total = parseInt(countRes.rows[0].total, 10);

  const dataQuery = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      c.description,
      c.category_id,
      cat.name AS category_name,
      c.status,
      c.priority,
      c.is_anonymous,
      c.skpd_id,
      ST_Y(c.location::geometry) AS lat,
      ST_X(c.location::geometry) AS lng,
      c.gps_accuracy_m,
      c.location_source,
      c.created_at,
      c.updated_at,
      d.disposed_at,
      sla.due_at,
      EXTRACT(EPOCH FROM (sla.due_at - now()))::integer AS remaining_seconds,
      COALESCE(
        json_agg(cp.photo_url ORDER BY cp.id ASC) FILTER (WHERE cp.photo_url IS NOT NULL),
        '[]'
      ) AS photos
    FROM dispositions d
    JOIN complaints c ON d.complaint_id = c.id
    JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    LEFT JOIN complaint_photos cp ON c.id = cp.complaint_id
    ${whereClause}
    GROUP BY c.id, d.id, cat.name, sla.due_at
    ORDER BY sla.due_at ASC NULLS LAST, c.priority DESC, c.created_at ASC
    LIMIT $${paramIdx} OFFSET $${paramIdx + 1};
  `;
  params.push(limit, offset);

  const { rows } = await pool.query(dataQuery, params);
  return { rows, total };
}

module.exports = {
  getTriageQueue,
  findComplaintByIdForUpdate,
  findComplaintDetailById,
  findActiveCategoryById,
  findActiveCategoryByName,
  findAllActiveSkpd,
  findActiveSkpdById,
  updateComplaintVerification,
  insertDisposition,
  insertSlaTrackingFromDisposition,
  updateComplaintDisposition,
  findActiveDispositionByComplaintId,
  markDispositionReturned,
  deleteSlaTrackingByComplaintId,
  insertStatusHistory,
  insertAuditLog,
  listSkpdTasks,
};
