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
| 2026-12-16 | `public-dashboard.js` (data demo) | 500 VUs (ramp-up 30s, tahan 60s, turun 15s) | 83.245 | - | `heatmap`: `2,89 ms` (`< 3000 ms`) / `summary`: `3,86 ms` (`< 1000 ms`) | `0,00%` (0 gagal) | *(lihat `hasil-public.json`)* | **Lolos** | Ubuntu WSL 2 (`localhost`); diuji pada data demo (~60 aduan) |
| 2026-12-16 | `public-dashboard.js` (dataset 10.000 `LOAD-*`) | 500 VUs (ramp-up 30s, tahan 60s, turun 15s) | 54.533 | `1,58 s` | `heatmap`: **`738,86 ms`** (`< 3000 ms`, lolos `NFR-P-03`) / `summary`: `1,11 s` (threshold `1000 ms` terlampaui saat beban puncak transfer JSON heatmap `3,6 GB`) | `0,00%` (0 gagal) | `508,33 req/s` | **Sebagian** (`heatmap` & `error` lolos; `summary` > 1000 ms) | Ubuntu WSL 2 (port uji `3099`, `PUBLIC_RATE_LIMIT=100000`, `RATE_LIMIT_MAX=100000` sementara); total 10.072 baris (`9.551` publik, `5.255` sel heatmap) -> dibersihkan dengan `seed:load:clean` |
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
| - | `/lacak` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | BELUM DIUKUR | BELUM DIUKUR | BELUM DIUKUR | BELUM DIUKUR | *(belum dicatat)* | Belum dilakukan audit Lighthouse pada rute ini |
| - | `/skpd/tugas` | Mobile (production build, Chrome incognito, Lighthouse 13.6.0) | BELUM DIUKUR | BELUM DIUKUR | BELUM DIUKUR | BELUM DIUKUR | *(belum dicatat)* | Belum dilakukan audit Lighthouse pada rute ini |

---

## 5. Bukti Pengujian Tambahan (SQL Spasial & Uji Pengguna)

| Kebutuhan SRS | Pengujian | Tanggal | Hasil / Metrik | Bukti / Catatan |
|---|---|---|---|---|
| **NFR-P-04** | `EXPLAIN ANALYZE` join 72 aduan x `service_areas` memakai `ST_Covers` | 2026-12-16 | Indeks `idx_service_areas_geom` terpakai (`Index Scan`), Execution Time **`313,628 ms`**, Planning Time **`131,108 ms`** (eksekusi pertama), sekitar **`4,3 ms` per titik** | Belum mewakili kueri satu titik atau radius pada 10.000 titik |
| **NFR-P-04 (a)** | `EXPLAIN (ANALYZE, BUFFERS)` validasi `ST_Covers` terhadap `service_areas` (pada 10.072 aduan) | 2026-12-16 | **`5,044 ms`** (Planning `5,780 ms`) — **Memakai indeks GiST** (`Index Scan using idx_service_areas_geom`), **1 baris** (`shared hit=19`) | Memenuhi `< 100 ms` |
| **NFR-P-04 (b)** | `EXPLAIN (ANALYZE, BUFFERS)` agregasi heatmap publik (`ST_SnapToGrid 0.005`, 9.551 baris publik) | 2026-12-16 | **`31,630 ms`** (Planning `3,138 ms`) — `Seq Scan` + `HashAggregate` + `Sort` (**tidak pakai GiST**, wajar karena tanpa filter ruang/bbox), **5.255 sel grid** dari 9.551 baris (`shared hit=300`) | Memenuhi `< 3 detik` (`NFR-P-03`) |
| **NFR-P-04 (c)** | `EXPLAIN (ANALYZE, BUFFERS)` radius `ST_DWithin` 1.000 m pada `complaints` (10.072 baris) | 2026-12-16 | **`99,313 ms`** (Planning `19,001 ms`) — **Memakai indeks GiST** (`Bitmap Index Scan on idx_complaints_location` + `Bitmap Heap Scan`), **21 baris** (29 kandidat indeks; `shared hit=99`) | Memenuhi `< 100 ms` (`NFR-P-04`) |
| **NFR-U-01** | Uji pengguna pengiriman aduan (minimal 5 orang) | *YYYY-MM-DD* | *jumlah responden, rata-rata langkah & durasi* | |
