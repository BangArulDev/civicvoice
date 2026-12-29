const fs = require('fs');
const path = require('path');
const pool = require('../src/db/pool');
const config = require('../src/common/config');

// Sisa tes otomatis (complaint.test.js dan triage.test.js)
const TEST_CATEGORIES = ['Infrastruktur Jalan Uji', 'Kategori Triase Uji'];
const TEST_SKPD = 'Dinas Triase Tester';

// Aduan uji manual dari pengembangan modul M3
const TEST_TICKETS = ['CV-20261211-0059', 'CV-20261211-0060'];

// Tujuan pemindahan: semua aduan demo yang terdampak berisi laporan jalan
const TARGET_CATEGORY = 'Jalan Rusak';
const TARGET_SKPD = 'Dinas Pekerjaan Umum';

async function findId(client, table, name) {
  // Nama tabel hanya berasal dari kode ini, bukan dari input pengguna
  const { rows } = await client.query(`SELECT id FROM ${table} WHERE name = $1;`, [name]);
  if (rows.length === 0) {
    throw new Error(`"${name}" tidak ditemukan di tabel ${table}. Jalankan npm run seed dahulu.`);
  }
  return rows[0].id;
}

/**
 * Menjalankan pembersihan di dalam transaksi milik pemanggil.
 * Mengembalikan ID aduan uji yang dihapus agar folder fotonya bisa ikut dihapus.
 */
async function cleanTestData(client) {
  const categoryId = await findId(client, 'categories', TARGET_CATEGORY);
  const skpdId = await findId(client, 'skpd', TARGET_SKPD);

  // 1. Hapus aduan uji (riwayat, disposisi, dan SLA ikut terhapus lewat CASCADE)
  const deleted = await client.query(
    'DELETE FROM complaints WHERE ticket_no = ANY($1::text[]) RETURNING id, ticket_no, title;',
    [TEST_TICKETS]
  );
  deleted.rows.forEach((row) => console.log(`-> Hapus aduan ${row.ticket_no}: ${row.title}`));

  // 2. Pindahkan aduan dari kategori dan dinas uji
  const movedCategory = await client.query(
    `UPDATE complaints SET category_id = $1
     WHERE category_id IN (SELECT id FROM categories WHERE name = ANY($2::text[]))
     RETURNING ticket_no;`,
    [categoryId, TEST_CATEGORIES]
  );
  const tickets = movedCategory.rows.map((row) => row.ticket_no).sort();
  console.log(`-> Pindahkan ${tickets.length} aduan ke kategori "${TARGET_CATEGORY}": ${tickets.join(', ')}`);

  const movedSkpd = await client.query(
    'UPDATE complaints SET skpd_id = $1 WHERE skpd_id IN (SELECT id FROM skpd WHERE name = $2);',
    [skpdId, TEST_SKPD]
  );
  const movedDispositions = await client.query(
    'UPDATE dispositions SET skpd_id = $1 WHERE skpd_id IN (SELECT id FROM skpd WHERE name = $2);',
    [skpdId, TEST_SKPD]
  );
  console.log(
    `-> Pindahkan ${movedSkpd.rowCount} aduan dan ${movedDispositions.rowCount} disposisi ke "${TARGET_SKPD}"`
  );

  // 3. Hapus kategori dan dinas uji yang sudah tidak dipakai
  const categories = await client.query('DELETE FROM categories WHERE name = ANY($1::text[]);', [
    TEST_CATEGORIES,
  ]);
  const skpd = await client.query('DELETE FROM skpd WHERE name = $1;', [TEST_SKPD]);
  console.log(`-> Hapus ${categories.rowCount} kategori uji dan ${skpd.rowCount} dinas uji`);

  return deleted.rows.map((row) => row.id);
}

function removeUploads(complaintIds) {
  for (const id of complaintIds) {
    for (const folder of ['complaints', 'evidence']) {
      fs.rmSync(path.join(config.uploadDir, folder, id), { recursive: true, force: true });
    }
  }
}

async function run() {
  const apply = process.argv.includes('--apply');
  const client = await pool.connect();

  try {
    console.log(`=== [CLEAN TEST DATA] Mode: ${apply ? 'TERAPKAN' : 'SIMULASI'} ===`);
    await client.query('BEGIN');
    const deletedIds = await cleanTestData(client);

    if (apply) {
      await client.query('COMMIT');
      removeUploads(deletedIds);
      console.log('=== Selesai. Perubahan sudah disimpan. ===');
    } else {
      // Simulasi: batalkan semuanya sehingga data tidak berubah
      await client.query('ROLLBACK');
      console.log('=== Simulasi selesai. Data tidak berubah. Tambahkan --apply untuk menerapkan. ===');
    }
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[CLEAN TEST DATA ERROR]', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
