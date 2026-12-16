# Laporan Uji Keamanan Dasar — CivicVoice (Langkah 13B)

Dokumen ini memetakan seluruh skenario pengujian keamanan otomatis (`backend/tests/security.test.js`), temuan perbaikan, serta hasil `npm audit` terhadap kebutuhan **SRS** (`NFR-S-01` s.d. `NFR-S-05`, `FR-M1-03`, `FR-M1-07`, `FR-A-03`, `FR-A-04`, `NFR-R-03`) dan kategori **OWASP Top 10 (2021)**.

---

## 1. Pemetaan Pengujian ke Kebutuhan SRS & OWASP Top 10 (2021)

| No | Skenario Pengujian (`security.test.js`) | Kebutuhan SRS | Kategori OWASP Top 10 (2021) | Hasil Pengujian | Temuan & Perbaikan |
|---|---|---|---|---|---|
| 1 | **SQL Injection** pada login (`email`, `password`), pencarian admin (`?q=`), filter query publik (`categoryId`, `skpdId`, `status`, `from`, `to`), dan path parameter tiket (`/complaints/track/:ticketNo`) menggunakan payload klasik (`' OR '1'='1`, `'; DROP TABLE users;--`, `UNION SELECT`) | `NFR-S-03`, `NFR-R-03` | **A03:2021** — Injection | **Lolos** | Seluruh query memakai parameter terikat PostgreSQL (`$1`, `$2`, ...), pencarian `ILIKE` pada `admin/repository.js` meng-escape wildcard `%`/`_`/`\`, dan seluruh input divalidasi dengan Zod. Tabel `users` dan `complaints` tetap utuh. |
| 2 | **XSS Tersimpan (Stored XSS)** dengan judul dan kronologi berisi `<script>alert(1)</script>` serta atribut `onerror`/`onload`; pemeriksaan `Content-Type` di seluruh endpoint dan sink DOM di frontend | `NFR-S-03` | **A03:2021** — Injection | **Lolos** | Backend mengembalikan JSON (`application/json`) dan CSV (`text/csv` dengan proteksi formula injection pada `publicPolicy.js`), tidak ada endpoint HTML, header `X-Content-Type-Options: nosniff` aktif, dan frontend React tidak menggunakan `dangerouslySetInnerHTML`, `innerHTML`, atau `eval`. |
| 3 | **Otorisasi: IDOR & Eskalasi Hak** (Warga A tidak bisa membaca/mengubah aduan & notifikasi Warga B; Warga ditolak `403` di endpoint Operator, SKPD, SLA, & Admin; Petugas SKPD 2 ditolak `403` pada aduan SKPD 1) | `FR-A-03`, `NFR-S-01` | **A01:2021** — Broken Access Control | **Lolos** | Middleware `authorize(...)` memblokir peran tidak sah (`403`), `complaint/service.js` memeriksa kepemilikan `reporter_id`, `triage/service.js` & `sla/service.js` memeriksa `activeDisposition.skpd_id === currentUser.skpdId`, dan `notifier/repository.js` membatasi `WHERE id = $1 AND user_id = $2`. |
| 4 | **Keamanan Token JWT** (token palsu, token kedaluwarsa, token `alg: none`, dan masa berlaku access token `<= 15 menit`) | `NFR-S-01`, `FR-A-02` | **A07:2021** — Identification and Authentication Failures | **Lolos** | `authenticate.js` dan `optionalAuth.js` memakai `jwt.verify` (`jsonwebtoken` v9 menolak `alg: none` dan tanda tangan palsu), masa berlaku access token `<= 900` detik (15 menit), dan status `is_active = TRUE` diperiksa ke DB. |
| 5 | **Brute Force & Pembatasan Laju (Rate Limiting)** pada `POST /api/v1/auth/login` (`max: 10` per 15 menit -> `429`) dan `POST /api/v1/complaints` (`max: 5` per jam -> `429`) | `NFR-S-04` | **A07:2021** — Identification and Authentication Failures; **A04:2021** — Insecure Design | **Lolos** | Pengujian `jest.isolateModules` dengan `NODE_ENV=production` mengonfirmasi percobaan login salah ke-11 dan aduan ke-6 mengembalikan `429 TOO_MANY_REQUESTS`. |
| 6 | **Upload Berbahaya & Path Traversal**: berkas `.php`/`.html` ber-ekstensi `.jpg` (termasuk magic bytes JPEG palsu), berkas SVG, berkas `> 5 MB`, nama berkas `../../../evil.png`, URL traversal `/uploads/../../package.json` & `/uploads/%2e%2e%2fpackage.json`, dan verifikasi non-executable | `FR-M1-07`, `NFR-S-03`, `NFR-R-03` | **A04:2021** — Insecure Design; **A08:2021** — Software and Data Integrity Failures | **Temuan & Diperbaiki (Lolos)** | **Temuan**: Sebelumnya `complaint/service.js` dan `sla/service.js` hanya mengecek header magic bytes sebelum transaksi DB, sehingga berkas polyglot bermagic-bytes palsu memicu error `500` dari `sharp`.<br>**Perbaikan**: Dibuat `backend/src/common/imageValidator.js` (`validateAndProcessImage`) untuk memvalidasi magic bytes, metadata format (`jpeg`/`png`), dan dekode penuh `sharp` sebelum transaksi DB sehingga ditolak `422 VALIDATION_ERROR`. Nama berkas asli diganti UUID `.jpg` tanpa izin eksekusi (`mode & 0o111 === 0`). |
| 7 | **Kebocoran Data Sensitif**: respons error (termasuk `500` tak terduga) bebas stack trace/detail SQL; respons publik & tracking bebas `reporter_id`, `email`, kolom terenkripsi; `password_hash` tidak pernah tampil di respons | `NFR-S-02`, `NFR-R-03`, `FR-M4-04` | **A01:2021** — Broken Access Control; **A02:2021** — Cryptographic Failures; **A05:2021** — Security Misconfiguration | **Lolos** | `errorHandler.js` hanya mencatat error tak terduga di log server dan mengembalikan `{ error: { code, message, details: [] } }`. Endpoint publik, tracking, auth, dan admin memformat DTO secara eksplisit tanpa kolom sensitif. |
| 8 | **Header Keamanan (Helmet) & Kebijakan CORS** (penolakan origin tidak terdaftar dan hadirnya `nosniff`, `SAMEORIGIN`, `CSP`, `HSTS`, tanpa `X-Powered-By`) | `NFR-S-05` | **A05:2021** — Security Misconfiguration | **Temuan & Diperbaiki** *(menunggu uji ulang di Ubuntu)* | **Temuan**: Pada pengujian awal `security.test.js`, saat `CORS_ORIGIN` hanya berisi satu string (`http://localhost:3001`), `app.js` mengirimnya sebagai string ke middleware `cors`, yang oleh paket `cors` membuat header `Access-Control-Allow-Origin: http://localhost:3001` selalu dipancarkan meskipun `Origin` permintaan berasal dari domain asing.<br>**Perbaikan**: Di `backend/src/app.js`, `allowedCorsOrigins` selalu dikirim sebagai **array** sehingga paket `cors` memverifikasi `Origin` dan tidak memancarkan header `Access-Control-Allow-Origin` untuk origin yang tidak terdaftar.<br>**Catatan NFR-S-05**: Header HSTS sudah dikirim oleh Helmet, sedangkan terminasi TLS/HTTPS di lingkungan deployment wajib dipasang di *reverse proxy* (Nginx/Caddy) dengan `CORS_ORIGIN` dan `NEXT_PUBLIC_API_URL` berawalan `https://`. |
| 9 | **Penyimpanan Kredensial & Enkripsi Database**: verifikasi langsung DB bahwa `users.password_hash` memakai bcrypt (`cost 12`) dan `complaints.reporter_identity_enc` memakai AES-256-GCM sehingga tidak terbaca tanpa kunci | `FR-A-04`, `FR-M1-05`, `NFR-S-02` | **A02:2021** — Cryptographic Failures | **Lolos** | `users.password_hash` memakai `bcryptjs` cost 12 (`$2a$12$`/`$2b$12$`) dan `complaints.reporter_identity_enc` memakai `aes-256-gcm` dengan IV 12 byte + Auth Tag 16 byte (gagal didekripsi dengan kunci salah). |
| 10 | **Validasi Geotagging Anti-Manipulasi** (titik di luar Kabupaten Grobogan dan akurasi GPS `> 100 m` ditolak `422`) | `FR-M1-03`, `NFR-F-02` | **A04:2021** — Insecure Design | **Lolos** | Tercakup dan lolos di `tests/complaint.test.js` dan `tests/boundary.test.js` (`ST_Covers` PostGIS + batas `accuracyM <= 100`). |

---

## 2. Ringkasan Perbaikan Celah pada Langkah 13B

1. **Validasi Isi Berkas Gambar (`backend/src/common/imageValidator.js`, `complaint/service.js`, `sla/service.js`)**:
   - Mencegah berkas berbahaya/korup dengan magic bytes JPEG/PNG palsu menyebabkan error `500` di tengah transaksi database; kini divalidasi dan dikonversi ulang dengan `sharp` sebelum transaksi dimulai dan ditolak seragam `422 VALIDATION_ERROR`.
2. **Validasi Ketat Origin CORS (`backend/src/app.js`)**:
   - Mengubah opsi `origin` pada `cors(...)` agar selalu berupa *array* (`allowedCorsOrigins`) meskipun `CORS_ORIGIN` hanya berisi satu URL, sehingga origin yang tidak terdaftar tidak menerima header `Access-Control-Allow-Origin`.

---

## 3. Ringkasan `npm audit` (Backend & Frontend)

Hasil eksekusi `npm audit` di terminal Ubuntu pada `~/civicvoice/backend` dan `~/civicvoice/frontend`:

| Proyek | Total Kerentanan | Rincian Paket Terdampak | Evaluasi & Rencana Tindak Lanjut |
|---|---|---|---|
| **Backend** (`~/civicvoice/backend`) | **25 kerentanan** (22 moderate, 2 high, 1 critical) | • `cross-spawn` (critical, *dev/transitive* — kerentanan khusus OS Windows saat spawn batch file; fix tersedia via `npm audit fix`)<br>• `sharp <=0.35.5-rc.1` (high — CVE bawaan `libvips`/`libheif`/`librsvg`; fix butuh `--force` ke `0.35.6`)<br>• `zod <4.6.6` (high — konsumsi memori berlebih pada koleksi terkendala ukuran besar; fix butuh `--force` ke `4.6.7`)<br>• `glob` via `jest` (moderate — *devDependency*, butuh `--force`)<br>• `minimatch` via `nodemon` (moderate — *devDependency*, tersedia `npm audit fix`)<br>• `uuid` via `node-cron` (moderate — butuh `--force` ke `node-cron@4.6.0`) | Aplikasi berjalan di **Ubuntu/WSL 2** sehingga isu `cross-spawn` Windows tidak terekspose di runtime Linux, namun tetap dapat diperbaiki aman dengan `npm audit fix` (tanpa `--force`). Untuk `sharp` dan `zod` (*high*), batasan ukuran payload `10mb`, batas foto `5 MB`, dan panjang string Zod mengurangi risiko DoS pada proyek kuliah ini; pembaruan mayor (`--force`) ditunda agar tidak merusak kompatibilitas `zod` v3/v4 dan `jest` v29. |
| **Frontend** (`~/civicvoice/frontend`) | **8 kerentanan** (7 moderate, 1 critical) | • `cross-spawn` (critical — khusus OS Windows; fix tersedia via `npm audit fix`)<br>• `minimatch` via `@typescript-eslint/*` / `typescript-eslint` (moderate — *devDependency* ESLint saat build/lint, bukan runtime browser; fix tersedia via `npm audit fix`) | Tidak ada kerentanan pada dependensi runtime produksi (`next`, `react`, `react-dom`, `leaflet`). Seluruh temuan berasal dari perkakas dev/tooling (`cross-spawn`, `minimatch`) dan dapat dibersihkan aman dengan `npm audit fix` (tanpa `--force`). |

---

## 4. Perintah Verifikasi Ulang di Terminal Ubuntu

Setelah perbaikan CORS di `backend/src/app.js`, jalankan ulang perintah berikut di Ubuntu:

```bash
cd ~/civicvoice/backend
npx jest tests/security.test.js --runInBand
npm test
```
