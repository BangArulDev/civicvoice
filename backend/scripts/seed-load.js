const pool = require('../src/db/pool');

const DEFAULT_COUNT = 10000;
const BATCH_SIZE = 2000;

/**
 * Menghapus seluruh data uji beban yang ditandai awalan nomor tiket 'LOAD-'.
 * Tabel turunan (complaint_photos, status_history, dispositions, sla_tracking,
 * resolution_evidence, notifications) ikut terhapus via ON DELETE CASCADE.
 */
async function cleanLoadData(client) {
  const res = await client.query(
    `DELETE FROM complaints
     WHERE ticket_no LIKE 'LOAD-%'
     RETURNING id;`
  );
  return res.rowCount;
}

/**
 * Menghasilkan dan menyisipkan aduan sintetis secara massal (bulk insert) dalam satu transaksi.
 * Titik koordinat dibangkitkan acak di dalam poligon aktif Kabupaten Grobogan (service_areas)
 * menggunakan PostGIS ST_GeneratePoints serta diverifikasi dengan ST_Covers.
 */
async function seedLoad(targetCount = DEFAULT_COUNT) {
  const count = Number.parseInt(targetCount, 10);
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error(`Jumlah data harus berupa bilangan bulat positif, diterima: ${targetCount}`);
  }

  const client = await pool.connect();
  const startedAt = Date.now();

  try {
    console.log(`=== [SEED LOAD] Memulai pembuatan ${count} aduan uji beban (LOAD-*) ===`);
    await client.query('BEGIN');

    // 1. Pastikan poligon wilayah layanan aktif, kategori, dan SKPD tersedia
    const areaRes = await client.query(
      `SELECT id, name FROM service_areas WHERE is_active = TRUE ORDER BY id ASC LIMIT 1;`
    );
    if (areaRes.rows.length === 0) {
      throw new Error('Tidak ada service_areas aktif. Jalankan npm run seed:boundary terlebih dahulu.');
    }

    const catRes = await client.query(
      `SELECT c.id,
              (
                SELECT cs.skpd_id
                FROM category_skpd cs
                WHERE cs.category_id = c.id
                ORDER BY cs.is_primary DESC, cs.skpd_id ASC
                LIMIT 1
              ) AS skpd_id
       FROM categories c
       WHERE c.is_active = TRUE
       ORDER BY c.id ASC;`
    );
    if (catRes.rows.length === 0) {
      throw new Error('Tidak ada kategori aktif. Jalankan npm run seed terlebih dahulu.');
    }

    const skpdRes = await client.query(
      `SELECT id FROM skpd WHERE is_active = TRUE ORDER BY id ASC;`
    );
    if (skpdRes.rows.length === 0) {
      throw new Error('Tidak ada SKPD aktif. Jalankan npm run seed terlebih dahulu.');
    }

    const categoryIds = catRes.rows.map((r) => r.id);
    const fallbackSkpdIds = skpdRes.rows.map((r) => r.id);
    const categorySkpdIds = catRes.rows.map((r, idx) => r.skpd_id || fallbackSkpdIds[idx % fallbackSkpdIds.length]);

    // 2. Bersihkan data LOAD-* sebelumnya bila ada agar skrip idempoten tanpa menyentuh data demo
    const removedOld = await cleanLoadData(client);
    if (removedOld > 0) {
      console.log(`-> Membersihkan ${removedOld} aduan LOAD-* lama sebelum mengisi ulang...`);
    }

    // 3. Sisipkan massal per batch menggunakan ST_GeneratePoints + validasi ST_Covers langsung di PostgreSQL
    let insertedTotal = 0;
    const batchCount = Math.ceil(count / BATCH_SIZE);

    for (let b = 0; b < batchCount; b++) {
      const startSeq = b * BATCH_SIZE + 1;
      const batchLimit = Math.min(BATCH_SIZE, count - insertedTotal);
      // Lebihkan 5% kandidat titik agar penyaringan batas geodesic ST_Covers selalu cukup
      const candidatePoints = Math.ceil(batchLimit * 1.05) + 10;
      const seedValue = 1000 + b * 7919;

      const insertQuery = `
        WITH area AS (
          SELECT geom
          FROM service_areas
          WHERE is_active = TRUE
          ORDER BY id ASC
          LIMIT 1
        ),
        raw_points AS (
          SELECT (ST_Dump(ST_GeneratePoints(area.geom::geometry, $1, $2))).geom AS pt,
                 area.geom AS area_geom
          FROM area
        ),
        valid_points AS (
          SELECT
            row_number() OVER () AS rn,
            pt::geography AS geog
          FROM raw_points
          WHERE ST_Covers(area_geom, pt::geography)
          LIMIT $3
        ),
        prepared AS (
          SELECT
            $4::int + rn - 1 AS seq_no,
            geog,
            (($4::int + rn - 1) % $5) + 1 AS cat_idx,
            CASE
              WHEN (($4::int + rn - 1) % 20) < 8 THEN 'selesai'
              WHEN (($4::int + rn - 1) % 20) < 13 THEN 'diproses'
              WHEN (($4::int + rn - 1) % 20) < 17 THEN 'diterima'
              WHEN (($4::int + rn - 1) % 20) < 19 THEN 'didisposisi'
              ELSE 'baru'
            END AS status_val,
            ((($4::int + rn - 1) % 3) + 1)::smallint AS priority_val,
            CASE WHEN (($4::int + rn - 1) % 4) = 0 THEN 'manual' ELSE 'auto' END AS loc_source,
            now() - (((($4::int + rn - 1) % 90) || ' days')::interval) - (((($4::int + rn - 1) % 24) || ' hours')::interval) AS created_ts
          FROM valid_points
        ),
        inserted_complaints AS (
          INSERT INTO complaints (
            ticket_no,
            reporter_id,
            reporter_identity_enc,
            is_anonymous,
            category_id,
            title,
            description,
            location,
            gps_accuracy_m,
            location_source,
            priority,
            status,
            skpd_id,
            created_at,
            updated_at
          )
          SELECT
            'LOAD-' || LPAD(seq_no::text, 6, '0'),
            NULL,
            NULL,
            TRUE,
            ($6::int[])[cat_idx],
            'Aduan Uji Beban #' || seq_no,
            'Data sintetis pengujian beban spasial dan heatmap CivicVoice #' || seq_no,
            geog,
            10.0 + ((seq_no % 40)::numeric),
            loc_source,
            priority_val,
            status_val,
            CASE
              WHEN status_val IN ('didisposisi', 'diterima', 'diproses', 'selesai')
                THEN ($7::int[])[cat_idx]
              ELSE NULL
            END,
            created_ts,
            created_ts + INTERVAL '12 hours'
          FROM prepared
          RETURNING id, status, skpd_id, created_at
        ),
        inserted_dispositions AS (
          INSERT INTO dispositions (complaint_id, skpd_id, note, disposed_at)
          SELECT
            id,
            skpd_id,
            'Disposisi sintetis uji beban',
            created_at + INTERVAL '1 hour'
          FROM inserted_complaints
          WHERE status IN ('didisposisi', 'diterima', 'diproses', 'selesai')
            AND skpd_id IS NOT NULL
          RETURNING complaint_id, disposed_at
        )
        INSERT INTO sla_tracking (complaint_id, due_at, completed_at)
        SELECT
          ic.id,
          idisp.disposed_at + INTERVAL '72 hours',
          CASE
            WHEN ic.status = 'selesai' THEN idisp.disposed_at + INTERVAL '24 hours'
            ELSE NULL
          END
        FROM inserted_complaints ic
        JOIN inserted_dispositions idisp ON ic.id = idisp.complaint_id;
      `;

      await client.query(insertQuery, [
        candidatePoints,
        seedValue,
        batchLimit,
        startSeq,
        categoryIds.length,
        categoryIds,
        categorySkpdIds,
      ]);

      const countCheck = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM complaints WHERE ticket_no LIKE 'LOAD-%';`
      );
      insertedTotal = countCheck.rows[0].cnt;
      console.log(`-> Progres batch ${b + 1}/${batchCount}: ${insertedTotal}/${count} aduan tersimpan`);
    }

    await client.query('COMMIT');

    // Perbarui statistik perencana PostgreSQL agar EXPLAIN ANALYZE memakai rencana kueri akurat
    await pool.query('ANALYZE complaints;');
    await pool.query('ANALYZE dispositions;');
    await pool.query('ANALYZE sla_tracking;');

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    console.log(`=== [SEED LOAD] Selesai menyisipkan ${insertedTotal} aduan dalam ${elapsedSec} detik ===`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[SEED LOAD ERROR]', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

async function runClean() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const deletedCount = await cleanLoadData(client);
    await client.query('COMMIT');
    await pool.query('ANALYZE complaints;');
    console.log(`=== [SEED LOAD CLEAN] Berhasil menghapus ${deletedCount} aduan LOAD-* beserta relasinya ===`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[SEED LOAD CLEAN ERROR]', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--clean')) {
    runClean();
  } else {
    const countArg = args.find((a) => !a.startsWith('-'));
    seedLoad(countArg || DEFAULT_COUNT);
  }
}

module.exports = {
  seedLoad,
  runClean,
};
