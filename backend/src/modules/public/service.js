const { once } = require('events');
const { notFound } = require('../../common/errors');
const {
  roundCoordinate,
  toComplaintThumbUrl,
  formatCsvCell,
} = require('./publicPolicy');
const { publicCache } = require('./cache');
const publicRepository = require('./repository');

const MAX_EXPORT_ROWS = 10000;
const EXPORT_BATCH_SIZE = 500;

function toIsoString(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

async function getHeatmap(filters) {
  const cacheKey = publicCache.buildKey('heatmap', filters);
  const cached = publicCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const rows = await publicRepository.getHeatmapCells(filters);
  const payload = {
    generatedAt: new Date().toISOString(),
    cells: rows.map((row) => ({
      lat: Number(parseFloat(row.lat).toFixed(4)),
      lng: Number(parseFloat(row.lng).toFixed(4)),
      count: row.count,
    })),
  };

  publicCache.set(cacheKey, payload);
  return payload;
}

/**
 * Menghitung ringkasan performa dan kepatuhan SLA per SKPD.
 *
 * Definisi kepatuhan SLA (slaCompliance):
 *   aduan selesai tepat waktu / (aduan selesai + aduan belum selesai yang sudah melewati due_at) * 100
 * SKPD tanpa data pada pembagi dikembalikan sebagai null.
 */
async function getSummary(filters) {
  const cacheKey = publicCache.buildKey('summary', filters);
  const cached = publicCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const { overall, skpdRows } = await publicRepository.getSummaryStats(filters);

  const totalComplaints = overall.total_complaints || 0;
  const resolvedCount = overall.resolved_count || 0;
  const resolvedPercent =
    totalComplaints > 0
      ? Number(((resolvedCount / totalComplaints) * 100).toFixed(2))
      : 0;

  const avgResolutionHours =
    overall.avg_resolution_hours !== null && overall.avg_resolution_hours !== undefined
      ? parseFloat(overall.avg_resolution_hours)
      : 0;

  const slaCompliance = skpdRows.map((row) => {
    const denominator = row.completed_count + row.overdue_unfinished_count;
    const compliancePercent =
      denominator > 0
        ? Number(((row.on_time_count / denominator) * 100).toFixed(2))
        : null;

    return {
      skpdId: row.skpd_id,
      skpdName: row.skpd_name,
      compliancePercent,
    };
  });

  const payload = {
    totalComplaints,
    resolvedPercent,
    avgResolutionHours,
    slaCompliance,
  };

  publicCache.set(cacheKey, payload);
  return payload;
}

async function listPublicComplaints(filters) {
  const result = await publicRepository.listCompletedComplaints(filters);

  return {
    data: result.rows.map((row) => ({
      id: row.id,
      ticketNo: row.ticket_no,
      title: row.title,
      category: row.category_name,
      skpdName: row.skpd_name,
      thumbUrl: row.thumb_url || null,
      resolvedAt: toIsoString(row.resolved_at),
    })),
    page: filters.page,
    limit: filters.limit,
    total: result.total,
  };
}

async function getPublicComplaint(id) {
  const row = await publicRepository.findCompletedComplaintById(id);
  if (!row) {
    throw notFound('Aduan publik tidak ditemukan');
  }

  const beforePhotos = Array.isArray(row.before_photos)
    ? row.before_photos.map(toComplaintThumbUrl).filter(Boolean)
    : [];
  const afterPhotos = Array.isArray(row.after_photos)
    ? row.after_photos.filter(Boolean)
    : [];

  return {
    ticketNo: row.ticket_no,
    title: row.title,
    category: row.category_name,
    skpdName: row.skpd_name,
    location: {
      lat: roundCoordinate(row.lat),
      lng: roundCoordinate(row.lng),
      source: row.location_source,
    },
    beforePhotos,
    afterPhotos,
    resolvedAt: toIsoString(row.resolved_at),
  };
}

/**
 * Menulis ekspor CSV teranonimkan secara bertahap (per batch/chunk) langsung ke stream respons
 * untuk menghindari pembangunan string raksasa di memori, maks. 10.000 baris.
 */
async function streamPublicCsv(filters, res) {
  const headers = [
    'ticket_no',
    'judul',
    'kategori',
    'skpd',
    'status',
    'tanggal_dibuat',
    'tanggal_selesai',
    'durasi_jam',
    'lat',
    'lng',
  ];

  const writeChunk = async (chunk) => {
    if (!res.write(chunk)) {
      await once(res, 'drain');
    }
  };

  await writeChunk(`${headers.join(',')}\n`);

  let totalWritten = 0;
  let lastCreatedAt = null;
  let lastId = null;

  while (totalWritten < MAX_EXPORT_ROWS) {
    const remaining = MAX_EXPORT_ROWS - totalWritten;
    const batchSize = Math.min(EXPORT_BATCH_SIZE, remaining);

    const rows = await publicRepository.fetchExportBatch({
      categoryId: filters.categoryId,
      skpdId: filters.skpdId,
      batchSize,
      lastCreatedAt,
      lastId,
    });

    if (rows.length === 0) {
      break;
    }

    const lines = rows.map((row) => {
      const createdAtIso = toIsoString(row.created_at) || '';
      const completedAtIso = row.completed_at ? toIsoString(row.completed_at) : '';
      let durationHours = '';
      if (row.completed_at && row.created_at) {
        const diffHours =
          (new Date(row.completed_at).getTime() - new Date(row.created_at).getTime()) / 3600000;
        durationHours = Number(diffHours.toFixed(2));
      }

      const cells = [
        formatCsvCell(row.ticket_no, { isText: true }),
        formatCsvCell(row.title, { isText: true }),
        formatCsvCell(row.category_name, { isText: true }),
        formatCsvCell(row.skpd_name, { isText: true }),
        formatCsvCell(row.status, { isText: true }),
        formatCsvCell(createdAtIso, { isText: true }),
        formatCsvCell(completedAtIso, { isText: true }),
        formatCsvCell(durationHours, { isText: false }),
        formatCsvCell(roundCoordinate(row.lat), { isText: false }),
        formatCsvCell(roundCoordinate(row.lng), { isText: false }),
      ];

      return cells.join(',');
    });

    await writeChunk(`${lines.join('\n')}\n`);

    totalWritten += rows.length;
    const lastRow = rows[rows.length - 1];
    lastCreatedAt = lastRow.created_at;
    lastId = lastRow.id;

    if (rows.length < batchSize) {
      break;
    }
  }

  res.end();
}

module.exports = {
  getHeatmap,
  getSummary,
  listPublicComplaints,
  getPublicComplaint,
  streamPublicCsv,
};
