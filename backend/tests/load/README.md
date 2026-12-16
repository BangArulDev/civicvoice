# Panduan Uji Beban (Load Testing) CivicVoice dengan k6

Direktori ini berisi skrip pengujian beban menggunakan **Grafana k6** untuk memverifikasi kebutuhan performa pada **SRS (Bab 5)** dan **SAD (Bab 8)**:

| ID SRS | Target Terukur | Skrip Pengujian |
|---|---|---|
| **NFR-P-01** | Waktu respons API baca `p95 < 300 ms` pada 100 pengguna serentak | `api-read.js` |
| **NFR-P-02** | Dashboard publik menangani 500 pengunjung serentak dengan tingkat error `< 1%` | `public-dashboard.js` |
| **NFR-P-03** | Pemuatan heatmap di bawah 3 detik (`p95 < 3000 ms`) | `public-dashboard.js` |
| **NFR-P-04** | Query geospasial memakai indeks GIST dan selesai `< 100 ms` | Diverifikasi via `EXPLAIN ANALYZE` di PostgreSQL |

---

## 1. Prasyarat & Instalasi k6 di Ubuntu (WSL 2)

Jika `k6` belum terpasang di terminal Ubuntu, pasang melalui repositori resmi Grafana k6:

```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt update && sudo apt install -y k6

# Verifikasi instalasi
k6 version
```

Pastikan layanan PostgreSQL aktif dan basis data sudah terisi data demo:

```bash
sudo service postgresql status || sudo service postgresql start
cd ~/civicvoice/backend
npm run migrate
npm run seed
npm run seed:boundary
npm run seed:demo
```

---

## 2. Pengaturan Sementara Rate Limiter di `.env` (WAJIB)

Secara default, backend CivicVoice membatasi laju permintaan per IP:
- **`PUBLIC_RATE_LIMIT`** (di `src/modules/public/routes.js`): bawaan **300 permintaan/menit** per IP.
- **`RATE_LIMIT_MAX`** (di `src/app.js` / `src/common/config.js`): bawaan **1000 permintaan/15 menit** per IP.
- **`authLimiter`** (`10` percobaan/15 menit): tidak memblokir `api-read.js` selama skrip dijalankan normal karena login hanya dipanggil **satu kali** di fase `setup()`, namun hindari menjalankan ulang `api-read.js` lebih dari 10 kali berturut-turut dalam 15 menit.

Karena k6 berjalan dari satu alamat IP lokal (`127.0.0.1`), 100–500 pengguna virtual akan langsung terkena respons `429 Too Many Requests` jika batas bawaan tidak dinaikkan sementara.

### Langkah Sebelum Uji Beban

1. Buka `~/civicvoice/.env` atau `~/civicvoice/backend/.env`, lalu tambahkan/ubah sementara:
   ```env
   PUBLIC_RATE_LIMIT=100000
   RATE_LIMIT_MAX=100000
   ```
2. Jalankan server backend dalam mode produksi/non-watch agar hasil performa akurat:
   ```bash
   cd ~/civicvoice/backend
   npm start
   ```

### Langkah Setelah Uji Beban Selesai (PENTING)

Segera **kembalikan** nilai rate limiter di `.env` ke nilai normal agar proteksi brute-force dan lonjakan permintaan tetap aktif, lalu restart server backend:
```env
PUBLIC_RATE_LIMIT=300
RATE_LIMIT_MAX=1000
```
*(Atau hapus baris `RATE_LIMIT_MAX` agar memakai default `1000` di `config.js`.)*

---

## 3. Cara Menjalankan Pengujian

### A. Skenario Pengunjung Publik (`public-dashboard.js`)

Menguji beban naik bertahap hingga **500 pengguna serentak** (`30s` ramp-up -> `60s` tahan -> `15s` ramp-down), memanggil `GET /public/summary`, `GET /public/heatmap` (tanpa dan dengan filter kategori), serta `GET /public/complaints?limit=10`, dengan jeda acak 1–3 detik.

```bash
cd ~/civicvoice/backend

# Jalankan langsung dengan ekspor ringkasan JSON:
k6 run --summary-export=tests/load/hasil-public.json tests/load/public-dashboard.js

# Atau menggunakan skrip npm:
npm run load:public

# Contoh jika memakai URL backend berbeda:
BASE_URL=http://localhost:3000/api/v1 k6 run --summary-export=tests/load/hasil-public.json tests/load/public-dashboard.js
```

### B. Skenario API Baca Terautentikasi (`api-read.js`)

Menguji **100 pengguna serentak selama 60 detik** yang memanggil `GET /auth/me`, `GET /complaints/mine`, dan `GET /categories` menggunakan token warga dari fase `setup()`. Kredensial **wajib** diberikan lewat variabel lingkungan (tidak boleh ditulis di dalam berkas kode):

```bash
cd ~/civicvoice/backend

# Setel akun warga uji sementara di sesi terminal (misal akun demo dari seeder)
export BASE_URL="http://localhost:3000/api/v1"
export TEST_USER_EMAIL="warga.demo@gmail.com"
export TEST_USER_PASSWORD="<kata_sandi_akun_uji_anda>"

# Jalankan langsung dengan ekspor ringkasan JSON:
k6 run --summary-export=tests/load/hasil-api.json tests/load/api-read.js

# Atau menggunakan skrip npm:
npm run load:api
```

---

## 4. Cara Membaca Hasil Output k6

Setelah pengujian selesai, perhatikan metrik utama berikut pada ringkasan terminal k6 maupun berkas `hasil-*.json`:

1. **`http_req_duration` -> nilai `p(95)`**:
   - Menunjukkan batas waktu respons untuk 95% permintaan tercepat (tidak termasuk `sleep`).
   - Pada `api-read.js`, `p(95)` harus `< 300ms` (**NFR-P-01**).
   - Pada `public-dashboard.js`, `p(95)` untuk tag `endpoint:heatmap` harus `< 3000ms` (**NFR-P-03**) dan `endpoint:summary` `< 1000ms`.
2. **`http_req_failed` -> persentase error (`rate`)**:
   - Menunjukkan proporsi permintaan yang gagal (status HTTP `>= 400` atau timeout jaringan).
   - Wajib `< 1.00%` (`rate<0.01`, **NFR-P-02**). Jika muncul `429`, periksa kembali `PUBLIC_RATE_LIMIT` dan `RATE_LIMIT_MAX` di `.env`.
3. **`http_reqs` -> angka `/s` (Requests Per Second / RPS)**:
   - Menunjukkan throughput total permintaan per detik yang berhasil dilayani server selama durasi pengujian.
4. **Status `checks` & `thresholds`**:
   - Tanda centang hijau (`✓`) pada seluruh *threshold* dan `checks` 100% menandakan target NFR terpenuhi.

---

## 5. Pencatatan Hasil Uji Beban

Isi tabel berikut setelah menjalankan skrip uji beban di terminal Ubuntu:

| Skenario | Jumlah Pengguna | p95 | Tingkat Error | RPS | Lingkungan Uji (Spesifikasi Laptop, WSL) |
|---|---|---|---|---|---|
| `public-dashboard.js` (`summary` / `heatmap` / `complaints`) | 500 VUs (ramp-up 30s, tahan 60s, turun 15s) | *isi hasil (ms)* | *isi hasil (%)* | *isi hasil (req/s)* | *misal: CPU, RAM, Ubuntu WSL 2, Node.js v20, PostgreSQL 16* |
| `api-read.js` (`/auth/me`, `/complaints/mine`, `/categories`) | 100 VUs (60s konstan) | *isi hasil (ms)* | *isi hasil (%)* | *isi hasil (req/s)* | *misal: CPU, RAM, Ubuntu WSL 2, Node.js v20, PostgreSQL 16* |
