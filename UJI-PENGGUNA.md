# Lembar Uji Pengguna: Pengiriman Aduan (NFR-U-01)

**Yang dibuktikan:** pelapor dapat menyelesaikan pengiriman aduan dalam maksimal 5 langkah dan di bawah 3 menit, diuji pada minimal 5 orang.

Isi hanya dengan hasil pengujian yang benar-benar dilakukan. Hasil yang gagal tetap dicatat.

## 1. Persiapan

- [ ] Cari 5 orang yang belum pernah melihat formulir ini, dan 1 orang lain untuk uji coba awal (hasilnya tidak dihitung).
- [ ] Jalankan backend (terminal 1):

```bash
cd ~/civicvoice/backend && npm run dev
```

- [ ] Jalankan frontend versi produksi (terminal 2), supaya waktu tidak bertambah karena kompilasi mode dev:

```bash
cd ~/civicvoice/frontend && npm run build && npm start
```

- [ ] Simpan satu foto jalan rusak di Desktop: JPEG atau PNG, di bawah 5 MB, tanpa wajah atau pelat nomor. Pakai foto tanpa data lokasi (misalnya hasil tangkapan layar), karena foto yang lokasinya lebih dari 1 km dari titik aduan akan ditolak.
- [ ] Buka `http://localhost:3001`, login dengan akun warga demo (lihat README), lalu kembali ke Beranda.
- [ ] Siapkan stopwatch.

**Batas 5 aduan per jam.** Satu akun hanya bisa mencoba mengirim 5 kali per jam, dan kiriman yang ditolak server ikut dihitung. Sebelum tiap responden, ketik `rs` lalu Enter di terminal backend untuk memulai ulang server dan mengosongkan hitungannya.

## 2. Yang dibacakan ke responden

> Terima kasih sudah membantu. Yang diuji adalah aplikasinya, bukan kamu. Namamu tidak dicatat, dan kamu boleh berhenti kapan saja.
>
> Bayangkan ada jalan berlubang di dekat Alun-Alun Purwodadi yang membahayakan pengendara motor. Fotonya sudah ada di Desktop. Laporkan kejadian itu lewat aplikasi ini sampai kamu yakin laporannya terkirim. Lokasinya tentukan lewat peta.
>
> Selama mencoba, saya tidak bisa membantu. Beri tahu saya kalau sudah selesai.

Lokasi ditentukan lewat peta karena lokasi otomatis di laptop sering kurang akurat, sedangkan server menolak akurasi di atas 100 meter atau titik di luar Grobogan.

## 3. Aturan mencatat

- **Mulai:** saat responden selesai mendengar instruksi, dari halaman Beranda dalam keadaan sudah login.
- **Selesai:** saat nomor tiket muncul di layar.
- **Langkah:** lima langkah di lembar responden. Tambah 1 setiap kali responden harus kembali mengulang suatu langkah, misalnya karena pesan error.
- **Bantuan:** jangan menunjuk atau memberi petunjuk. Kalau responden menyerah dan dibantu, catat sebagai tidak lolos.
- Login tidak dihitung, karena SRS mengukur pengiriman aduan. Sebutkan hal ini saat presentasi.

## 4. Lembar responden

### R1

| Data | Isian |
|---|---|
| Tanggal dan jam | |
| Usia (rentang) | [ ] <20  [ ] 20–35  [ ] 36–50  [ ] >50 |
| Terbiasa memakai aplikasi web | [ ] Jarang  [ ] Kadang  [ ] Sering |
| Perangkat dan browser | |
| Pernah melihat formulir ini sebelumnya | [ ] Ya (ganti responden)  [ ] Tidak |

| Langkah | Selesai sendiri | Bingung, salah, atau mengulang (tulis kejadiannya) |
|---|---|---|
| 1. Membuka formulir | [ ] | |
| 2. Mengisi judul, kategori, kronologi | [ ] | |
| 3. Menentukan lokasi | [ ] | |
| 4. Mengunggah foto | [ ] | |
| 5. Mengirim | [ ] | |

| Hasil | Isian |
|---|---|
| Nomor tiket | CV- |
| Durasi (menit:detik) | |
| Jumlah langkah (termasuk langkah tambahan) | |
| Pesan error yang muncul | |
| Diberi bantuan | [ ] Tidak  [ ] Ya, berupa: |
| **Lolos** (terkirim, tanpa bantuan, maks. 5 langkah, di bawah 3:00) | [ ] Ya  [ ] Tidak |

| Pertanyaan setelah selesai (1 = sangat tidak setuju, 5 = sangat setuju) | Nilai |
|---|---|
| Formulirnya mudah dipahami | |
| Menentukan lokasi di peta mudah | |
| Saya yakin aduan saya sudah terkirim | |

Bagian yang paling membingungkan, menurut responden:

> 

### R2

| Data | Isian |
|---|---|
| Tanggal dan jam | |
| Usia (rentang) | [ ] <20  [ ] 20–35  [ ] 36–50  [ ] >50 |
| Terbiasa memakai aplikasi web | [ ] Jarang  [ ] Kadang  [ ] Sering |
| Perangkat dan browser | |
| Pernah melihat formulir ini sebelumnya | [ ] Ya (ganti responden)  [ ] Tidak |

| Langkah | Selesai sendiri | Bingung, salah, atau mengulang (tulis kejadiannya) |
|---|---|---|
| 1. Membuka formulir | [ ] | |
| 2. Mengisi judul, kategori, kronologi | [ ] | |
| 3. Menentukan lokasi | [ ] | |
| 4. Mengunggah foto | [ ] | |
| 5. Mengirim | [ ] | |

| Hasil | Isian |
|---|---|
| Nomor tiket | CV- |
| Durasi (menit:detik) | |
| Jumlah langkah (termasuk langkah tambahan) | |
| Pesan error yang muncul | |
| Diberi bantuan | [ ] Tidak  [ ] Ya, berupa: |
| **Lolos** (terkirim, tanpa bantuan, maks. 5 langkah, di bawah 3:00) | [ ] Ya  [ ] Tidak |

| Pertanyaan setelah selesai (1 = sangat tidak setuju, 5 = sangat setuju) | Nilai |
|---|---|
| Formulirnya mudah dipahami | |
| Menentukan lokasi di peta mudah | |
| Saya yakin aduan saya sudah terkirim | |

Bagian yang paling membingungkan, menurut responden:

> 

### R3

| Data | Isian |
|---|---|
| Tanggal dan jam | |
| Usia (rentang) | [ ] <20  [ ] 20–35  [ ] 36–50  [ ] >50 |
| Terbiasa memakai aplikasi web | [ ] Jarang  [ ] Kadang  [ ] Sering |
| Perangkat dan browser | |
| Pernah melihat formulir ini sebelumnya | [ ] Ya (ganti responden)  [ ] Tidak |

| Langkah | Selesai sendiri | Bingung, salah, atau mengulang (tulis kejadiannya) |
|---|---|---|
| 1. Membuka formulir | [ ] | |
| 2. Mengisi judul, kategori, kronologi | [ ] | |
| 3. Menentukan lokasi | [ ] | |
| 4. Mengunggah foto | [ ] | |
| 5. Mengirim | [ ] | |

| Hasil | Isian |
|---|---|
| Nomor tiket | CV- |
| Durasi (menit:detik) | |
| Jumlah langkah (termasuk langkah tambahan) | |
| Pesan error yang muncul | |
| Diberi bantuan | [ ] Tidak  [ ] Ya, berupa: |
| **Lolos** (terkirim, tanpa bantuan, maks. 5 langkah, di bawah 3:00) | [ ] Ya  [ ] Tidak |

| Pertanyaan setelah selesai (1 = sangat tidak setuju, 5 = sangat setuju) | Nilai |
|---|---|
| Formulirnya mudah dipahami | |
| Menentukan lokasi di peta mudah | |
| Saya yakin aduan saya sudah terkirim | |

Bagian yang paling membingungkan, menurut responden:

> 

### R4

| Data | Isian |
|---|---|
| Tanggal dan jam | |
| Usia (rentang) | [ ] <20  [ ] 20–35  [ ] 36–50  [ ] >50 |
| Terbiasa memakai aplikasi web | [ ] Jarang  [ ] Kadang  [ ] Sering |
| Perangkat dan browser | |
| Pernah melihat formulir ini sebelumnya | [ ] Ya (ganti responden)  [ ] Tidak |

| Langkah | Selesai sendiri | Bingung, salah, atau mengulang (tulis kejadiannya) |
|---|---|---|
| 1. Membuka formulir | [ ] | |
| 2. Mengisi judul, kategori, kronologi | [ ] | |
| 3. Menentukan lokasi | [ ] | |
| 4. Mengunggah foto | [ ] | |
| 5. Mengirim | [ ] | |

| Hasil | Isian |
|---|---|
| Nomor tiket | CV- |
| Durasi (menit:detik) | |
| Jumlah langkah (termasuk langkah tambahan) | |
| Pesan error yang muncul | |
| Diberi bantuan | [ ] Tidak  [ ] Ya, berupa: |
| **Lolos** (terkirim, tanpa bantuan, maks. 5 langkah, di bawah 3:00) | [ ] Ya  [ ] Tidak |

| Pertanyaan setelah selesai (1 = sangat tidak setuju, 5 = sangat setuju) | Nilai |
|---|---|
| Formulirnya mudah dipahami | |
| Menentukan lokasi di peta mudah | |
| Saya yakin aduan saya sudah terkirim | |

Bagian yang paling membingungkan, menurut responden:

> 

### R5

| Data | Isian |
|---|---|
| Tanggal dan jam | |
| Usia (rentang) | [ ] <20  [ ] 20–35  [ ] 36–50  [ ] >50 |
| Terbiasa memakai aplikasi web | [ ] Jarang  [ ] Kadang  [ ] Sering |
| Perangkat dan browser | |
| Pernah melihat formulir ini sebelumnya | [ ] Ya (ganti responden)  [ ] Tidak |

| Langkah | Selesai sendiri | Bingung, salah, atau mengulang (tulis kejadiannya) |
|---|---|---|
| 1. Membuka formulir | [ ] | |
| 2. Mengisi judul, kategori, kronologi | [ ] | |
| 3. Menentukan lokasi | [ ] | |
| 4. Mengunggah foto | [ ] | |
| 5. Mengirim | [ ] | |

| Hasil | Isian |
|---|---|
| Nomor tiket | CV- |
| Durasi (menit:detik) | |
| Jumlah langkah (termasuk langkah tambahan) | |
| Pesan error yang muncul | |
| Diberi bantuan | [ ] Tidak  [ ] Ya, berupa: |
| **Lolos** (terkirim, tanpa bantuan, maks. 5 langkah, di bawah 3:00) | [ ] Ya  [ ] Tidak |

| Pertanyaan setelah selesai (1 = sangat tidak setuju, 5 = sangat setuju) | Nilai |
|---|---|
| Formulirnya mudah dipahami | |
| Menentukan lokasi di peta mudah | |
| Saya yakin aduan saya sudah terkirim | |

Bagian yang paling membingungkan, menurut responden:

> 

## 5. Rekap

| Responden | Durasi | Langkah | Dibantu | Lolos | Rata-rata nilai | Masalah utama |
|---|---|---|---|---|---|---|
| R1 | | | | | | |
| R2 | | | | | | |
| R3 | | | | | | |
| R4 | | | | | | |
| R5 | | | | | | |
| **Rata-rata / jumlah** | | | | .. dari 5 | | |

**Terpenuhi** bila kelima responden lolos. SRS tidak menyebut cara menghitung kelulusan kelompok, jadi lembar ini memakai aturan paling ketat. Bila ada yang tidak lolos, perbaiki penyebabnya lalu uji lagi dengan responden baru. Simpan kedua hasilnya.

## 6. Setelah pengujian

- [ ] Tolak aduan uji lewat akun operator dengan alasan "Data uji pengguna", memakai nomor tiket di atas.
- [ ] Isi baris NFR-U-01 di `backend/tests/TEST-LOG.md` bagian 5, dengan format:

```
| **NFR-U-01** | Uji pengguna pengiriman aduan (minimal 5 orang) | TANGGAL | .. responden, rata-rata .. langkah, rata-rata .. menit .. detik (terlama ..), .. dari 5 lolos | Rincian di `UJI-PENGGUNA.md` |
```
