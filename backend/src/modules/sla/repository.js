const pool = require('../../db/pool');

/**
 * Mengunci baris aduan dengan SELECT ... FOR UPDATE di dalam transaksi
 * agar dua permintaan perubahan status bersamaan tidak saling menimpa.
 */
async function findComplaintByIdForUpdate(id, client) {
  const query = `
    SELECT id, ticket_no, title, reporter_id, status, skpd_id
    FROM complaints
    WHERE id = $1
    FOR UPDATE;
  `;
  const { rows } = await client.query(query, [id]);
  return rows[0] || null;
}

/**
 * Mengambil detail lengkap aduan untuk respons PATCH /complaints/{id}/status.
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
 * Mengambil disposisi aktif (returned_at IS NULL) dari sebuah aduan.
 */
async function findActiveDisposition(complaintId, client = pool, { forUpdate = false } = {}) {
  const lockClause = forUpdate ? 'FOR UPDATE' : '';
  const query = `
    SELECT id, complaint_id, skpd_id, disposed_at
    FROM dispositions
    WHERE complaint_id = $1 AND returned_at IS NULL
    ORDER BY disposed_at DESC, id DESC
    LIMIT 1
    ${lockClause};
  `;
  const { rows } = await client.query(query, [complaintId]);
  return rows[0] || null;
}

/**
 * Menghitung jumlah foto bukti penyelesaian untuk suatu aduan.
 */
async function countEvidenceByComplaintId(complaintId, client = pool) {
  const query = `
    SELECT COUNT(*) AS total
    FROM resolution_evidence
    WHERE complaint_id = $1;
  `;
  const { rows } = await client.query(query, [complaintId]);
  return parseInt(rows[0].total, 10);
}

/**
 * Mengambil daftar bukti penyelesaian aduan terurut kronologis.
 */
async function findEvidenceByComplaintId(complaintId, client = pool) {
  const query = `
    SELECT id, complaint_id, photo_url, thumb_url, note, created_at
    FROM resolution_evidence
    WHERE complaint_id = $1
    ORDER BY created_at ASC, id ASC;
  `;
  const { rows } = await client.query(query, [complaintId]);
  return rows;
}

/**
 * Menyimpan bukti penyelesaian baru ke tabel resolution_evidence.
 */
async function insertEvidence({ complaintId, uploadedBy, photoUrl, thumbUrl, note }, client) {
  const query = `
    INSERT INTO resolution_evidence (complaint_id, uploaded_by, photo_url, thumb_url, note)
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id, complaint_id, photo_url, thumb_url, note, created_at;
  `;
  const { rows } = await client.query(query, [
    complaintId,
    uploadedBy,
    photoUrl,
    thumbUrl,
    note || null,
  ]);
  return rows[0];
}

/**
 * Memperbarui status aduan di tabel complaints.
 */
async function updateComplaintStatus({ id, status }, client) {
  const query = `
    UPDATE complaints
    SET status = $2,
        updated_at = now()
    WHERE id = $1
    RETURNING id, status;
  `;
  const { rows } = await client.query(query, [id, status]);
  return rows[0];
}

/**
 * Menandai SLA aduan sebagai selesai (completed_at = now()).
 */
async function markSlaCompleted(complaintId, client) {
  const query = `
    UPDATE sla_tracking
    SET completed_at = COALESCE(completed_at, now())
    WHERE complaint_id = $1
    RETURNING complaint_id, completed_at;
  `;
  const { rows } = await client.query(query, [complaintId]);
  return rows[0] || null;
}

/**
 * Mengambil data sla_tracking untuk satu aduan.
 */
async function findSlaByComplaintId(complaintId, client = pool) {
  const query = `
    SELECT complaint_id, due_at, warned_at, breached_at, completed_at
    FROM sla_tracking
    WHERE complaint_id = $1
    LIMIT 1;
  `;
  const { rows } = await client.query(query, [complaintId]);
  return rows[0] || null;
}

/**
 * UPDATE bersyarat untuk menandai SLA mendekati tenggat (warning) secara idempoten.
 * Hanya memproses baris yang belum selesai, belum pernah diperingatkan, belum breached,
 * dan sisa waktunya berada di rentang 0 s.d. warningHours jam.
 */
async function claimSlaWarnings(nowDate, warningHours, client) {
  const query = `
    UPDATE sla_tracking s
    SET warned_at = $1
    FROM complaints c
    WHERE s.complaint_id = c.id
      AND s.completed_at IS NULL
      AND s.warned_at IS NULL
      AND s.breached_at IS NULL
      AND s.due_at >= $1
      AND s.due_at <= $1 + make_interval(hours => $2)
    RETURNING s.complaint_id, c.ticket_no, c.title, c.skpd_id, s.due_at;
  `;
  const { rows } = await client.query(query, [nowDate, warningHours]);
  return rows;
}

/**
 * UPDATE bersyarat untuk menandai SLA melewati batas waktu (breached) secara idempoten.
 */
async function claimSlaBreaches(nowDate, client) {
  const query = `
    UPDATE sla_tracking s
    SET breached_at = $1
    FROM complaints c
    WHERE s.complaint_id = c.id
      AND s.completed_at IS NULL
      AND s.breached_at IS NULL
      AND s.due_at < $1
    RETURNING s.complaint_id, c.ticket_no, c.title, c.skpd_id, s.due_at;
  `;
  const { rows } = await client.query(query, [nowDate]);
  return rows;
}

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

module.exports = {
  findComplaintByIdForUpdate,
  findComplaintDetailById,
  findActiveDisposition,
  countEvidenceByComplaintId,
  findEvidenceByComplaintId,
  insertEvidence,
  updateComplaintStatus,
  markSlaCompleted,
  findSlaByComplaintId,
  claimSlaWarnings,
  claimSlaBreaches,
  insertStatusHistory,
  insertAuditLog,
};
