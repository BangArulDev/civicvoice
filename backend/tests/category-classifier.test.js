const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/common/config');
const { classifyCategoryName } = require('../src/modules/triage/categoryClassifier');

describe('FR-M2-01 Klasifikasi Kategori Berbasis Kata Kunci', () => {
  describe('1. Aturan klasifikasi (fungsi murni)', () => {
    it.each([
      ['Jalan Rusak', 'Sampah menumpuk di pasar', 'Sampah tidak diangkut', 'Sampah Menumpuk'],
      ['Sampah Menumpuk', 'Jalan berlubang', 'Aspal rusak parah', 'Jalan Rusak'],
      ['Jalan Rusak', 'LAMPU PJU padam!', 'Sudah tiga malam', 'Lampu Penerangan Mati'],
      ['Jalan Rusak', 'Parkir liar', 'Banyak parkir di bahu jalan', 'Ketertiban/Parkir Liar'],
    ])('mengubah "%s" untuk judul "%s"', (selectedName, title, description, expected) => {
      expect(classifyCategoryName({ selectedName, title, description })).toBe(expected);
    });

    it.each([
      ['tidak ada kata kunci', 'Jalan Rusak', 'Mohon bantuan', 'Tolong segera ditangani'],
      ['pilihan warga didukung teks', 'Jalan Rusak', 'Sampah di jalan berlubang', 'Sampah dan limbah'],
      ['bukti hanya satu kata di judul', 'Jalan Rusak', 'Truk sampah sering lewat', 'Mohon dicek'],
      ['skor dua kategori lain seri', 'Jalan Rusak', 'Sampah dan parkir', 'Sampah dekat parkir'],
      ['kata kunci hanya bagian kata lain', 'Jalan Rusak', 'Persampahan', 'Lampung, persampahan'],
      ['kategori di luar kamus', 'Kategori Lain', 'Sampah menumpuk', 'Sampah tidak diangkut'],
    ])('mempertahankan pilihan warga bila %s', (_reason, selectedName, title, description) => {
      expect(classifyCategoryName({ selectedName, title, description })).toBe(selectedName);
    });
  });

  describe('2. POST /api/v1/complaints', () => {
    const complaintIds = [];
    const categoryIds = {};
    let photoBuffer;

    beforeAll(async () => {
      photoBuffer = await sharp({
        create: { width: 16, height: 16, channels: 3, background: { r: 0, g: 128, b: 0 } },
      })
        .png()
        .toBuffer();

      for (const name of ['Jalan Rusak', 'Sampah Menumpuk']) {
        const { rows } = await pool.query(
          `INSERT INTO categories (name, description, is_active)
           VALUES ($1, 'Kategori uji kata kunci', TRUE)
           ON CONFLICT (name) DO UPDATE SET is_active = TRUE
           RETURNING id;`,
          [name]
        );
        categoryIds[name] = rows[0].id;
      }
    });

    afterAll(async () => {
      for (const id of complaintIds) {
        await pool.query('DELETE FROM complaints WHERE id = $1;', [id]);
        fs.rmSync(path.join(config.uploadDir, 'complaints', id), { recursive: true, force: true });
      }
      await pool.end();
    });

    async function createAndLoad(title, description) {
      const res = await request(app)
        .post('/api/v1/complaints')
        .field('title', title)
        .field('categoryId', categoryIds['Jalan Rusak'])
        .field('description', description)
        .field('lat', -7.0881)
        .field('lng', 110.9167)
        .attach('photos', photoBuffer, 'bukti.png');
      expect(res.status).toBe(201);
      complaintIds.push(res.body.id);

      const { rows } = await pool.query(
        `SELECT c.category_id, h.note
         FROM complaints c JOIN status_history h ON h.complaint_id = c.id
         WHERE c.id = $1;`,
        [res.body.id]
      );
      return { body: res.body, saved: rows[0] };
    }

    it('menyimpan kategori hasil kata kunci, usulan SKPD yang sesuai, dan catatan riwayat', async () => {
      const { body, saved } = await createAndLoad(
        'Sampah menumpuk di pasar',
        'Sampah tidak diangkut sejak minggu lalu'
      );
      const { rows } = await pool.query(
        `SELECT skpd_id FROM category_skpd WHERE category_id = $1
         ORDER BY is_primary DESC, skpd_id ASC LIMIT 1;`,
        [categoryIds['Sampah Menumpuk']]
      );

      expect(saved.category_id).toBe(categoryIds['Sampah Menumpuk']);
      expect(body.suggestedSkpdId).toBe(rows[0] ? rows[0].skpd_id : null);
      expect(saved.note).toContain('dari "Jalan Rusak" ke "Sampah Menumpuk"');
    });

    it('mempertahankan kategori pilihan warga bila sesuai isi aduan', async () => {
      const { saved } = await createAndLoad('Jalan berlubang', 'Aspal amblas di tikungan');

      expect(saved.category_id).toBe(categoryIds['Jalan Rusak']);
      expect(saved.note).toBe('Aduan berhasil dibuat oleh warga');
    });
  });
});
