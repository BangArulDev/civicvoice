const pool = require('../src/db/pool');

const DEFAULT_COUNT = 10000;
const BATCH_SIZE = 500;
const MAX_EMPTY_BATCHES = 20;

/**
 * Menghapus seluruh data uji beban yang ditandai awalan nomor tiket 'LOAD-'.
 * Tabel turunan (complaint_photos, status_history, dispositions, sla_tracking,
 * resolution_evidence, notifications) ikut terhapus melalui ON DELETE CASCADE.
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
 * Membangkitkan pasangan koordinat acak (lon, lat) di dalam bounding box poligon layanan.
 */
function generateBoundingBoxCandidates(bbox, candidateCount) {
  const lons = new Array(candidateCount);
  const lats = new Array(candidateCount);
  const lonSpan = bbox.maxLon - bbox.minLon;
  const latSpan = bbox.maxLat - bbox.minLat;

  for (let i = 0; i < candidateCount; i++) {
    lons[i] = bbox.minLon + Math.random() * lonSpan;
    lats[i] = bbox.minLat + Math.random() * latSpan;
  }

  return { lons, lats };
}

/**
 * Menghasilkan dan menyisipkan aduan sintetis secara massal per batch dalam satu transaksi.
 * Titik koordinat dibangkitkan acak di dalam bounding box service_areas aktif
 * lalu disaring menggunakan PostGIS ST_Covers agar benar-benar berada di dalam poligon.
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

    // 1. Ambil wilayah layanan aktif beserta bounding box-nya
    const areaRes = await client.query(
      `SELECT
         id,
         name,
         ST_XMin(geom::geometry) AS min_lon,
         ST_YMin(geom::geometry) AS min_lat,
         ST_XMax(geom::geometry) AS max_lon,
         ST_YMax(geom::geometry) AS max_lat
       FROM service_areas
       WHERE is_active = TRUE
       ORDER BY id ASC
       LIMIT 1;`
    );
    if (areaRes.rows.length === 0) {
      throw new Error('Tidak ada service_areas aktif. Jalankan npm run seed:boundary terlebih dahulu.');
    }

    const area = areaRes.rows[0];
    const bbox = {
      minLon: Number(area.min_lon),
      minLat: Number(area.min_lat),
      maxLon: Number(area.max_lon),
      maxLat: Number(area.max_lat),
    };

    // 2. Pastikan kategori dan SKPD aktif tersedia agar kolom relasi valid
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
    const categorySkpdIds = catRes.rows.map(
      (r, idx) => r.skpd_id || fallbackSkpdIds[idx % fallbackSkpdIds.length]
    );

    // 3. Bersihkan data LOAD-* lama tanpa menyentuh data demo agar skrip idempoten
    const removedOld = await cleanLoadData(client);
    if (removedOld > 0) {
      console.log(`-> Membersihkan ${removedOld} aduan LOAD-* lama sebelum mengisi ulang...`);
    }

    // 4. Sisipkan per batch (500 baris) dari titik acak bounding box yang lolos ST_Covers
    let insertedTotal = 0;
    let batchNo = 0;
    let emptyBatchCount = 0;

    while (insertedTotal < count) {
      const remaining = count - insertedTotal;
      const batchTarget = Math.min(BATCH_SIZE, remaining);
      // Bangkitkan 2x kandidat agar cukup setelah disaring ST_Covers (rasio area Grobogan ~63% bbox)
      const candidateCount = Math.max(batchTarget * 2, 100);
      const { lons, lats } = generateBoundingBoxCandidates(bbox, candidateCount);
      const startSeq = insertedTotal + 1;

      const insertQuery = `
        WITH area AS (
          SELECT geom
          FROM service_areas
          WHERE id = $1
        ),
        candidates AS (
          SELECT lon, lat
          FROM unnest($2::float8[], $3::float8[]) AS t(lon, lat)
        ),
        valid_points AS (
          SELECT
            row_number() OVER () AS rn,
            ST_SetSRID(ST_MakePoint(c.lon, c.lat), 4326)::geography AS geog
          FROM candidates c
          CROSS JOIN area a
          WHERE ST_Covers(a.geom, ST_SetSRID(ST_MakePoint(c.lon, c.lat), 4326)::geography)
          LIMIT $4
        ),
        prepared AS (
          SELECT
            $5::int + rn - 1 AS seq_no,
            geog,
            (($5::int + rn - 1) % $6) + 1 AS cat_idx,
            CASE
              WHEN (($5::int + rn - 1) % 20) < 8 THEN 'selesai'
              WHEN (($5::int + rn - 1) % 20) < 13 THEN 'diproses'
              WHEN (($5::int + rn - 1) % 20) < 17 THEN 'diterima'
              WHEN (($5::int + rn - 1) % 20) < 19 THEN 'didisposisi'
              ELSE 'baru'
            END AS status_val,
            ((($5::int + rn - 1) % 3) + 1)::smallint AS priority_val,
            CASE WHEN (($5::int + rn - 1) % 4) = 0 THEN 'manual' ELSE 'auto' END AS loc_source,
            now() - (((($5::int + rn - 1) % 90) || ' days')::interval) - (((($5::int + rn - 1) % 24) || ' hours')::interval) AS created_ts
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
            ($7::int[])[cat_idx],
            'Aduan Uji Beban #' || seq_no,
            'Data sintetis pengujian beban spasial dan heatmap CivicVoice #' || seq_no,
            geog,
            10.0 + ((seq_no % 40)::numeric),
            loc_source,
            priority_val,
            status_val,
            CASE
              WHEN status_val IN ('didisposisi', 'diterima', 'diproses', 'selesai')
                THEN ($8::int[])[cat_idx]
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
        ),
        inserted_sla AS (
          INSERT INTO sla_tracking (complaint_id, due_at, completed_at)
          SELECT
            ic.id,
            idisp.disposed_at + INTERVAL '72 hours',
            CASE
              WHEN ic.status = 'selesai' THEN idisp.disposed_at + INTERVAL '24 hours'
              ELSE NULL
            END
          FROM inserted_complaints ic
          JOIN inserted_dispositions idisp ON ic.id = idisp.complaint_id
          RETURNING complaint_id
        )
        SELECT COUNT(*)::int AS inserted_count FROM inserted_complaints;
      `;

      const batchRes = await client.query(insertQuery, [
        area.id,
        lons,
        lats,
        batchTarget,
        startSeq,
        categoryIds.length,
        categoryIds,
        categorySkpdIds,
      ]);

      const batchInserted = batchRes.rows[0].inserted_count;
      if (batchInserted === 0) {
        emptyBatchCount += 1;
        if (emptyBatchCount >= MAX_EMPTY_BATCHES) {
          throw new Error('Gagal menemukan titik valid di dalam poligon service_areas.');
        }
        continue;
      }

      emptyBatchCount = 0;
      batchNo += 1;
      insertedTotal += batchInserted;
      console.log(`-> Batch ${batchNo}: +${batchInserted} baris (total ${insertedTotal}/${count})`);
    }

    await client.query('COMMIT');

    // 5. Perbarui statistik tabel complaints agar perencana kueri PostgreSQL akurat
    await pool.query('ANALYZE complaints;');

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

/**
 * Menghapus semua data aduan uji beban (LOAD-*) beserta turunannya.
 */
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
