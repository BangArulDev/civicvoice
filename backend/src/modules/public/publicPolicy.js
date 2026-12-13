/**
 * Kebijakan data publik CivicVoice (berlaku seragam di seluruh endpoint /api/v1/public/*).
 * - Hanya aduan yang sudah didisposisikan atau ditangani yang boleh tampil di publik.
 * - Aduan berstatus 'baru', 'diverifikasi', dan 'ditolak' TIDAK PERNAH dipublikasikan.
 * - Koordinat individual dibulatkan 3 angka desimal (~110 m) untuk menjaga privasi lokasi pelapor.
 */
const PUBLIC_STATUSES = Object.freeze(['didisposisi', 'diterima', 'diproses', 'selesai']);

function isPublicStatus(status) {
  return PUBLIC_STATUSES.includes(status);
}

/**
 * Membulatkan koordinat lintang/bujur ke 3 desimal (~110 meter).
 */
function roundCoordinate(value, decimals = 3) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return null;
  }
  const rounded = Number(Number(value).toFixed(decimals));
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Mengubah URL foto penuh aduan menjadi URL thumbnail (_thumb.jpg).
 */
function toComplaintThumbUrl(photoUrl) {
  if (!photoUrl) return null;
  return photoUrl.replace(/\.jpg$/i, '_thumb.jpg');
}

/**
 * Mengamankan sel teks CSV dari CSV/Formula Injection (awalan =, +, -, @)
 * serta melakukan escaping koma, tanda kutip ganda, dan baris baru sesuai RFC 4180.
 */
function formatCsvCell(value, { isText = false } = {}) {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);

  // Lindungi sel teks dari eksekusi formula di aplikasi spreadsheet
  if (isText && /^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

module.exports = {
  PUBLIC_STATUSES,
  isPublicStatus,
  roundCoordinate,
  toComplaintThumbUrl,
  formatCsvCell,
};
