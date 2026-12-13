import { translateIssue } from './api';

export const BACKEND_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'
).replace(/\/api\/v1\/?$/, '');

export const PRIORITY_LABELS = {
  1: { label: 'Rendah', classes: 'text-gray-700 bg-gray-100 border-gray-200' },
  2: { label: 'Sedang', classes: 'text-amber-700 bg-amber-50 border-amber-200' },
  3: { label: 'Tinggi', classes: 'text-red-700 bg-red-50 border-red-200 font-bold' },
};

const EXTRA_ISSUE_TRANSLATIONS = {
  evidence_required: 'Unggah minimal satu foto bukti penyelesaian terlebih dahulu',
  photo_required: 'Foto bukti wajib dipilih sebelum mengunggah',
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

export function formatDurationHoursId(hoursValue) {
  if (hoursValue === null || hoursValue === undefined || Number.isNaN(Number(hoursValue))) {
    return '0 jam';
  }
  const totalHours = Math.max(0, Number(hoursValue));
  if (totalHours === 0) return '0 jam';

  const days = Math.floor(totalHours / 24);
  const remainingHours = Math.round(totalHours % 24);

  if (days > 0 && remainingHours > 0) {
    return `${days} hari ${remainingHours} jam`;
  }
  if (days > 0) {
    return `${days} hari`;
  }
  if (totalHours < 1) {
    const mins = Math.max(1, Math.round(totalHours * 60));
    return `${mins} menit`;
  }
  return `${Number(totalHours.toFixed(1))} jam`;
}

export function formatRelativeTimeId(isoString, referenceNowMs) {
  if (!isoString) return '-';
  const targetMs = new Date(isoString).getTime();
  if (Number.isNaN(targetMs)) return '-';

  const nowMs = referenceNowMs || targetMs;
  const diffSeconds = Math.max(0, Math.floor((nowMs - targetMs) / 1000));

  if (diffSeconds < 60) return 'Baru saja';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} hari lalu`;

  return formatDateTimeId(isoString);
}

export function extractTicketNoFromText(text) {
  if (!text) return null;
  const match = String(text).match(/\b(CV[A-Z]*-\d+(?:-\d+)?)\b/);
  return match ? match[1] : null;
}

/**
 * Menerjemahkan error HTTP 409/422 dari apiFetch menjadi pesan bahasa Indonesia yang jelas.
 */
export function formatApiErrorMessage(err, fallback = 'Terjadi kesalahan saat memproses permintaan.') {
  if (!err) return fallback;

  if (err.status === 422) {
    if (Array.isArray(err.details) && err.details.length > 0) {
      const detailTexts = err.details.map(
        (d) => EXTRA_ISSUE_TRANSLATIONS[d.issue] || translateIssue(d.issue, d.issue)
      );
      return `Validasi gagal: ${detailTexts.join(', ')}`;
    }
    return err.message || 'Data yang dikirim tidak valid. Periksa kembali isian Anda.';
  }

  if (err.status === 409) {
    return err.message || 'Status aduan tidak sesuai untuk tindakan ini.';
  }

  return err.message || fallback;
}
