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
| 2026-12-16 | `public-dashboard.js` | 500 VUs (ramp-up 30s, tahan 60s, turun 15s) | 83.245 | - | `heatmap`: `2,89 ms` (`< 3000 ms`) / `summary`: `3,86 ms` (`< 1000 ms`) | `0,00%` (0 gagal) | *(lihat `hasil-public.json`)* | **Lolos** | Ubuntu WSL 2 (`localhost`); diuji pada data demo (bukan 10.000 titik) |
| 2026-12-16 | `api-read.js` | 100 VUs (1 menit) | 17.284 | `65,95 ms` | `< 300 ms` | `0,00%` (0 gagal) | *(lihat `hasil-api.json`)* | **Lolos** | Ubuntu WSL 2 (`localhost`); memenuhi `NFR-P-01` |

---

## 3. Hasil Audit Keamanan Dependensi (`npm audit`)

| Tanggal | Proyek | Perintah | Critical | High | Moderate | Low | Total | Tindak Lanjut |
|---|---|---|---:|---:|---:|---:|---:|---|
| 2026-12-16 | `backend` (sebelum upgrade `sharp`) | `cd ~/civicvoice/backend && npm audit` (`--omit=dev`) | 0 | 2 (2) | 20 (2) | 0 | 22 (4 runtime) | `sharp@0.33.5` (high), `zod` (high), `uuid`/`node-cron` (moderate), `glob`/`jest` (dev moderate). |
| 2026-12-16 | `backend` (sesudah `sharp@0.35.6`) | `cd ~/civicvoice/backend && npm audit` (`--omit=dev`) | 0 | 1 (1) | 20 (2) | 0 | 21 (3 runtime) | Seluruh CVE `sharp` hilang (`0.35.6` + validasi MIME & magic bytes JPEG/PNG, tolak HEIC/HEIF & SVG). Sisa runtime: `zod@3.25.76` (dimitigasi limit `1mb` + `.max()` Zod) & `node-cron@3.0.3` (`uuid` lokal saja); sisa dev: `glob` via `jest`. |
| 2026-12-16 | `frontend` | `cd ~/civicvoice/frontend && npm audit` | 1 | 0 | 7 | 0 | 8 | `cross-spawn` (critical khusus Windows) & `minimatch` via `@typescript-eslint/*` (devDependencies lint, bukan runtime browser). |

---

## 4. Hasil Uji Lighthouse per Halaman Frontend

> Mode: **Mobile (build produksi)** — Target SRS: **Accessibility >= 85** (`NFR-U-03`) dan **Responsif 360 px – 1920 px** (`NFR-U-02`).

| Tanggal | Halaman / Route | Mode Perangkat | Performance | Accessibility | Best Practices | SEO | Responsif 360px OK? | Catatan Perbaikan |
|---|---|---|---:|---:|---:|---:|---|---|
| 2026-12-16 | `/` (Beranda) | Mobile (build produksi) | - | 100 | - | - | *(belum dicatat)* | Kontras tautan "Lihat Dashboard Transparansi" (`bg-emerald-700`) diperbaiki -> Accessibility 100 |
| 2026-12-16 | `/aduan/baru` | Mobile (build produksi) | 88 | 100 | - | - | *(belum dicatat)* | Dynamic import `MapWrapper`/`MapPicker`, aset ikon Leaflet lokal, tinggi tetap cegah CLS (`0,14`), `browserslist` modern |
| *YYYY-MM-DD* | `/transparansi` | Mobile / Desktop | | | | | | |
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
