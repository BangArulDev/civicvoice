import http from 'k6/http';
import { check, sleep } from 'k6';

// Base URL dan kredensial akun uji dibaca dari variabel lingkungan (tanpa hardcoded password)
const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');

// Skenario API baca terautentikasi: 100 pengguna serentak selama 60 detik (NFR-P-01)
export const options = {
  vus: 100,
  duration: '60s',
  thresholds: {
    // Waktu respons API baca p95 wajib di bawah 300 ms (NFR-P-01)
    http_req_duration: ['p(95)<300'],
    // Tingkat kegagalan permintaan wajib di bawah 1%
    http_req_failed: ['rate<0.01'],
  },
};

export function setup() {
  const email = __ENV.TEST_USER_EMAIL;
  const password = __ENV.TEST_USER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'Variabel lingkungan TEST_USER_EMAIL dan TEST_USER_PASSWORD wajib disetel sebelum menjalankan api-read.js'
    );
  }

  // Login satu kali di fase setup untuk memperoleh accessToken warga (berlaku 15 menit)
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'setup_login' },
    }
  );

  if (loginRes.status !== 200) {
    throw new Error(
      `Login setup gagal (status ${loginRes.status}): ${loginRes.body}`
    );
  }

  const accessToken = loginRes.json('accessToken');
  if (!accessToken) {
    throw new Error('Respons login setup tidak menyertakan accessToken');
  }

  return { accessToken };
}

export default function (data) {
  const authParams = {
    headers: {
      Authorization: `Bearer ${data.accessToken}`,
    },
  };

  // 1. Profil pengguna yang sedang login
  const meRes = http.get(`${BASE_URL}/auth/me`, {
    ...authParams,
    tags: { endpoint: 'auth_me' },
  });
  check(meRes, {
    'GET /auth/me status 200': (r) => r.status === 200,
    'GET /auth/me memuat id pengguna': (r) => Boolean(r.json('id')),
  });

  // 2. Daftar aduan milik warga
  const mineRes = http.get(`${BASE_URL}/complaints/mine`, {
    ...authParams,
    tags: { endpoint: 'complaints_mine' },
  });
  check(mineRes, {
    'GET /complaints/mine status 200': (r) => r.status === 200,
    'GET /complaints/mine memuat data array': (r) => Array.isArray(r.json('data')),
  });

  // 3. Daftar kategori aduan
  const categoriesRes = http.get(`${BASE_URL}/categories`, {
    tags: { endpoint: 'categories' },
  });
  check(categoriesRes, {
    'GET /categories status 200': (r) => r.status === 200,
    'GET /categories memuat data array': (r) => Array.isArray(r.json('data')),
  });

  // Jeda singkat 1 detik antar-iterasi agar simulasi beban baca stabil
  sleep(1);
}
