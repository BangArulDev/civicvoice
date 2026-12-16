# Catatan Bukti Pengujian Akhir (Test Log) — CivicVoice

Dokumen ini digunakan untuk mencatat bukti eksekusi seluruh pengujian otomatis (Jest, k6, `npm audit`) dan pengujian antarmuka (Lighthouse) sebelum presentasi/pengumpulan tugas.

---

## 1. Ringkasan Eksekusi Pengujian Backend (Jest & Coverage)

| Tanggal | Perintah | Jumlah Suite | Jumlah Test | Lolos | Gagal | Cakupan Kode (Statements / Branches / Functions / Lines) | Catatan |
|---|---|---:|---:|---:|---:|---|---|
| *YYYY-MM-DD* | `npm test` | | | | | - | |
| *YYYY-MM-DD* | `npm run test:coverage` | | | | | | Target SRS `NFR-M-01`: minimal 60% |

---

## 2. Hasil Uji Beban (k6)

> **Catatan**: Pastikan `PUBLIC_RATE_LIMIT=100000` dan `RATE_LIMIT_MAX=100000` hanya disetel sementara saat eksekusi k6, lalu dikembalikan setelah selesai.

| Tanggal | Skenario (`backend/tests/load/`) | Jumlah Pengguna (VUs) | Total Request | p95 Keseluruhan | p95 Khusus Target | Tingkat Error (`http_req_failed`) | RPS (`http_reqs`) | Status Threshold | Lingkungan Uji (CPU, RAM, OS/WSL) |
|---|---|---|---|---|---|---|---|---|---|
| *YYYY-MM-DD* | `public-dashboard.js` | 500 VUs | | | `heatmap`: / `summary`: | | | | |
| *YYYY-MM-DD* | `api-read.js` | 100 VUs | | | `< 300 ms` | | | | |

---

## 3. Hasil Audit Keamanan Dependensi (`npm audit`)

| Tanggal | Proyek | Perintah | Critical | High | Moderate | Low | Total | Tindak Lanjut |
|---|---|---|---:|---:|---:|---:|---:|---|
| *YYYY-MM-DD* | `backend` | `cd ~/civicvoice/backend && npm audit` | | | | | | |
| *YYYY-MM-DD* | `frontend` | `cd ~/civicvoice/frontend && npm audit` | | | | | | |

---

## 4. Hasil Uji Lighthouse per Halaman Frontend

> Target SRS: **Accessibility >= 85** (`NFR-U-03`) dan **Responsif 360 px – 1920 px** (`NFR-U-02`).

| Tanggal | Halaman / Route | Mode Perangkat | Performance | Accessibility | Best Practices | SEO | Responsif 360px OK? | Catatan Perbaikan |
|---|---|---|---|---:|---:|---:|---:|---|---|
| *YYYY-MM-DD* | `/` (Beranda) | Mobile / Desktop | | | | | | |
| *YYYY-MM-DD* | `/transparansi` | Mobile / Desktop | | | | | | |
| *YYYY-MM-DD* | `/aduan/baru` | Mobile / Desktop | | | | | | |
| *YYYY-MM-DD* | `/lacak` | Mobile / Desktop | | | | | | |
| *YYYY-MM-DD* | `/login` | Mobile / Desktop | | | | | | |
| *YYYY-MM-DD* | `/operator/antrean` | Desktop | | | | | | |
| *YYYY-MM-DD* | `/skpd/tugas` | Desktop | | | | | | |
| *YYYY-MM-DD* | `/admin/pengguna` | Desktop | | | | | | |

---

## 5. Bukti Pengujian Tambahan (SQL Spasial & Uji Pengguna)

| Kebutuhan SRS | Pengujian | Tanggal | Hasil / Metrik | Bukti / Catatan |
|---|---|---|---|---|
| **NFR-P-04** | `EXPLAIN ANALYZE` query radius/spasial (`ST_DWithin` / `ST_Covers`) | *YYYY-MM-DD* | *ms (pakai Index Scan GIST?)* | |
| **NFR-U-01** | Uji pengguna pengiriman aduan (minimal 5 orang) | *YYYY-MM-DD* | *jumlah responden, rata-rata langkah & durasi* | |
