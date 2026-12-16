const sharp = require('sharp');
const { validationError } = require('./errors');

/**
 * Pemeriksaan Magic Bytes biner untuk memastikan awal berkas berupa JPEG atau PNG.
 */
function isValidImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 8) return false;

  // JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  return isJpeg || isPng;
}

/**
 * Memvalidasi isi biner gambar secara menyeluruh (magic bytes + decoding Sharp)
 * serta menghasilkan buffer gambar utama (maks 1600px) dan thumbnail (maks 320px) berformat JPEG.
 * Re-encoding otomatis menghapus metadata EXIF dan menetralkan payload berbahaya.
 *
 * @param {Buffer} buffer - Buffer berkas yang diunggah
 * @param {string} [fieldName='photos'] - Nama field untuk pesan error validasi
 * @returns {Promise<{ mainBuffer: Buffer, thumbBuffer: Buffer }>}
 */
async function validateAndProcessImage(buffer, fieldName = 'photos') {
  const invalidError = () =>
    validationError(
      'Format berkas foto tidak valid. Hanya gambar JPEG dan PNG yang diperbolehkan',
      [{ field: fieldName, issue: 'invalid_image_type' }]
    );

  if (!isValidImageMagicBytes(buffer)) {
    throw invalidError();
  }

  try {
    const metadata = await sharp(buffer).metadata();
    if (!['jpeg', 'png'].includes(metadata.format) || !metadata.width || !metadata.height) {
      throw invalidError();
    }

    // Dekode penuh ke JPEG agar berkas korup/polyglot bermagic-bytes palsu ditolak 422 sebelum menyentuh DB
    const [mainBuffer, thumbBuffer] = await Promise.all([
      sharp(buffer)
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer(),
      sharp(buffer)
        .rotate()
        .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer(),
    ]);

    return { mainBuffer, thumbBuffer };
  } catch (err) {
    if (err && err.code === 'VALIDATION_ERROR') {
      throw err;
    }
    throw invalidError();
  }
}

module.exports = {
  isValidImageMagicBytes,
  validateAndProcessImage,
};
