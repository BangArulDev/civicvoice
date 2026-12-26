# Ringkasan Requirements Traceability Matrix (RTM) — CivicVoice

Dokumen ini merangkum pemetaan seluruh **55 kebutuhan** pada `docs/Software Requirements Specification (SRS).docx` (**33 Kebutuhan Fungsional** dan **22 Kebutuhan Non-Fungsional**) berdasarkan berkas rinci [rtm.csv](file:///wsl.localhost/Ubuntu/home/amrul/civicvoice/docs/rtm.csv) *(diperbarui dengan bukti pengujian tanggal 16 Desember 2026, serta `FR-M1-03` dan `FR-M2-01` tanggal 25 Desember 2026)*.

---

## 1. Rekapitulasi Jumlah Kebutuhan per Status

| Status | Jumlah | Persentase | Keterangan |
|---|---:|---:|---|
| **Terpenuhi** | 47 | 85,5% | Diimplementasikan dan telah terverifikasi lewat uji otomatis / coverage Jest / k6 / `EXPLAIN ANALYZE` / Lighthouse / inspeksi |
| **Sebagian** | 4 | 7,3% | Fitur/mekanisme utama berjalan, tetapi ada sub-kriteria atau bukti pengukuran yang belum selesai |
| **Belum** | 4 | 7,3% | Fitur opsional belum dibuat atau pengujian manual/lapangan belum selesai dilakukan |
| **Total** | **55** | **100,0%** | **33 FR + 22 NFR** |

---

## 2. Rekapitulasi per Modul / Kategori Kebutuhan

| Modul / Kategori | Total | Terpenuhi | Sebagian | Belum | Rincian Status Non-Terpenuhi |
|---|---:|---:|---:|---:|---|
| **FR-A** (Autentikasi & Otorisasi) | 5 | 5 | 0 | 0 | — |
| **FR-M1** (Geo-Tagged Citizen Complaint) | 8 | 7 | 0 | 1 | `FR-M1-08` (Belum) |
| **FR-M2** (Smart Triage & Disposisi SKPD) | 7 | 6 | 1 | 0 | `FR-M2-05` (Sebagian) |
| **FR-M3** (SLA & Progres Penanganan) | 7 | 6 | 0 | 1 | `FR-M3-07` (Belum) |
| **FR-M4** (Transparansi Publik & Heatmap) | 6 | 6 | 0 | 0 | — |
| **NFR-F** (Functionality) | 2 | 1 | 1 | 0 | `NFR-F-01` (Sebagian) |
| **NFR-U** (Usability) | 3 | 1 | 1 | 1 | `NFR-U-01` (Belum), `NFR-U-02` (Sebagian) |
| **NFR-R** (Reliability) | 3 | 2 | 0 | 1 | `NFR-R-01` (Belum) |
| **NFR-P** (Performance) | 4 | 4 | 0 | 0 | — |
| **NFR-S** (Security) | 5 | 4 | 1 | 0 | `NFR-S-05` (Sebagian) |
| **NFR-M** (Supportability) | 3 | 3 | 0 | 0 | — |
| **NFR-+** (Batasan Lingkungan & Lisensi) | 2 | 2 | 0 | 0 | — |
| **Total** | **55** | **47** | **4** | **4** | — |

---

## 3. Daftar Kebutuhan yang Belum Terpenuhi Penuh (Sebagian & Belum)

### A. Kebutuhan Fungsional

1. **`FR-M2-05` (Penting — Sebagian)**: *Penentuan tingkat prioritas otomatis dari kategori & kepadatan aduan area sekitar*.
   - **Kondisi saat ini**: Operator dapat menetapkan prioritas `1/2/3` saat triase (`PATCH /triage/:id/verify`), tetapi nilai awal saat aduan dibuat masih default `1` dan belum dihitung otomatis memakai query radius jumlah laporan sekitar.
2. **`FR-M1-08` (Opsional — Belum)**: *Deteksi aduan duplikat berdasarkan kedekatan lokasi & kategori serta fitur dukungan*.
   - **Kondisi saat ini**: Belum diimplementasikan (termasuk skema database/endpoint dukungan).
3. **`FR-M3-07` (Opsional — Belum)**: *Penilaian kepuasan warga setelah aduan selesai*.
   - **Kondisi saat ini**: Belum diimplementasikan di database, API, maupun antarmuka frontend.

### B. Kebutuhan Non-Fungsional

4. **`NFR-F-01` (Wajib — Sebagian)**: Seluruh kebutuhan fungsional Wajib sudah terpenuhi. Yang tersisa adalah kebutuhan non-fungsional Wajib: `NFR-U-01`, `NFR-U-02`, `NFR-R-01`, dan `NFR-S-05`.
5. **`NFR-U-02` (Wajib — Sebagian)** dan **`NFR-U-01` (Wajib — Belum)**:
   - Audit **Lighthouse mode Mobile (build produksi)** tanggal 16 Desember 2026 telah mengukur seluruh 8 halaman dan mencatat **Accessibility 100** pada semuanya (`NFR-U-03` terpenuhi), namun verifikasi manual lintas viewport 360–1920 px belum dicatat (`NFR-U-02`) dan uji pengguna minimal 5 orang belum dilakukan (`NFR-U-01`).
6. **`NFR-S-05` (Wajib — Sebagian)**: Header keamanan HSTS sudah aktif, namun terminasi TLS/HTTPS di reverse proxy produksi belum dikonfigurasi karena pengembangan masih berjalan di HTTP lokal WSL.
7. **`NFR-R-01` (Wajib — Belum)**: Pemantauan uptime 99% selama periode demo belum dilakukan.

---

## 4. Saran Prioritas Perbaikan Sebelum Pengumpulan / Demo

1. **Prioritas 1 — Lengkapi Bukti Pengujian yang Tinggal Dijalankan (Tanpa Ubah Fitur Besar)**:
   - Catat verifikasi manual responsif viewport `360 px`–`1920 px` pada `TEST-LOG.md` untuk menutup `NFR-U-02`.
   - Lakukan uji pengguna singkat terhadap minimal 5 responden untuk menutup `NFR-U-01`.
2. **Prioritas 2 — Kebutuhan Wajib di Sisi Deployment**:
   - **`NFR-S-05`**: Siapkan konfigurasi `nginx` HTTPS reverse proxy untuk lingkungan deployment.
   - **`NFR-R-01`**: Pantau `GET /health` selama periode demo dan catat persentase uptime.
3. **Prioritas 3 — Kebutuhan Penting & Opsional (Bila Waktu Tersisa)**:
   - **`FR-M2-05`**: Hitung prioritas awal otomatis saat pembuatan aduan menggunakan `ST_DWithin` untuk jumlah laporan serupa dalam radius tertentu.
   - **`FR-M1-08` & `FR-M3-07`**: Berstatus **Opsional (O)** di SRS, sehingga dapat dikerjakan paling akhir atau dicatat sebagai pengembangan lanjutan setelah masa capstone.
