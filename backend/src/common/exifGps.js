/**
 * Membaca lokasi GPS dari metadata EXIF foto (FR-M1-03).
 * EXIF tersusun sebagai daftar tag (IFD). IFD utama menyimpan alamat IFD GPS,
 * dan IFD GPS menyimpan lintang serta bujur dalam derajat, menit, dan detik.
 */

const TAG_GPS_IFD = 0x8825;
const TAG_LAT_REF = 1; // 'N' atau 'S'
const TAG_LAT = 2;
const TAG_LNG_REF = 3; // 'E' atau 'W'
const TAG_LNG = 4;

const ENTRY_SIZE = 12; // Setiap tag: id (2), tipe (2), jumlah (4), nilai/alamat (4)
const EARTH_RADIUS_M = 6371000;

// Urutan byte ditentukan 2 huruf pertama: 'II' (little-endian) atau 'MM' (big-endian)
function createReader(tiff) {
  const isLittleEndian = tiff.toString('latin1', 0, 2) === 'II';
  return {
    u16: (offset) => (isLittleEndian ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset)),
    u32: (offset) => (isLittleEndian ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset)),
    char: (offset) => String.fromCharCode(tiff.readUInt8(offset)),
  };
}

// Menghasilkan Map: id tag -> posisi nilainya
function readTagPositions(reader, ifdOffset) {
  const positions = new Map();
  const count = reader.u16(ifdOffset);
  for (let i = 0; i < count; i += 1) {
    const entry = ifdOffset + 2 + i * ENTRY_SIZE;
    positions.set(reader.u16(entry), entry + 8);
  }
  return positions;
}

// Tiga pecahan berurutan (derajat, menit, detik), masing-masing pembilang/penyebut 4 byte
function readDegrees(reader, offset) {
  const fraction = (index) =>
    reader.u32(offset + index * 8) / reader.u32(offset + index * 8 + 4);
  return fraction(0) + fraction(1) / 60 + fraction(2) / 3600;
}

function isUsableCoordinate(lat, lng) {
  const isInRange = Math.abs(lat) <= 90 && Math.abs(lng) <= 180; // NaN juga menghasilkan false
  const isEmptyFix = lat === 0 && lng === 0; // Sebagian kamera menulis 0,0 saat GPS belum siap
  return isInRange && !isEmptyFix;
}

/**
 * @param {Buffer} [exif] - Buffer EXIF dari sharp metadata()
 * @returns {{ lat: number, lng: number } | null} null bila lokasi tidak ada atau tidak terbaca
 */
function readGpsFromExif(exif) {
  if (!exif) return null;

  try {
    const hasPrefix = exif.toString('latin1', 0, 4) === 'Exif';
    const tiff = hasPrefix ? exif.subarray(6) : exif;
    const reader = createReader(tiff);

    const mainTags = readTagPositions(reader, reader.u32(4));
    if (!mainTags.has(TAG_GPS_IFD)) return null;

    const gpsTags = readTagPositions(reader, reader.u32(mainTags.get(TAG_GPS_IFD)));
    const latSign = reader.char(gpsTags.get(TAG_LAT_REF)) === 'S' ? -1 : 1;
    const lngSign = reader.char(gpsTags.get(TAG_LNG_REF)) === 'W' ? -1 : 1;
    const lat = latSign * readDegrees(reader, reader.u32(gpsTags.get(TAG_LAT)));
    const lng = lngSign * readDegrees(reader, reader.u32(gpsTags.get(TAG_LNG)));

    return isUsableCoordinate(lat, lng) ? { lat, lng } : null;
  } catch {
    // EXIF rusak atau tidak lengkap dianggap tidak punya lokasi, bukan kesalahan pelapor
    return null;
  }
}

/**
 * Jarak dua titik di permukaan bumi dalam meter (rumus Haversine).
 */
function distanceInMeters(a, b) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const halfLat = Math.sin(toRadians(b.lat - a.lat) / 2);
  const halfLng = Math.sin(toRadians(b.lng - a.lng) / 2);
  const h =
    halfLat ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * halfLng ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

module.exports = { readGpsFromExif, distanceInMeters };
