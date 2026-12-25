/**
 * Klasifikasi kategori aduan berbasis kata kunci (FR-M2-01).
 * Berisi fungsi murni (tanpa akses database) agar mudah diuji dan dijelaskan.
 */

// Kunci objek HARUS sama dengan nama kategori di tabel categories (lihat db/seeds/seed.js)
const CATEGORY_KEYWORDS = {
  'Jalan Rusak': [
    'jalan rusak',
    'jalan hancur',
    'jembatan rusak',
    'lubang',
    'berlubang',
    'aspal',
    'amblas',
    'retak',
    'bergelombang',
    'paving',
  ],
  'Sampah Menumpuk': ['sampah', 'limbah', 'tps', 'bau busuk'],
  'Lampu Penerangan Mati': ['lampu', 'penerangan', 'pju', 'lpju', 'padam', 'gelap'],
  'Ketertiban/Parkir Liar': [
    'parkir',
    'pkl',
    'pedagang kaki lima',
    'lapak',
    'spanduk',
    'baliho',
    'keributan',
  ],
};

const TITLE_WEIGHT = 2; // Judul biasanya memuat inti masalah
const DESCRIPTION_WEIGHT = 1;
const MIN_SCORE = 3; // Satu kata di judul saja (skor 2) belum cukup untuk mengganti kategori

// Huruf kecil, tanda baca menjadi spasi, lalu diapit spasi supaya cocok per kata utuh
function normalizeText(text) {
  return ` ${String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

function countKeywords(normalizedText, keywords) {
  return keywords.filter((keyword) => normalizedText.includes(` ${keyword} `)).length;
}

function calculateScores(title, description) {
  const normalizedTitle = normalizeText(title);
  const normalizedDescription = normalizeText(description);

  return Object.entries(CATEGORY_KEYWORDS).map(([name, keywords]) => ({
    name,
    score:
      countKeywords(normalizedTitle, keywords) * TITLE_WEIGHT +
      countKeywords(normalizedDescription, keywords) * DESCRIPTION_WEIGHT,
  }));
}

/**
 * Menentukan nama kategori dari pilihan warga dan kata kunci pada judul serta kronologi.
 * Pilihan warga dipertahankan kecuali teksnya jelas menunjuk ke kategori lain.
 */
function classifyCategoryName({ selectedName, title, description }) {
  // Kategori di luar kamus (misalnya kategori baru) tidak dapat dinilai
  if (!Object.hasOwn(CATEGORY_KEYWORDS, selectedName)) return selectedName;

  const scores = calculateScores(title, description);

  // Ada kata kunci yang mendukung pilihan warga: percayai pilihan warga
  const selected = scores.find((item) => item.name === selectedName);
  if (selected.score > 0) return selectedName;

  const [best, second] = scores.sort((a, b) => b.score - a.score);
  const isClear = best.score >= MIN_SCORE && best.score > second.score;

  return isClear ? best.name : selectedName;
}

module.exports = { CATEGORY_KEYWORDS, classifyCategoryName };
