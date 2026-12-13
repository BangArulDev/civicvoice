const pool = require('../../db/pool');
const { PUBLIC_STATUSES } = require('./publicPolicy');

function buildPublicFilterConditions({
  categoryId,
  skpdId,
  status,
  from,
  to,
  enforceCompletedOnly = false,
}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (enforceCompletedOnly) {
    conditions.push(`c.status = 'selesai'`);
  } else if (status) {
    conditions.push(`c.status = $${idx}`);
    params.push(status);
    idx++;
  } else {
    conditions.push(`c.status = ANY($${idx}::text[])`);
    params.push(PUBLIC_STATUSES);
    idx++;
  }

  if (categoryId !== undefined) {
    conditions.push(`c.category_id = $${idx}`);
    params.push(categoryId);
    idx++;
  }

  if (skpdId !== undefined) {
    conditions.push(`c.skpd_id = $${idx}`);
    params.push(skpdId);
    idx++;
  }

  if (from) {
    conditions.push(`c.created_at >= $${idx}::date`);
    params.push(from);
    idx++;
  }

  if (to) {
    conditions.push(`c.created_at < ($${idx}::date + INTERVAL '1 day')`);
    params.push(to);
    idx++;
  }

  return {
    whereClause: `WHERE ${conditions.join(' AND ')}`,
    params,
    nextIdx: idx,
  };
}

/**
 * Mengambil agregasi titik heatmap per sel grid ~500 m (ST_SnapToGrid 0.005 derajat) dalam 1 query.
 */
async function getHeatmapCells({ categoryId, skpdId, status, from, to }) {
  const { whereClause, params } = buildPublicFilterConditions({
    categoryId,
    skpdId,
    status,
    from,
    to,
  });

  const query = `
    SELECT
      ST_Y(snapped) AS lat,
      ST_X(snapped) AS lng,
      COUNT(*)::int AS count
    FROM (
      SELECT ST_SnapToGrid(c.location::geometry, 0.005) AS snapped
      FROM complaints c
      ${whereClause}
    ) grid
    GROUP BY snapped
    ORDER BY count DESC;
  `;

  const { rows } = await pool.query(query, params);
  return rows;
}

/**
 * Mengambil ringkasan metrik kinerja dan kepatuhan SLA per SKPD.
 *
 * Definisi kepatuhan SLA (slaCompliance):
 *   aduan selesai tepat waktu (completed_at <= due_at)
 *   -------------------------------------------------------------------------
 *   aduan selesai (completed_at IS NOT NULL) + aduan belum selesai yang sudah melewati due_at
 *
 * SKPD tanpa data pada pembagi (denominator = 0) diberi nilai null.
 */
async function getSummaryStats({ from, to }) {
  const { whereClause, params } = buildPublicFilterConditions({ from, to });

  const overallQuery = `
    SELECT
      COUNT(*)::int AS total_complaints,
      COUNT(*) FILTER (WHERE c.status = 'selesai')::int AS resolved_count,
      ROUND(
        AVG(
          EXTRACT(EPOCH FROM (sla.completed_at - c.created_at)) / 3600.0
        ) FILTER (WHERE c.status = 'selesai' AND sla.completed_at IS NOT NULL)::numeric,
        2
      ) AS avg_resolution_hours
    FROM complaints c
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    ${whereClause};
  `;

  const overallRes = await pool.query(overallQuery, params);
  const overall = overallRes.rows[0];

  // Filter tanggal untuk join kepatuhan SLA per SKPD
  const skpdJoinConditions = ['c.skpd_id = s.id', 'c.status = ANY($1::text[])'];
  const skpdParams = [PUBLIC_STATUSES];
  let idx = 2;

  if (from) {
    skpdJoinConditions.push(`c.created_at >= $${idx}::date`);
    skpdParams.push(from);
    idx++;
  }
  if (to) {
    skpdJoinConditions.push(`c.created_at < ($${idx}::date + INTERVAL '1 day')`);
    skpdParams.push(to);
    idx++;
  }

  const slaComplianceQuery = `
    SELECT
      s.id AS skpd_id,
      s.name AS skpd_name,
      COUNT(*) FILTER (
        WHERE c.status = 'selesai'
          AND sla.completed_at IS NOT NULL
          AND sla.completed_at <= sla.due_at
      )::int AS on_time_count,
      COUNT(*) FILTER (
        WHERE c.status = 'selesai'
          AND sla.completed_at IS NOT NULL
      )::int AS completed_count,
      COUNT(*) FILTER (
        WHERE c.status IN ('didisposisi', 'diterima', 'diproses')
          AND sla.completed_at IS NULL
          AND sla.due_at < now()
      )::int AS overdue_unfinished_count
    FROM skpd s
    LEFT JOIN complaints c ON ${skpdJoinConditions.join(' AND ')}
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    WHERE s.is_active = TRUE
    GROUP BY s.id, s.name
    ORDER BY s.name ASC;
  `;

  const skpdRes = await pool.query(slaComplianceQuery, skpdParams);

  return {
    overall,
    skpdRows: skpdRes.rows,
  };
}

/**
 * Mengambil daftar aduan publik berstatus 'selesai' terbaru lebih dulu dengan paginasi.
 */
async function listCompletedComplaints({ page = 1, limit = 20, categoryId, skpdId }) {
  const offset = (page - 1) * limit;
  const { whereClause, params, nextIdx } = buildPublicFilterConditions({
    categoryId,
    skpdId,
    enforceCompletedOnly: true,
  });

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM complaints c
    ${whereClause};
  `;
  const countRes = await pool.query(countQuery, params);
  const total = countRes.rows[0].total;

  const dataQuery = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      cat.name AS category_name,
      COALESCE(s.name, '-') AS skpd_name,
      ev.thumb_url,
      COALESCE(sla.completed_at, c.updated_at) AS resolved_at
    FROM complaints c
    JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN skpd s ON c.skpd_id = s.id
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    LEFT JOIN LATERAL (
      SELECT thumb_url
      FROM resolution_evidence
      WHERE complaint_id = c.id
      ORDER BY id ASC
      LIMIT 1
    ) ev ON TRUE
    ${whereClause}
    ORDER BY COALESCE(sla.completed_at, c.updated_at) DESC, c.created_at DESC
    LIMIT $${nextIdx} OFFSET $${nextIdx + 1};
  `;

  const { rows } = await pool.query(dataQuery, [...params, limit, offset]);
  return { rows, total };
}

/**
 * Mengambil detail publik satu aduan yang sudah selesai (status = 'selesai').
 */
async function findCompletedComplaintById(id) {
  const query = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      cat.name AS category_name,
      COALESCE(s.name, '-') AS skpd_name,
      ST_Y(c.location::geometry) AS lat,
      ST_X(c.location::geometry) AS lng,
      c.location_source,
      COALESCE(sla.completed_at, c.updated_at) AS resolved_at,
      COALESCE(
        (
          SELECT json_agg(cp.photo_url ORDER BY cp.id ASC)
          FROM complaint_photos cp
          WHERE cp.complaint_id = c.id
        ),
        '[]'::json
      ) AS before_photos,
      COALESCE(
        (
          SELECT json_agg(re.photo_url ORDER BY re.id ASC)
          FROM resolution_evidence re
          WHERE re.complaint_id = c.id
        ),
        '[]'::json
      ) AS after_photos
    FROM complaints c
    JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN skpd s ON c.skpd_id = s.id
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    WHERE c.id = $1 AND c.status = 'selesai'
    LIMIT 1;
  `;

  const { rows } = await pool.query(query, [id]);
  return rows[0] || null;
}

/**
 * Mengambil satu batch data publik teranonimkan untuk ekspor CSV (keyset pagination).
 */
async function fetchExportBatch({
  categoryId,
  skpdId,
  batchSize = 500,
  lastCreatedAt = null,
  lastId = null,
}) {
  const { whereClause, params, nextIdx } = buildPublicFilterConditions({
    categoryId,
    skpdId,
  });

  let cursorCondition = '';
  const queryParams = [...params];
  let idx = nextIdx;

  if (lastCreatedAt && lastId) {
    cursorCondition = `AND (c.created_at, c.id) < ($${idx}::timestamptz, $${idx + 1}::uuid)`;
    queryParams.push(lastCreatedAt, lastId);
    idx += 2;
  }

  queryParams.push(batchSize);

  const query = `
    SELECT
      c.id,
      c.ticket_no,
      c.title,
      cat.name AS category_name,
      COALESCE(s.name, '-') AS skpd_name,
      c.status,
      c.created_at,
      sla.completed_at,
      ST_Y(c.location::geometry) AS lat,
      ST_X(c.location::geometry) AS lng
    FROM complaints c
    JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN skpd s ON c.skpd_id = s.id
    LEFT JOIN sla_tracking sla ON c.id = sla.complaint_id
    ${whereClause}
    ${cursorCondition}
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT $${idx};
  `;

  const { rows } = await pool.query(query, queryParams);
  return rows;
}

module.exports = {
  getHeatmapCells,
  getSummaryStats,
  listCompletedComplaints,
  findCompletedComplaintById,
  fetchExportBatch,
};
