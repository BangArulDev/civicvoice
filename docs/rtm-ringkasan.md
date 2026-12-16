# Ringkasan Requirements Traceability Matrix (RTM) — CivicVoice

Dokumen ini merangkum pemetaan seluruh **55 kebutuhan** pada `docs/Software Requirements Specification (SRS).docx` (**33 Kebutuhan Fungsional** dan **22 Kebutuhan Non-Fungsional**) berdasarkan berkas rinci [rtm.csv](file:///wsl.localhost/Ubuntu/home/amrul/civicvoice/docs/rtm.csv).

---

## 1. Rekapitulasi Jumlah Kebutuhan per Status

| Status | Jumlah | Persentase | Keterangan |
|---|---:|---:|---|
| **Terpenuhi** | 40 | 72,7% | Diimplementasikan dan telah terverifikasi lewat uji otomatis / k6 / inspeksi |
| **Sebagian** | 10 | 18,2% | Fitur/mekanisme utama berjalan, tetapi ada sub-kriteria atau bukti pengukuran yang belum selesai |
| **Belum** | 5 | 9,1% | Fitur opsional belum dibuat atau pengujian manual/lapangan belum dijalankan |
| **Total** | **55** | **100,0%** | **33 FR + 22 NFR** |

---

## 2. Rekapitulasi per Modul / Kategori Kebutuhan

| Modul / Kategori | Total | Terpenuhi | Sebagian | Belum | Rincian Status Non-Terpenuhi |
|---|---:|---:|---:|---:|---|
| **FR-A** (Autentikasi & Otorisasi) | 5 | 5 | 0 | 0 | — |
| **FR-M1** (Geo-Tagged Citizen Complaint) | 8 | 6 | 1 | 1 | `FR-M1-03` (Sebagian), `FR-M1-08` (Belum) |
| **FR-M2** (Smart Triage & Disposisi SKPD) | 7 | 5 | 2 | 0 | `FR-M2-01` (Sebagian), `FR-M2-05` (Sebagian) |
| **FR-M3** (SLA & Progres Penanganan) | 7 | 6 | 0 | 1 | `FR-M3-07` (Belum) |
| **FR-M4** (Transparansi Publik & Heatmap) | 6 | 6 | 0 | 0 | — |
| **NFR-F** (Functionality) | 2 | 1 | 1 | 0 | `NFR-F-01` (Sebagian) |
| **NFR-U** (Usability) | 3 | 0 | 1 | 2 | `NFR-U-01` (Belum), `NFR-U-02` (Sebagian), `NFR-U-03` (Belum) |
| **NFR-R** (Reliability) | 3 | 2 | 0 | 1 | `NFR-R-01` (Belum) |
| **NFR-P** (Performance) | 4 | 1 | 3 | 0 | `NFR-P-01` (Sebagian), `NFR-P-03` (Sebagian), `NFR-P-04` (Sebagian) |
| **NFR-S** (Security) | 5 | 4 | 1 | 0 | `NFR-S-05` (Sebagian) |
| **NFR-M** (Supportability) | 3 | 2 | 1 | 0 | `NFR-M-01` (Sebagian) |
| **NFR-+** (Batasan Lingkungan & Lisensi) | 2 | 2 | 0 | 0 | — |
| **Total** | **55** | **40** | **10** | **5** | — |

---

## 3. Daftar Kebutuhan yang Belum Terpenuhi Penuh (Sebagian & Belum)

### A. Kebutuhan Fungsional

1. **`FR-M1-03` (Wajib — Sebagian)**: *Validasi konsistensi metadata GPS EXIF foto*.
   - **Kondisi saat ini**: Validasi batas poligon Kabupaten Grobogan (`ST_Covers`) dan akurasi GPS (`<= 100 m`) sudah berjalan dan lulus uji. Namun, belum ada pengecekan perbandingan koordinat GPS di metadata EXIF foto terhadap koordinat form sebelum Sharp menghapus metadata EXIF.
2. **`FR-M2-01` (Wajib — Sebagian)**: *Pengelompokan kategori otomatis berbasis kata kunci*.
   - **Kondisi saat ini**: Sistem sudah memetakan aduan ke SKPD berdasarkan kategori yang dipilih pelapor (`category_skpd`), tetapi belum ada deteksi atau koreksi otomatis kategori berdasarkan kata kunci pada judul/deskripsi kronologi.
3. **`FR-M2-05` (Penting — Sebagian)**: *Penentuan tingkat prioritas otomatis dari kategori & kepadatan aduan area sekitar*.
   - **Kondisi saat ini**: Operator dapat menetapkan prioritas `1/2/3` saat triase (`PATCH /triage/:id/verify`), tetapi nilai awal saat aduan dibuat masih default `1` dan belum dihitung otomatis memakai query radius jumlah laporan sekitar.
4. **`FR-M1-08` (Opsional — Belum)**: *Deteksi aduan duplikat berdasarkan kedekatan lokasi & kategori serta fitur dukungan*.
   - **Kondisi saat ini**: Belum diimplementasikan (termasuk skema database/endpoint dukungan).
5. **`FR-M3-07` (Opsional — Belum)**: *Penilaian kepuasan warga setelah aduan selesai*.
   - **Kondisi saat ini**: Belum diimplementasikan di database, API, maupun antarmuka frontend.

### B. Kebutuhan Non-Fungsional

6. **`NFR-F-01` (Wajib — Sebagian)**: Bergantung pada kelengkapan 100% item Wajib (khususnya aspek EXIF pada `FR-M1-03` dan kata kunci otomatis pada `FR-M2-01`).
7. **`NFR-P-01` (Wajib — Sebagian)**: Skrip `backend/tests/load/api-read.js` sudah siap (`p95 < 300 ms`), namun eksekusi terakhir gagal di `setup()` karena masih memakai placeholder password; perlu dijalankan ulang dengan `SEED_USER_PASSWORD` asli.
8. **`NFR-P-03` (Wajib — Sebagian)**: Heatmap sudah terbukti `p(95) = 5.86 ms` pada ~60 data seed demo (`public-dashboard.js`), tetapi belum dibuktikan memakai dataset skala `10.000` titik aduan.
9. **`NFR-P-04` (Wajib — Sebagian)**: Indeks GIST sudah terpasang di migrasi (`003_service_areas.sql` & `004_complaints.sql`), tetapi bukti eksekusi `EXPLAIN ANALYZE` (`< 100 ms`) pada query spasial belum dicatat.
10. **`NFR-M-01` (Wajib — Sebagian)**: Arsitektur modular sudah sesuai, tetapi laporan cakupan unit/integration test (`npm run test:coverage` minimal 60%) belum dijalankan ulang dan dicatat di `TEST-LOG.md`.
11. **`NFR-U-02` (Wajib — Sebagian)**, **`NFR-U-03` (Wajib — Belum)**, **`NFR-U-01` (Wajib — Belum)**: Pengujian Lighthouse (Accessibility `>= 85`), verifikasi manual viewport 360–1920 px, dan uji pengguna minimal 5 orang belum dijalankan dan dicatat.
12. **`NFR-S-05` (Wajib — Sebagian)**: Header keamanan HSTS sudah aktif, namun terminasi TLS/HTTPS di reverse proxy produksi belum dikonfigurasi karena pengembangan masih berjalan di HTTP lokal WSL.
13. **`NFR-R-01` (Wajib — Belum)**: Pemantauan uptime 99% selama periode demo belum dilakukan.

---

## 4. Saran Prioritas Perbaikan Sebelum Pengumpulan / Demo

1. **Prioritas 1 — Lengkapi Bukti Pengujian yang Tinggal Dijalankan (Cepat, Tanpa Ubah Fitur Besar)**:
   - Jalankan ulang `backend/tests/security.test.js` (memastikan 17/17 lolos setelah perbaikan CORS) dan `npm run test:coverage` untuk memverifikasi `NFR-M-01` (`>= 60%`), lalu catat ke `backend/tests/TEST-LOG.md`.
   - Jalankan ulang `backend/tests/load/api-read.js` dengan `SEED_USER_PASSWORD` asli untuk menutup `NFR-P-01`.
   - Jalankan `EXPLAIN ANALYZE` query geospasial di `psql` (`ST_Covers` / `ST_DWithin` dengan dataset 10.000 titik uji sementara) untuk menutup `NFR-P-03` dan `NFR-P-04`.
   - Jalankan audit **Lighthouse** di Chrome pada halaman utama, `/aduan/baru`, `/lacak`, dan `/transparansi` serta uji responsivitas 360 px untuk menutup `NFR-U-02` dan `NFR-U-03`.
   - Lakukan uji pengguna singkat terhadap minimal 5 responden untuk menutup `NFR-U-01`.
2. **Prioritas 2 — Celah Kebutuhan Wajib yang Belum Lengkap**:
   - **`FR-M1-03` (EXIF GPS)**: Tambahkan pembacaan tag GPS EXIF ringan (mis. `exif-parser` / parsing JPEG APP1) sebelum re-encode Sharp agar sistem memberi tanda atau menolak bila selisih jarak koordinat foto EXIF dan GPS perangkat terlalu jauh (bila EXIF tersedia).
   - **`FR-M2-01` (Kata Kunci Triase)**: Tambahkan kamus kata kunci sederhana di `triage/service.js` untuk menyarankan kategori/prioritas awal dari judul & kronologi aduan.
3. **Prioritas 3 — Kebutuhan Penting & Opsional (Bila Waktu Tersisa)**:
   - **`FR-M2-05`**: Hitung prioritas awal otomatis saat pembuatan aduan menggunakan `ST_DWithin` untuk jumlah laporan serupa dalam radius tertentu.
   - **`NFR-S-05`**: Siapkan contoh konfigurasi `nginx` HTTPS reverse proxy untuk dokumentasi deployment.
   - **`FR-M1-08` & `FR-M3-07`**: Berstatus **Opsional (O)** di SRS, sehingga dapat dikerjakan paling akhir atau dicatat sebagai pengembangan lanjutan setelah masa capstone.
