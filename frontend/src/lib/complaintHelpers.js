import { translateIssue } from './api';

export const BACKEND_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
).replace(/\/api\/v1\/?$/, '');

export const PRIORITY_LABELS = {
  1: { label: 'Rendah', classes: 'text-gray-700 bg-gray-100 border-gray-200' },
  2: { label: 'Sedang', classes: 'text-amber-700 bg-amber-50 border-amber-200' },
  3: { label: 'Tinggi', classes: 'text-red-700 bg-red-50 border-red-200 font-bold' },
};

export function resolveMediaUrl(url) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${BACKEND_BASE_URL}${url}`;
}

export function formatDateTimeId(isoString) {
  if (!isoString) return '-';
  return new Date(isoString).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Menerjemahkan error HTTP 409/422 dari apiFetch menjadi pesan bahasa Indonesia yang jelas.
 */
export function formatApiErrorMessage(err, fallback = 'Terjadi kesalahan saat memproses permintaan.') {
  if (!err) return fallback;

  if (err.status === 422) {
    if (Array.isArray(err.details) && err.details.length > 0) {
      const detailTexts = err.details.map((d) => translateIssue(d.issue, d.issue));
      return `Validasi gagal: ${detailTexts.join(', ')}`;
    }
    return err.message || 'Data yang dikirim tidak valid. Periksa kembali isian Anda.';
  }

  if (err.status === 409) {
    return err.message || 'Status aduan tidak sesuai untuk tindakan ini.';
  }

  return err.message || fallback;
}
