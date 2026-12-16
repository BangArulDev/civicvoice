# Laporan Uji Keamanan Dasar — CivicVoice (Langkah 13B)

Pemetaan kategori memakai nama kategori OWASP Top 10 tanpa nomor, agar tidak bergantung pada edisi (2021 atau 2025).

Dokumen ini memetakan seluruh skenario pengujian keamanan otomatis (`backend/tests/security.test.js`), temuan perbaikan, serta hasil `npm audit` terhadap kebutuhan **SRS** (`NFR-S-01` s.d. `NFR-S-05`, `FR-M1-03`, `FR-M1-07`, `FR-A-03`, `FR-A-04`, `NFR-R-03`) dan kategori **OWASP Top 10**.

---

## 1. Pemetaan Pengujian ke Kebutuhan SRS & OWASP Top 10

| No | Skenario Pengujian (`security.test.js`) | Kebutuhan SRS | Kategori OWASP Top 10 | Hasil Pengujian | Temuan & Perbaikan |
|---|---|---|---|---|---|
| 1 | **SQL Injection** pada login (`email`, `password`), pencarian admin (`?q=`), filter query publik (`categoryId`, `skpdId`, `status`, `from`, `to`), dan path parameter tiket (`/complaints/track/:ticketNo`) menggunakan payload klasik (`' OR '1'='1`, `'; DROP TABLE users;--`, `UNION SELECT`) | `NFR-S-03`, `NFR-R-03` | **Injection** | **Lolos** | Seluruh query memakai parameter terikat PostgreSQL (`$1`, `$2`, ...), pencarian `ILIKE` pada `admin/repository.js` meng-escape wildcard `%`/`_`/`\`, dan seluruh input divalidasi dengan Zod. Tabel `users` dan `complaints` tetap utuh. |
| 2 | **XSS Tersimpan (Stored XSS)** dengan judul dan kronologi berisi `<script>alert(1)</script>` serta atribut `onerror`/`onload`; pemeriksaan `Content-Type` di seluruh endpoint dan sink DOM di frontend | `NFR-S-03` | **Injection** | **Lolos** | Backend mengembalikan JSON (`application/json`) dan CSV (`text/csv` dengan proteksi formula injection pada `publicPolicy.js`), tidak ada endpoint HTML, header `X-Content-Type-Options: nosniff` aktif, dan frontend React tidak menggunakan `dangerouslySetInnerHTML`, `innerHTML`, atau `eval`. |
| 3 | **Otorisasi: IDOR & Eskalasi Hak** (Warga A tidak bisa membaca/mengubah aduan & notifikasi Warga B; Warga ditolak `403` di endpoint Operator, SKPD, SLA, & Admin; Petugas SKPD 2 ditolak `403` pada aduan SKPD 1) | `FR-A-03`, `NFR-S-01` | **Broken Access Control** | **Lolos** | Middleware `authorize(...)` memblokir peran tidak sah (`403`), `complaint/service.js` memeriksa kepemilikan `reporter_id`, `triage/service.js` & `sla/service.js` memeriksa `activeDisposition.skpd_id === currentUser.skpdId`, dan `notifier/repository.js` membatasi `WHERE id = $1 AND user_id = $2`. |
| 4 | **Keamanan Token JWT** (token palsu, token kedaluwarsa, token `alg: none`, dan masa berlaku access token `<= 15 menit`) | `NFR-S-01`, `FR-A-02` | **Authentication Failures** | **Lolos** | `authenticate.js` dan `optionalAuth.js` memakai `jwt.verify` (`jsonwebtoken` v9 menolak `alg: none` dan tanda tangan palsu), masa berlaku access token `<= 900` detik (15 menit), dan status `is_active = TRUE` diperiksa ke DB. |
| 5 | **Brute Force & Pembatasan Laju (Rate Limiting)** pada `POST /api/v1/auth/login` (`max: 10` per 15 menit -> `429`) dan `POST /api/v1/complaints` (`max: 5` per jam -> `429`) | `NFR-S-04` | **Authentication Failures**; **Insecure Design** | **Lolos** | Pengujian `jest.isolateModules` dengan `NODE_ENV=production` mengonfirmasi percobaan login salah ke-11 dan aduan ke-6 mengembalikan `429 TOO_MANY_REQUESTS`. |
| 6 | **Upload Berbahaya & Path Traversal**: berkas `.php`/`.html` ber-ekstensi `.jpg` (termasuk magic bytes JPEG palsu), berkas SVG, berkas HEIC/HEIF (termasuk spoofing MIME), berkas `> 5 MB`, nama berkas `../../../evil.png`, URL traversal `/uploads/../../package.json` & `/uploads/%2e%2e%2fpackage.json`, dan verifikasi non-executable | `FR-M1-07`, `NFR-S-03`, `NFR-R-03` | **Insecure Design**; **Software or Data Integrity Failures** | **Temuan & Diperbaiki (Lolos)** | **Temuan**: Sebelumnya `complaint/service.js` dan `sla/service.js` hanya mengecek header magic bytes sebelum transaksi DB, sehingga berkas polyglot bermagic-bytes palsu memicu error `500` dari `sharp`.<br>**Perbaikan**: Dibuat `backend/src/common/imageValidator.js` (`validateAndProcessImage`) untuk memvalidasi tipe MIME (`image/jpeg`, `image/jpg`, `image/png`), magic bytes, metadata format (`jpeg`/`png`), dan dekode penuh `sharp@0.35.6` sebelum transaksi DB sehingga HEIC/HEIF, SVG, dan polyglot ditolak `422 VALIDATION_ERROR`. Nama berkas asli diganti UUID `.jpg` tanpa izin eksekusi (`mode & 0o111 === 0`). |
| 7 | **Kebocoran Data Sensitif**: respons error (termasuk `500` tak terduga) bebas stack trace/detail SQL; respons publik & tracking bebas `reporter_id`, `email`, kolom terenkripsi; `password_hash` tidak pernah tampil di respons | `NFR-S-02`, `NFR-R-03`, `FR-M4-04` | **Broken Access Control**; **Cryptographic Failures**; **Security Misconfiguration** | **Lolos** | `errorHandler.js` hanya mencatat error tak terduga di log server dan mengembalikan `{ error: { code, message, details: [] } }`. Endpoint publik, tracking, auth, dan admin memformat DTO secara eksplisit tanpa kolom sensitif. |
| 8 | **Header Keamanan (Helmet) & Kebijakan CORS** (penolakan origin tidak terdaftar dan hadirnya `nosniff`, `SAMEORIGIN`, `CSP`, `HSTS`, tanpa `X-Powered-By`) | `NFR-S-05` | **Security Misconfiguration** | **Temuan & Diperbaiki (Lolos)** | **Temuan**: Pada pengujian awal `security.test.js`, saat `CORS_ORIGIN` hanya berisi satu string (`http://localhost:3001`), `app.js` mengirimnya sebagai string ke middleware `cors`, yang oleh paket `cors` membuat header `Access-Control-Allow-Origin: http://localhost:3001` selalu dipancarkan meskipun `Origin` permintaan berasal dari domain asing.<br>**Perbaikan**: Di `backend/src/app.js`, `allowedCorsOrigins` selalu dikirim sebagai **array** sehingga paket `cors` memverifikasi `Origin` dan tidak memancarkan header `Access-Control-Allow-Origin` untuk origin yang tidak terdaftar (terverifikasi lolos pada `security.test.js`).<br>**Catatan NFR-S-05**: Header HSTS sudah dikirim oleh Helmet, sedangkan terminasi TLS/HTTPS di lingkungan deployment wajib dipasang di *reverse proxy* (Nginx/Caddy) dengan `CORS_ORIGIN` dan `NEXT_PUBLIC_API_URL` berawalan `https://`. |
| 9 | **Penyimpanan Kredensial & Enkripsi Database**: verifikasi langsung DB bahwa `users.password_hash` memakai bcrypt (`cost 12`) dan `complaints.reporter_identity_enc` memakai AES-256-GCM sehingga tidak terbaca tanpa kunci | `FR-A-04`, `FR-M1-05`, `NFR-S-02` | **Cryptographic Failures** | **Lolos** | `users.password_hash` memakai `bcryptjs` cost 12 (`$2a$12$`/`$2b$12$`) dan `complaints.reporter_identity_enc` memakai `aes-256-gcm` dengan IV 12 byte + Auth Tag 16 byte (gagal didekripsi dengan kunci salah). |
| 10 | **Validasi Geotagging Anti-Manipulasi** (titik di luar Kabupaten Grobogan dan akurasi GPS `> 100 m` ditolak `422`) | `FR-M1-03`, `NFR-F-02` | **Insecure Design** | **Lolos** | Tercakup dan lolos di `tests/complaint.test.js` dan `tests/boundary.test.js` (`ST_Covers` PostGIS + batas `accuracyM <= 100`). |

---

## 2. Ringkasan Perbaikan Celah pada Langkah 13B

1. **Validasi Isi Berkas Gambar (`backend/src/common/imageValidator.js`, `complaint/service.js`, `sla/service.js`)**:
   - Mencegah berkas berbahaya/korup dengan magic bytes JPEG/PNG palsu menyebabkan error `500` di tengah transaksi database; kini divalidasi (MIME, magic bytes, metadata) dan dikonversi ulang dengan `sharp` sebelum transaksi dimulai dan ditolak seragam `422 VALIDATION_ERROR`.
2. **Validasi Ketat Origin CORS (`backend/src/app.js`)**:
   - Mengubah opsi `origin` pada `cors(...)` agar selalu berupa *array* (`allowedCorsOrigins`) meskipun `CORS_ORIGIN` hanya berisi satu URL, sehingga origin yang tidak terdaftar tidak menerima header `Access-Control-Allow-Origin`.

---

## 3. Penanganan Temuan `npm audit` (16 Desember 2026)

### A. Perbandingan Sebelum & Sesudah Penanganan di Backend

| Pemeriksaan | Sebelum (`sharp@0.33.5`) | Sesudah (`sharp@0.35.6`) | Rincian Status |
|---|---|---|---|
| **Total (`npm audit`)** | **22 kerentanan** (`20 moderate`, `2 high`) *(setelah pembersihan `cross-spawn`/`minimatch` dari laporan awal 25)* | **21 kerentanan** (`20 moderate`, `1 high`) | Seluruh CVE `sharp` (`libvips`, `libheif`, `librsvg`) **hilang 100%** setelah upgrade ke `sharp@0.35.6`. |
| **Runtime (`npm audit --omit=dev`)** | **4 kerentanan** (`2 moderate`, `2 high`) | **3 kerentanan** (`2 moderate`, `1 high`) | Tersisa hanya `zod <4.6.6` (`1 high`) dan `uuid <11.1.1` via `node-cron` (`2 moderate` pada pohon `uuid`/`node-cron`). |
| **Dev (`devDependencies` saja)** | **18 entri `moderate`** | **18 entri `moderate`** | Seluruhnya berasal dari `glob <=14.0.5` di pohon `jest` (hanya dipakai saat testing lokal, tidak masuk runtime produksi). |

### B. Penilaian Risiko Diterima & Mitigasi (`zod` dan `node-cron`)

| Paket | Versi Terpasang | Patch di Seri Mayor Sama? | Risiko & Keputusan | Mitigasi Teknis yang Diterapkan |
|---|---|---|---|---|
| `sharp` | **`0.35.6`** *(diperbarui dari `0.33.5`)* | — (selesai diperbarui) | **Selesai** (12 suite / 105 test lolos) | Validasi ketat di `imageValidator.js` + `complaint/routes.js` + `sla/routes.js`: hanya menerima MIME (`image/jpeg`, `image/jpg`, `image/png`) dan magic bytes JPEG/PNG sesuai kontrak `docs/openapi.yaml` & `FR-M1-07`, serta menolak HEIC/HEIF dan SVG (`422`). |
| `zod` | **`3.25.76`** | **Tidak ada** (`3.25.76` sudah versi terakhir di seri `3.x`; perbaikan `GHSA-mrhx-c7xc-m3w5` hanya ada di `4.6.6+`) | **Risiko diterima** (tidak naik ke v4 untuk menjaga kompatibilitas) | 1. Batas payload `express.json` dan `express.urlencoded` diturunkan dari `10mb` menjadi **`1mb`** (`backend/src/app.js`).<br>2. Batas Multer ditambah `fields: 20` & `fieldSize: 256 KB` (`complaint/routes.js`) serta `fields: 10` & `fieldSize: 64 KB` (`sla/routes.js`).<br>3. Tidak ada skema `z.array(...)` tanpa batas dari input pengguna; `.max()` ditambahkan pada `email` (255), `password` (128), `refreshToken` (512), dan `description` (5000). |
| `node-cron` (`uuid`) | **`3.0.3`** | **Tidak ada** (`3.0.3` sudah versi terakhir di seri `3.x`; perbaikan `uuid` hanya ada di `node-cron@4.6.0`) | **Risiko diterima** (tidak naik ke v4) | Kerentanan `uuid` (`GHSA-w5hq-g745-h8pq`: `v3/v5/v6` dengan parameter `buf`) hanya dipakai internal oleh `node-cron` untuk penamaan job lokal tanpa memproses buffer dari input eksternal/jaringan. |

### C. Ringkasan Frontend (`npm audit`)

| Proyek | Perintah | Total Kerentanan | Keluaran Perintah & Keterangan |
|---|---|---|---|
| **Frontend** (`~/civicvoice/frontend`) | `cd ~/civicvoice/frontend && npm audit` | **0 kerentanan** (`0 critical`, `0 high`, `0 moderate`, `0 low`) | Keluaran aktual: `found 0 vulnerabilities`. Tidak ada kerentanan pada dependensi runtime maupun *devDependencies* frontend. |

---

## 4. Perintah Verifikasi di Terminal Ubuntu

```bash
cd ~/civicvoice/backend
npm test
npm audit --omit=dev
npm audit

cd ~/civicvoice/frontend
npm audit
```
