# Catatan Bukti Pengujian Akhir (Test Log) — CivicVoice

Dokumen ini mencatat bukti eksekusi pengujian otomatis (Jest, k6, `npm audit`) dan pengujian antarmuka (Lighthouse) proyek CivicVoice.

---

## 1. Ringkasan Eksekusi Pengujian Backend (Jest & Coverage)

| Tanggal | Perintah | Jumlah Suite | Jumlah Test | Lolos | Gagal | Cakupan Kode (Statements / Branches / Functions / Lines) | Catatan |
|---|---|---:|---:|---:|---:|---|---|
| 2026-12-16 | `npm test` | 12 | 105 | 105 | 0 | - | Seluruh suite termasuk `security.test.js` lolos (`19,979 s`) |
| 2026-12-16 | `npm run test:coverage` | 12 | 105 | 105 | 0 | `91,91%` / `68,55%` / `94,21%` / `92,42%` | All files melampaui target SRS `NFR-M-01` (`>= 60%`) |

---

## 2. Hasil Uji Beban (k6)

> **Catatan**: `RATE_LIMIT_MAX` dan `PUBLIC_RATE_LIMIT` dinaikkan sementara lewat variabel lingkungan **hanya selama pengujian beban berlangsung**, lalu dikembalikan ke nilai normal (`1000` dan `300`) setelah pengujian selesai.

| Tanggal | Skenario (`backend/tests/load/`) | Jumlah Pengguna (VUs) | Total Request | p95 Keseluruhan | p95 Khusus Target | Tingkat Error (`http_req_failed`) | RPS (`http_reqs`) | Status Threshold | Lingkungan Uji (CPU, RAM, OS/WSL) |
|---|---|---|---:|---|---|---|---|---|---|
| 2026-12-16 | `public-dashboard.js` (10.072 aduan: 72 demo + 10.000 `LOAD-`, sudah dihapus) | 500 VUs | 57.573 | `1,7 s` (maks `4,22 s`, didominasi endpoint daftar aduan publik) | `heatmap`: **`174,31 ms`** (`< 3000 ms`) / `summary`: **`364,98 ms`** (`< 1000 ms`) | `0,00%` | - | **Lolos** | Ubuntu WSL 2 (`localhost`); memenuhi `NFR-P-02` & `NFR-P-03`. Catatan: hasil k6 sebelumnya pada data 72 aduan (`p95 2,89 ms`) digantikan. |
| 2026-12-16 | `api-read.js` | 100 VUs (1 menit) | 17.284 | `65,95 ms` | `< 300 ms` | `0,00%` (0 gagal) | *(lihat `hasil-api.json`)* | **Lolos** | Ubuntu WSL 2 (`localhost`); memenuhi `NFR-P-01` |

---

## 3. Hasil Audit Keamanan Dependensi (`npm audit`)

| Tanggal | Proyek | Perintah | Critical | High | Moderate | Low | Total | Tindak Lanjut |
|---|---|---|---:|---:|---:|---:|---:|---|
| 2026-12-16 | `backend` (sebelum upgrade `sharp`) | `cd ~/civicvoice/backend && npm audit` (`--omit=dev`) | 0 | 2 (2) | 20 (2) | 0 | 22 (4 runtime) | `sharp@0.33.5` (high), `zod` (high), `uuid`/`node-cron` (moderate), `glob`/`jest` (dev moderate). |
| 2026-12-16 | `backend` (sesudah `sharp@0.35.6`) | `cd ~/civicvoice/backend && npm audit` (`--omit=dev`) | 0 | 1 (1) | 20 (2) | 0 | 21 (3 runtime) | Seluruh CVE `sharp` hilang (`0.35.6` + validasi MIME & magic bytes JPEG/PNG, tolak HEIC/HEIF & SVG). Sisa runtime: `zod@3.25.76` (dimitigasi limit `1mb` + `.max()` Zod) & `node-cron@3.0.3` (`uuid` lokal saja); sisa dev: `glob` via `jest`. |
| 2026-12-16 | `frontend` | `cd ~/civicvoice/frontend && npm audit` | 0 | 0 | 0 | 0 | 0 kerentanan (`found 0 vulnerabilities`) | Tidak ada kerentanan pada runtime maupun devDependencies frontend. |

---

## 4. Hasil Uji Lighthouse per Halaman Frontend

> Mode: **Mobile (production build, Chrome incognito, Lighthouse 13.6.0)** — Target SRS: **Accessibility >= 85** (`NFR-U-03`) dan **Responsif 360 px – 1920 px** (`NFR-U-02`).

| Tanggal | Halaman / Route | Mode Perangkat | Performance | Accessibility | Best Practices | SEO | Responsif 360px OK? | Catatan Perbaikan |
|---|---|---|---:|---:|---:|---:|---|---|
| 2026-12-16 | `/` (Beranda) | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 99 | 100 | 100 | 100 | *(belum dicatat)* | Kontras tautan "Lihat Dashboard Transparansi" (`bg-emerald-700`) diperbaiki -> A11y 100 |
| 2026-12-16 | `/login` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 96 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |
| 2026-12-16 | `/aduan/baru` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 88 | 100 | 100 | 100 | *(belum dicatat)* | Dynamic import `MapWrapper`/`MapPicker`, aset ikon Leaflet lokal, `browserslist` modern; CLS `0,14` akibat pergeseran footer (belum diperbaiki) |
| 2026-12-16 | `/transparansi` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 99 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |
| 2026-12-16 | `/operator/antrean` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 92 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |
| 2026-12-16 | `/admin/pengguna` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 93 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |
| 2026-12-16 | `/lacak` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 97 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |
| 2026-12-16 | `/skpd/tugas` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | 93 | 100 | 100 | 100 | *(belum dicatat)* | Lolos seluruh metrik inti |

> **Catatan Lighthouse**: Seluruh 8 halaman terukur dan **Accessibility 100** pada semuanya (`NFR-U-03` terpenuhi).

---

## 5. Bukti Pengujian Tambahan (SQL Spasial & Uji Pengguna)

| Kebutuhan SRS | Pengujian | Tanggal | Hasil / Metrik | Bukti / Catatan |
|---|---|---|---|---|
| **NFR-P-04** | `EXPLAIN ANALYZE` kueri radius 1 km (`ST_DWithin`) pada 10.072 aduan | 2026-12-16 | Memakai `Bitmap Index Scan` pada `idx_complaints_location`, Execution Time **`0,099 ms`** (eksekusi ketiga) / **`0,324 ms`** (pertama), **19 buffer** untuk **15 hasil** | Memenuhi `< 100 ms`. Catatan: `EXPLAIN ANALYZE` di WSL ini punya overhead (sekitar `200 ms` pada 72 aduan, sedangkan waktu klien `0,8 ms`). |
| **NFR-P-04 (validasi)** | `EXPLAIN ANALYZE` validasi satu titik `ST_Covers` terhadap `service_areas` | 2026-12-16 | **`16,0 ms`** (`Seq Scan` karena `service_areas` kecil) | Memenuhi `< 100 ms` (`NFR-P-04`) |
| **NFR-U-01** | Uji pengguna pengiriman aduan (minimal 5 orang) | *YYYY-MM-DD* | *jumlah responden, rata-rata langkah & durasi* | |
