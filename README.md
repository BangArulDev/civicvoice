# CivicVoice

Platform pengaduan publik dan aspirasi warga berbasis *geotagging* untuk wilayah **Kabupaten Grobogan, Jawa Tengah**. Proyek ini dikembangkan untuk mata kuliah **Pengembangan Berbasis Platform (GA07309)** di Universitas An Nuur.

CivicVoice memungkinkan warga menyampaikan aduan dengan koordinat spasial presisi dan foto bukti, menjamin privasi pelapor melalui enkripsi data anonim, serta memfasilitasi proses triase dan pemantauan SLA oleh instansi pemerintah daerah (SKPD).

---

## Arsitektur & Tech Stack

- **Backend**: Node.js (LTS) + Express (CommonJS)
- **Database**: PostgreSQL 14+ dengan ekstensi spasial **PostGIS** (driver native `pg`, tanpa ORM)
- **Validasi**: Zod
- **Autentikasi**: JWT (Access Token 15 menit + Refresh Token) & bcryptjs (cost 12)
- **Keamanan**: Helmet, CORS, Express-rate-limit, enkripsi AES-256-GCM
- **Pengolahan Media**: Multer & Sharp (sanitasi EXIF & kompresi Web/Thumbnail)
- **Penjadwal**: Node-cron (otomatisasi evaluasi SLA)
- **Pengujian**: Jest & Supertest
- **Frontend**: Next.js 16 (React 19, App Router) + Tailwind CSS + Leaflet / OpenStreetMap

---

## Panduan Setup Lengkap dari Nol (Ubuntu / WSL 2 / Ubuntu Server)

Seluruh langkah di bawah ini dijalankan di terminal **Ubuntu** (WSL 2 di Windows 11, atau Ubuntu Server di mesin virtual). Jalankan berurutan dari langkah 1.

### 1. Perbarui Sistem & Pasang Alat Dasar

Pastikan indeks paket Ubuntu diperbarui dan paket Git, curl, serta build-essential terpasang:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl build-essential
git --version
```

### 2. Pasang Node.js LTS menggunakan NVM (Node Version Manager)

Gunakan NVM agar versi Node.js terisolasi dengan rapi:

```bash
# Unduh dan pasang NVM
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash

# Muat konfigurasi NVM ke sesi shell aktif
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# Pasang dan aktifkan Node.js LTS (versi 20 atau 22)
nvm install --lts
nvm use --lts

# Verifikasi versi node dan npm
node -v
npm -v
```

### 3. Unduh Kode Sumber (Clone Repositori)

Unduh repositori ke direktori `~/civicvoice`. Langkah ini wajib dilakukan sebelum langkah-langkah berikutnya karena folder proyek belum ada sebelum di-clone:

```bash
cd ~
git clone https://github.com/BangArulDev/civicvoice.git civicvoice
cd ~/civicvoice
ls
```

Hasil `ls` harus menampilkan folder `backend`, `frontend`, `docs`, dan berkas `README.md`. Jika repositori bersifat privat, login dulu ke GitHub (misalnya dengan GitHub CLI: `gh auth login`) sebelum menjalankan `git clone`.

### 4. Pasang PostgreSQL & Ekstensi Spasial PostGIS

Pasang server basis data PostgreSQL dan paket PostGIS:

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib postgis

# Jalankan service PostgreSQL
sudo service postgresql start

# Pastikan status service aktif (running)
sudo service postgresql status
```

Catatan:
- Di **WSL**, PostgreSQL tidak menyala otomatis, jalankan `sudo service postgresql start` setiap kali membuka terminal Ubuntu baru.
- Di **Ubuntu Server** (mesin virtual), PostgreSQL menyala otomatis setelah pemasangan.
- Jika muncul error `403 Forbidden` saat `apt install`, lihat bagian Pemecahan Masalah nomor 4.

### 5. Konfigurasi Pengguna, Basis Data, dan PostGIS

Jalankan perintah berikut satu per satu (setiap perintah berdiri sendiri, tanpa masuk ke prompt `psql`). Ganti `password_rahasia_anda` dengan kata sandi lokal Anda, dan ingat nilainya karena dipakai lagi di langkah 6:

```bash
# 1. Buat pengguna civicvoice
sudo -u postgres psql -c "CREATE USER civicvoice WITH PASSWORD 'password_rahasia_anda';"

# 2. Buat basis data civicvoice dengan pemilik pengguna tersebut
sudo -u postgres psql -c "CREATE DATABASE civicvoice OWNER civicvoice;"

# 3. Aktifkan ekstensi spasial PostGIS dan kriptografi pgcrypto DI DALAM database civicvoice
#    (hanya superuser postgres yang boleh membuat ekstensi PostGIS, jadi wajib dilakukan di sini)
sudo -u postgres psql -d civicvoice -c "CREATE EXTENSION IF NOT EXISTS postgis;"
sudo -u postgres psql -d civicvoice -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"

# 4. Verifikasi versi PostGIS yang terpasang
sudo -u postgres psql -d civicvoice -c "SELECT PostGIS_Version();"
```

Jika perintah 1 atau 2 menjawab `already exists`, pengguna atau basis datanya sudah ada, abaikan pesan itu dan lanjutkan ke perintah berikutnya.

**Pemeriksaan wajib sebelum lanjut.** Pastikan kedua ekstensi aktif di database `civicvoice`:

```bash
sudo -u postgres psql -d civicvoice -c "\dx"
```

Daftar hasilnya harus memuat `postgis` dan `pgcrypto`. Jika `postgis` tidak ada, ulangi perintah nomor 3. Jangan melanjutkan ke langkah berikutnya sebelum keduanya tampil, karena migrasi pada langkah 8 akan gagal dengan pesan `permission denied to create extension "postgis"`.

### 6. Konfigurasi Variabel Lingkungan (.env)

Masuk ke direktori repositori CivicVoice (hasil clone di langkah 3):

```bash
cd ~/civicvoice

# Salin berkas konfigurasi template ke root dan backend
cp .env.example .env
cp .env.example backend/.env

# Buat konfigurasi frontend (URL API backend)
echo "NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1" > frontend/.env.local
```

Buat tiga nilai rahasia acak, lalu salin hasilnya untuk dipakai di bawah:

```bash
openssl rand -hex 32   # untuk JWT_ACCESS_SECRET
openssl rand -hex 32   # untuk JWT_REFRESH_SECRET
openssl rand -hex 32   # untuk ENCRYPTION_KEY (harus 64 karakter hex)
```

Buka berkas `.env` dan `backend/.env` (misalnya menggunakan `nano .env` dan `nano backend/.env`), lalu sesuaikan isinya. Gunakan kata sandi yang Anda tentukan pada langkah 5 untuk `DATABASE_URL`, dan tempel nilai acak yang baru dibuat. Jangan memakai contoh kunci di bawah ini apa adanya:

```env
PORT=3000
DATABASE_URL=postgresql://civicvoice:password_rahasia_anda@localhost:5432/civicvoice
JWT_ACCESS_SECRET=<hasil openssl rand -hex 32>
JWT_REFRESH_SECRET=<hasil openssl rand -hex 32 yang berbeda>
ENCRYPTION_KEY=<hasil openssl rand -hex 32, tepat 64 karakter hex>
SEED_USER_PASSWORD=Password123!
CORS_ORIGIN=http://localhost:3001
UPLOAD_DIR=./uploads
```

Pastikan `frontend/.env.local` sudah terbuat dan memuat URL API backend (`cat frontend/.env.local`):
```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
```

Berkas `.env` berisi rahasia dan tidak boleh di-commit ke Git (sudah terdaftar di `.gitignore`).

### 7. Pasang Dependensi Backend & Frontend

Pasang dependensi Node.js pada kedua sub-folder proyek:

```bash
# Pasang dependensi backend
cd ~/civicvoice/backend
npm install

# Pasang dependensi frontend
cd ~/civicvoice/frontend
npm install
```

### 8. Jalankan Migrasi Basis Data & Seeding Lengkap

Jalankan skrip migrasi skema spasial dan seeder data awal secara berurutan:

```bash
cd ~/civicvoice/backend

# 1. Menjalankan migrasi skema tabel (roles, users, complaints, ticket_counters, dsb.)
npm run migrate

# 2. Mengisi peran, data SKPD, pemetaan kategori, dan akun pengguna default
npm run seed

# 3. Memuat batas administratif resmi Kabupaten Grobogan dari GeoJSON (OpenStreetMap)
npm run seed:boundary

# 4. Mengisi 60 data aduan simulasi demo MVP yang tersebar di 8 kecamatan
npm run seed:demo
```

> **Atribusi Data Spasial**:
> Batas wilayah administratif Kabupaten Grobogan bersumber dari **OpenStreetMap** di bawah lisensi **Open Database License (ODbL)**.
> Wajib mencantumkan atribusi resmi: **"© OpenStreetMap contributors"** ([osm.org/copyright](https://www.openstreetmap.org/copyright)).

### 9. Menjalankan Aplikasi (Backend & Frontend)

Buka **dua jendela/tab terminal Ubuntu** yang berbeda:

* **Terminal 1 — Server Backend API (Port 3000)**:
  ```bash
  cd ~/civicvoice/backend
  npm run dev
  ```
  Backend berjalan pada `http://localhost:3000`.

* **Terminal 2 — Aplikasi Frontend Next.js (Port 3001)**:
  ```bash
  cd ~/civicvoice/frontend
  npm run dev
  ```
  Aplikasi frontend dapat diakses melalui browser pada `http://localhost:3001`.

Cek cepat bahwa backend sehat (dari terminal ketiga):

```bash
curl http://localhost:3000/api/v1/health
```

Hasilnya harus berisi `"status":"ok"` dan versi PostGIS.

### Catatan Khusus: Ubuntu Server di Mesin Virtual (tanpa browser)

Di Ubuntu Server tidak ada browser, sedangkan `localhost` pada VM bukan `localhost` milik laptop Anda. Agar aplikasi bisa dibuka dari browser di laptop (host):

1. Cari alamat IP VM: `hostname -I` (misalnya `192.168.1.50`). Adaptor jaringan VM sebaiknya NAT atau Bridged.
2. Ubah `CORS_ORIGIN` di `backend/.env` menjadi `http://<IP-VM>:3001`, dan `NEXT_PUBLIC_API_URL` di `frontend/.env.local` menjadi `http://<IP-VM>:3000/api/v1`.
3. Jalankan frontend agar bisa diakses dari luar VM: `npm run dev -- -H 0.0.0.0`.
4. Jika firewall aktif: `sudo ufw allow 3000/tcp && sudo ufw allow 3001/tcp`.
5. Buka `http://<IP-VM>:3001` di browser laptop.

Perhatian: tombol **"Ambil lokasi saya"** memakai GPS browser yang hanya aktif pada `localhost` atau HTTPS. Pada alamat `http://<IP-VM>`, pilih lokasi secara manual dengan menggeser pin di peta.

---

## Akun Pengguna Demo untuk Uji Coba

Seluruh akun demo telah di-seed dengan kata sandi yang merujuk pada nilai `SEED_USER_PASSWORD` di berkas `.env` (default: `Password123!`):

| Peran | Email Demo | Deskripsi & Hak Akses |
|---|---|---|
| **Warga** | `warga.demo@gmail.com` | Melaporkan aduan geotagging, melihat riwayat di "Aduan Saya", lacak aduan. |
| **Operator** | `operator@civicvoice.grobo.go.id` | Mengakses "Antrean Operator" (`/operator/antrean`), verifikasi dan triase aduan. |
| **Petugas SKPD (DPU)** | `petugas.dpu@civicvoice.grobo.go.id` | Petugas teknis Dinas Pekerjaan Umum penindaklanjut laporan lapangan. |
| **Petugas SKPD (DLH)** | `petugas.dlh@civicvoice.grobo.go.id` | Petugas teknis Dinas Lingkungan Hidup penindaklanjut laporan lapangan. |
| **Administrator** | `admin@civicvoice.grobo.go.id` | Pengelolaan sistem dan audit log operasional. |

---

## Menjalankan Pengujian Otomatis (Testing)

Pengujian backend menggunakan Jest dan Supertest:

```bash
cd ~/civicvoice/backend

# Menjalankan seluruh rangkaian tes integrasi (Health, Auth, Complaint, Triage, SLA, Public, Categories, Boundary)
npm test

# Menjalankan tes dengan ringkasan cakupan kode (Code Coverage Report)
npm run test:coverage
```

---

## Metrik Transparansi Publik (`slaCompliance`)

Pada endpoint `GET /api/v1/public/summary`, kepatuhan SLA per SKPD (`slaCompliance`) dihitung dengan definisi:

> **Kepatuhan SLA (%)** = `(Jumlah aduan selesai tepat waktu / (Jumlah aduan selesai + Jumlah aduan belum selesai yang sudah melewati due_at)) × 100`

- **Selesai tepat waktu**: aduan berstatus `selesai` dengan `sla_tracking.completed_at <= sla_tracking.due_at`.
- **Belum selesai lewat tenggat**: aduan berstatus `didisposisi`, `diterima`, atau `diproses` yang `completed_at IS NULL` dan `due_at < now()`.
- SKPD yang tidak memiliki data pada pembagi (`denominator = 0`) dikembalikan bernilai `null`.

---

## Struktur Direktori Proyek

```
civicvoice/
├── backend/                  # REST API Express (CommonJS)
│   ├── src/
│   │   ├── modules/          # auth, complaint, triage, sla, public, notifier
│   │   ├── common/           # config, errors, middleware, crypto
│   │   ├── db/               # migrations, seeds (grobogan.geojson, seed-demo.js), pool
│   │   ├── app.js            # Inisialisasi Express & routing
│   │   └── server.js         # Entrypoint server (listen port 3000)
│   ├── tests/                # Test suite Jest & Supertest
│   └── uploads/              # Berkas foto aduan tersimpan lokal (sanitasi Sharp)
├── frontend/                 # Aplikasi Next.js (Port 3001)
│   ├── src/
│   │   ├── app/              # App Router: login, register, aduan, lacak, operator
│   │   ├── components/       # MapPicker, MapWrapper, Navbar, dsb.
│   │   └── lib/              # Client API wrapper (fetch + refresh token) & AuthContext
├── docs/                     # SRS.docx, SAD.docx, openapi.yaml (Sumber Kebenaran)
├── DEMO.md                   # Panduan skrip presentasi dan demonstrasi MVP 5 menit
├── .env.example              # Template variabel lingkungan proyek
└── README.md                 # Dokumentasi panduan instalasi & penggunaan
```

---

## Pemecahan Masalah (Troubleshooting)

### 1. PostgreSQL Belum Menyala (`ECONNREFUSED` atau `connect ENOENT`)
Jika backend gagal terhubung ke basis data:
```bash
# Periksa status PostgreSQL
sudo service postgresql status

# Jika belum aktif (stopped), jalankan service:
sudo service postgresql start
```

### 2. Port Sudah Terpakai (`EADDRINUSE: address already in use :::3000` atau `:::3001`)
Jika port 3000 atau 3001 sedang diduduki oleh proses lain di latar belakang:
```bash
# Pasang alat bantu bila belum ada (umum pada Ubuntu Server minimal)
sudo apt install -y lsof psmisc

# Periksa proses yang menduduki port 3000 atau 3001
lsof -i :3000
lsof -i :3001

# Matikan proses tersebut secara langsung:
fuser -k 3000/tcp
fuser -k 3001/tcp
```
Setelah proses lama dihentikan, jalankan kembali perintah `npm run dev`.

### 3. Foto Bukti Aduan atau Peta Leaflet Tidak Tampil di Browser
* **Foto Aduan Tidak Tampil**:
  1. Pastikan server backend pada port 3000 sedang berjalan.
  2. Rute statis `/uploads` pada backend telah dikonfigurasi dengan header `Cross-Origin-Resource-Policy: cross-origin` agar port 3001 dapat memuat berkas gambar secara lintas-origin.
* **Peta Leaflet Tidak Memuat Tile (Kotak Abu-Abu)**:
  1. Leaflet mengunduh ubin peta secara daring dari OpenStreetMap (`https://{s}.tile.openstreetmap.org/...`). Pastikan koneksi internet aktif.
  2. Verifikasi koneksi dari dalam terminal Ubuntu:
     ```bash
     curl -I https://tile.openstreetmap.org
     ```
     Jika curl mengembalikan status `200 OK`, segarkan (*hard refresh*) browser menggunakan `Ctrl + F5`.

### 4. `403 Forbidden` atau Gagal Mengunduh Paket saat `apt install`
Penyebab umumnya indeks paket usang, mirror Ubuntu sedang menolak unduhan, atau jaringan memblokir lalu lintas HTTP (port 80). Coba berurutan:

```bash
# 1. Segarkan indeks paket, lalu ulangi instalasi
sudo apt clean
sudo apt update
sudo apt install -y --fix-missing postgresql postgresql-contrib postgis
```

Jika masih gagal, ganti mirror ke server utama Ubuntu lewat HTTPS:

```bash
# 2. Lihat mirror yang sedang dipakai
cat /etc/apt/sources.list.d/ubuntu.sources     # Ubuntu 24.04 atau lebih baru
# (Ubuntu lama: grep -rn "archive.ubuntu.com" /etc/apt/sources.list)

# 3. Ganti ke archive.ubuntu.com lewat HTTPS
sudo sed -i 's|http://id.archive.ubuntu.com/ubuntu|https://archive.ubuntu.com/ubuntu|g' /etc/apt/sources.list.d/ubuntu.sources
sudo apt update
sudo apt install -y --fix-missing postgresql postgresql-contrib postgis
```

Jika `apt update` mengeluh soal HTTPS atau sertifikat, pakai `http://archive.ubuntu.com/ubuntu`. Jika tetap ditolak, uji mirror lain (hasil `200` berarti bisa dipakai), lalu ganti alamatnya dengan `sed` seperti di atas. Skrip ini otomatis memakai nama rilis Ubuntu Anda (`lsb_release -cs`):

```bash
RILIS=$(lsb_release -cs)
for m in http://archive.ubuntu.com/ubuntu https://mirrors.edge.kernel.org/ubuntu http://kartolo.sby.datautama.net.id/ubuntu; do
  echo -n "$m -> "
  curl -s -o /dev/null -w "%{http_code}\n" "$m/dists/$RILIS/Release"
done
```

Jika semua mirror menolak, masalahnya biasanya ada di jaringan (penyedia internet atau filter jaringan): coba sambungkan ke hotspot HP atau VPN, lalu ulangi `sudo apt update`.

Jika instalasi sempat terhenti di tengah jalan, jalankan `sudo apt --fix-broken install` sebelum mengulang. Instalasi berhasil bila `psql --version` menampilkan versi dan `sudo service postgresql status` menunjukkan layanan aktif. Pastikan juga jam sistem benar (`date`) dan jaringan VM aktif (`ping -c 3 archive.ubuntu.com`).

### 5. `cd: ~/civicvoice: No such file or directory`
Repositori belum di-clone. Jalankan langkah 3 (`git clone ...`) terlebih dahulu.

### 6. `permission denied to create extension "postgis"` saat `npm run migrate`
Ekstensi PostGIS belum aktif di database `civicvoice` (hanya superuser yang boleh membuatnya). Jalankan:

```bash
sudo -u postgres psql -d civicvoice -c "CREATE EXTENSION IF NOT EXISTS postgis;"
sudo -u postgres psql -d civicvoice -c "\dx"
```

Pastikan `postgis` muncul di daftar, lalu ulangi `npm run migrate`. Jika muncul `database "civicvoice" does not exist`, ulangi langkah 5 dari perintah nomor 2. Jika muncul `could not open extension control file`, pasang ulang paketnya: `sudo apt update && sudo apt install -y postgis`.

### 7. `password authentication failed` atau backend tidak bisa terhubung ke database
Kata sandi pada `DATABASE_URL` di `backend/.env` harus sama dengan yang dipakai saat membuat pengguna di langkah 5. Untuk mengganti kata sandi pengguna:

```bash
sudo -u postgres psql -c "ALTER USER civicvoice WITH PASSWORD 'password_baru';"
```

lalu samakan `DATABASE_URL` di `.env` dan `backend/.env`.

