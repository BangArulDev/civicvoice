const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/common/config');
const { readGpsFromExif, distanceInMeters } = require('../src/common/exifGps');

const PURWODADI = { lat: -7.0881, lng: 110.9167 };
const SEMARANG = { lat: -6.9667, lng: 110.4203 };

// Menyusun EXIF minimal: header (8) + IFD utama (18) + IFD GPS (54) + nilai lintang & bujur (48)
function buildExif({ lat, lng }, littleEndian = true) {
  const tiff = Buffer.alloc(128);
  const u16 = (value, at) =>
    littleEndian ? tiff.writeUInt16LE(value, at) : tiff.writeUInt16BE(value, at);
  const u32 = (value, at) =>
    littleEndian ? tiff.writeUInt32LE(value, at) : tiff.writeUInt32BE(value, at);
  const writeEntry = (at, tag, type, count) => {
    u16(tag, at);
    u16(type, at + 2);
    u32(count, at + 4);
  };
  // Seluruh nilai ditulis sebagai derajat desimal; menit dan detik bernilai 0/1
  const writeDegrees = (value, at) => {
    u32(Math.round(Math.abs(value) * 1e6), at);
    u32(1e6, at + 4);
    u32(0, at + 8);
    u32(1, at + 12);
    u32(0, at + 16);
    u32(1, at + 20);
  };

  tiff.write(littleEndian ? 'II' : 'MM', 0, 'latin1');
  u16(42, 2);
  u32(8, 4); // Alamat IFD utama

  u16(1, 8);
  writeEntry(10, 0x8825, 4, 1);
  u32(26, 18); // Alamat IFD GPS

  u16(4, 26);
  writeEntry(28, 1, 2, 2);
  tiff.write(lat < 0 ? 'S' : 'N', 36, 'latin1');
  writeEntry(40, 2, 5, 3);
  u32(80, 48); // Alamat nilai lintang
  writeEntry(52, 3, 2, 2);
  tiff.write(lng < 0 ? 'W' : 'E', 60, 'latin1');
  writeEntry(64, 4, 5, 3);
  u32(104, 72); // Alamat nilai bujur

  writeDegrees(lat, 80);
  writeDegrees(lng, 104);
  return Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
}

// Menyisipkan EXIF sebagai segmen APP1 tepat setelah penanda awal JPEG (FF D8)
function addExif(jpeg, exif) {
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(exif.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), header, exif, jpeg.subarray(2)]);
}

describe('FR-M1-03 Konsistensi Lokasi dengan GPS EXIF Foto', () => {
  describe('1. Pembaca GPS dan jarak (fungsi murni)', () => {
    it.each([
      ['little-endian', true],
      ['big-endian', false],
    ])('membaca lintang selatan dan bujur timur (%s)', (_name, littleEndian) => {
      const gps = readGpsFromExif(buildExif(PURWODADI, littleEndian));
      expect(gps.lat).toBeCloseTo(PURWODADI.lat, 5);
      expect(gps.lng).toBeCloseTo(PURWODADI.lng, 5);
    });

    it('mengembalikan null bila EXIF tidak ada, rusak, terpotong, atau berisi 0,0', () => {
      expect(readGpsFromExif(undefined)).toBeNull();
      expect(readGpsFromExif(Buffer.from('bukan exif'))).toBeNull();
      expect(readGpsFromExif(buildExif(PURWODADI).subarray(0, 60))).toBeNull();
      expect(readGpsFromExif(buildExif({ lat: 0, lng: 0 }))).toBeNull();
    });

    it('menghitung jarak dalam meter', () => {
      expect(distanceInMeters(PURWODADI, PURWODADI)).toBe(0);
      // Selisih 0,01 derajat lintang sekitar 1.112 m
      const north = { lat: PURWODADI.lat + 0.01, lng: PURWODADI.lng };
      expect(distanceInMeters(PURWODADI, north)).toBeCloseTo(1112, -1);
    });
  });

  describe('2. POST /api/v1/complaints', () => {
    const complaintIds = [];
    let categoryId;
    let plainJpeg;

    beforeAll(async () => {
      plainJpeg = await sharp({
        create: { width: 16, height: 16, channels: 3, background: { r: 90, g: 90, b: 90 } },
      })
        .jpeg()
        .toBuffer();

      const { rows } = await pool.query(
        `INSERT INTO categories (name, description, is_active)
         VALUES ('Jalan Rusak', 'Kategori uji EXIF', TRUE)
         ON CONFLICT (name) DO UPDATE SET is_active = TRUE
         RETURNING id;`
      );
      categoryId = rows[0].id;
    });

    afterAll(async () => {
      for (const id of complaintIds) {
        await pool.query('DELETE FROM complaints WHERE id = $1;', [id]);
        fs.rmSync(path.join(config.uploadDir, 'complaints', id), { recursive: true, force: true });
      }
      await pool.end();
    });

    async function postComplaint(photos) {
      const req = request(app)
        .post('/api/v1/complaints')
        .field('title', 'Jalan berlubang uji EXIF')
        .field('categoryId', categoryId)
        .field('description', 'Aspal berlubang')
        .field('lat', PURWODADI.lat)
        .field('lng', PURWODADI.lng);
      photos.forEach((photo, i) => req.attach('photos', photo, `foto-${i}.jpg`));

      const res = await req;
      if (res.status === 201) complaintIds.push(res.body.id);
      return res;
    }

    it('menerima foto yang lokasinya dekat, dan menghapus EXIF dari berkas tersimpan', async () => {
      const nearby = { lat: PURWODADI.lat + 0.001, lng: PURWODADI.lng };
      const res = await postComplaint([addExif(plainJpeg, buildExif(nearby))]);
      expect(res.status).toBe(201);

      const dir = path.join(config.uploadDir, 'complaints', res.body.id);
      const files = fs.readdirSync(dir);
      expect(files.length).toBe(2);
      for (const file of files) {
        const metadata = await sharp(fs.readFileSync(path.join(dir, file))).metadata();
        expect(readGpsFromExif(metadata.exif)).toBeNull();
      }
    });

    it('menerima foto tanpa lokasi EXIF', async () => {
      const res = await postComplaint([plainJpeg]);
      expect(res.status).toBe(201);
    });

    it('menolak 422 bila salah satu foto diambil jauh dari lokasi aduan', async () => {
      const res = await postComplaint([plainJpeg, addExif(plainJpeg, buildExif(SEMARANG))]);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual([
        { field: 'photos', issue: 'photo_location_mismatch' },
      ]);
    });
  });
});
