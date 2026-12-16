import http from 'k6/http';
import { check, sleep } from 'k6';

// Base URL diambil dari variabel lingkungan agar fleksibel di lingkungan lokal maupun staging
const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');

// Skenario pengunjung publik: naik bertahap ke 500 pengguna serentak (NFR-P-02 & NFR-P-03)
export const options = {
  stages: [
    { duration: '30s', target: 500 }, // Ramp-up 30 detik menuju 500 pengguna serentak
    { duration: '60s', target: 500 }, // Tahan beban puncak 500 pengguna selama 60 detik
    { duration: '15s', target: 0 },   // Ramp-down 15 detik hingga 0 pengguna
  ],
  thresholds: {
    // Tingkat kegagalan permintaan wajib di bawah 1% (NFR-P-02)
    http_req_failed: ['rate<0.01'],
    // Pemuatan heatmap p95 wajib di bawah 3000 ms (NFR-P-03)
    'http_req_duration{endpoint:heatmap}': ['p(95)<3000'],
    // Ringkasan dashboard publik p95 di bawah 1000 ms
    'http_req_duration{endpoint:summary}': ['p(95)<1000'],
  },
};

export function setup() {
  // Ambil ID kategori aktif secara dinamis untuk filter heatmap
  const fallbackCategoryId = __ENV.CATEGORY_ID || '1';
  const res = http.get(`${BASE_URL}/categories`);

  if (res.status === 200) {
    try {
      const body = res.json();
      if (body && Array.isArray(body.data) && body.data.length > 0) {
        return { categoryId: String(body.data[0].id) };
      }
    } catch (_) {
      // Gunakan fallback jika respons tidak berbentuk JSON valid
    }
  }

  return { categoryId: fallbackCategoryId };
}

export default function (data) {
  // 1. Ringkasan kinerja dashboard publik
  const summaryRes = http.get(`${BASE_URL}/public/summary`, {
    tags: { endpoint: 'summary' },
  });
  check(summaryRes, {
    'summary status 200': (r) => r.status === 200,
    'summary memuat totalComplaints': (r) => {
      try {
        return r.json('totalComplaints') !== undefined;
      } catch (_) {
        return false;
      }
    },
  });

  // 2. Heatmap tanpa filter kategori
  const heatmapAllRes = http.get(`${BASE_URL}/public/heatmap`, {
    tags: { endpoint: 'heatmap' },
  });
  check(heatmapAllRes, {
    'heatmap tanpa filter status 200': (r) => r.status === 200,
    'heatmap memuat cells': (r) => {
      try {
        return Array.isArray(r.json('cells'));
      } catch (_) {
        return false;
      }
    },
  });

  // 3. Heatmap dengan filter kategori
  const heatmapFilteredRes = http.get(
    `${BASE_URL}/public/heatmap?categoryId=${encodeURIComponent(data.categoryId)}`,
    {
      tags: { endpoint: 'heatmap' },
    }
  );
  check(heatmapFilteredRes, {
    'heatmap filter kategori status 200': (r) => r.status === 200,
  });

  // 4. Daftar aduan selesai di publik (maks 10 per halaman)
  const complaintsRes = http.get(`${BASE_URL}/public/complaints?limit=10`, {
    tags: { endpoint: 'complaints' },
  });
  check(complaintsRes, {
    'public complaints status 200': (r) => r.status === 200,
    'public complaints memuat array data': (r) => {
      try {
        return Array.isArray(r.json('data'));
      } catch (_) {
        return false;
      }
    },
  });

  // Jeda acak antar-iterasi 1 s.d. 3 detik (simulasi perilaku pengguna membaca dashboard)
  sleep(1 + Math.random() * 2);
}
