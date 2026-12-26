# Skrip Demo CivicVoice (7 Menit)

Satu aduan diikuti dari awal sampai akhir: warga melapor, operator memverifikasi, SKPD menyelesaikan, lalu publik melihat hasilnya.

| Waktu | Bagian | Layar | Yang ditunjukkan |
|---|---|---|---|
| 00:00 - 00:30 | 1. Pembukaan | Beranda | Tujuan dan teknologi |
| 00:30 - 02:00 | 2. Warga melapor | Buat Aduan | Validasi wilayah, foto, kategori otomatis |
| 02:00 - 03:00 | 3. Operator | Antrean Operator | Verifikasi, disposisi, mulai SLA |
| 03:00 - 04:30 | 4. Petugas SKPD | Tugas Saya | Progres dan bukti penyelesaian |
| 04:30 - 05:10 | 5. Kembali ke warga | Notifikasi, Lacak Aduan | Riwayat dan foto bukti |
| 05:10 - 06:10 | 6. Dashboard publik | Transparansi | Heatmap, kepatuhan SLA, sebelum dan sesudah |
| 06:10 - 07:00 | 7. Penutup | Terminal, RTM | Pengujian dan status kebutuhan |

**Kalau hanya diberi 5 menit:** lewati percobaan titik Semarang (langkah 3-4 bagian 2) dan bagian 5, lalu persingkat bagian 7 menjadi satu kalimat.

---

## Persiapan (sebelum giliran presentasi)

- [ ] Segarkan 60 aduan simulasi pada hari demo, supaya sisa waktu SLA masih masuk akal. Perintah ini hanya mengganti aduan bernomor `CVD-`:

```bash
cd ~/civicvoice/backend && npm run seed:demo
```

- [ ] Jalankan seluruh tes, lalu biarkan hasilnya terbuka untuk bagian 7:

```bash
cd ~/civicvoice/backend && npm test
```

- [ ] Jalankan backend (terminal 1):

```bash
cd ~/civicvoice/backend && npm run dev
```

- [ ] Jalankan frontend versi produksi (terminal 2), karena lebih cepat daripada mode dev:

```bash
cd ~/civicvoice/frontend && npm run build && npm start
```

- [ ] Login ke tiga akun di **tiga profil browser terpisah** (misalnya Chrome, Edge, dan jendela penyamaran), supaya tidak perlu keluar-masuk akun saat demo:

| Jendela | Akun | Halaman awal |
|---|---|---|
| A | `warga.demo@gmail.com` | Beranda |
| B | `operator@civicvoice.grobo.go.id` | Antrean Operator |
| C | `petugas.dpu@civicvoice.grobo.go.id` | Tugas Saya |

Kata sandi semua akun adalah nilai `SEED_USER_PASSWORD` di `.env`. Akun admin (`admin@civicvoice.grobo.go.id`) hanya dipakai kalau dosen bertanya.

- [ ] Siapkan dua foto JPEG atau PNG di bawah 5 MB: jalan rusak dan jalan yang sudah diperbaiki. Pakai foto tanpa data lokasi (misalnya tangkapan layar), karena foto aduan yang diambil lebih dari 1 km dari titik aduan akan ditolak.
- [ ] Latihan sekali penuh dengan stopwatch. Setelah itu ketik `rs` lalu Enter di terminal backend, karena satu akun hanya boleh mencoba mengirim 5 aduan per jam.

---

## 1. Pembukaan (00:00 - 00:30)

**Layar:** jendela A, Beranda.

> "Selamat pagi Bapak/Ibu. Saya Amrully Arun Hadi. CivicVoice adalah platform pengaduan publik berbasis lokasi untuk Kabupaten Grobogan. Backend-nya Node.js dan Express, basis datanya PostgreSQL dengan PostGIS, dan frontend-nya Next.js. Saya akan mengikuti satu aduan dari dilaporkan sampai selesai."

## 2. Warga melapor (00:30 - 02:00)

**Layar:** jendela A, menu **Buat Aduan**.

1. Isi formulir. Kategorinya **sengaja dipilih salah**:
   - Judul: `Jalan berlubang di depan Pasar Purwodadi`
   - Kategori: **Sampah Menumpuk**
   - Kronologi: `Aspal amblas sedalam 15 cm dan membahayakan pengendara motor.`
2. Unggah foto jalan rusak.
3. Isi titik di Semarang: Latitude `-6.9667`, Longitude `110.4203`. Klik **Kirimkan Aduan Sekarang**.
4. Tunjukkan pesan merah bahwa lokasi berada di luar wilayah Kabupaten Grobogan.
5. Ganti titik ke Purwodadi: Latitude `-7.0881`, Longitude `110.9167`. Kirim lagi.
6. Muncul **Aduan Berhasil Terkirim!** Catat nomor tiketnya, lalu klik **Lacak Aduan Ini**.
7. Tunjukkan catatan pertama di Linimasa Penanganan: kategori disesuaikan dari "Sampah Menumpuk" ke "Jalan Rusak".

> "Titik di Semarang ditolak karena server memeriksa lokasi terhadap batas wilayah Grobogan dengan PostGIS."
>
> "Tadi saya sengaja salah memilih kategori. Sistem membaca kata kunci seperti 'berlubang' dan 'aspal', lalu memindahkannya ke Jalan Rusak. Perubahannya tercatat, dan operator tetap bisa mengoreksi. Kalau foto punya data GPS, sistem juga membandingkannya dengan titik aduan, lalu data itu dihapus dari foto yang disimpan."

## 3. Operator memverifikasi (02:00 - 03:00)

**Layar:** jendela B, **Antrean Operator**. Muat ulang halaman.

1. Buka halaman terakhir antrean, karena aduan terlama tampil lebih dulu. Klik **Detail** pada aduan tadi.
2. Kategori sudah **Jalan Rusak**. Ubah prioritas menjadi **3 - Tinggi**, lalu klik **Verifikasi**.
3. Di panel disposisi, SKPD sudah terisi **Dinas Pekerjaan Umum (Usulan Sistem)**. Klik **Disposisikan**.
4. Tunjukkan tenggat SLA 72 jam yang muncul.

> "Operator memeriksa aduan, menentukan prioritas, lalu meneruskannya ke dinas yang diusulkan sistem berdasarkan kategori. Begitu didisposisikan, hitungan SLA 72 jam langsung berjalan."

## 4. Petugas SKPD menangani (03:00 - 04:30)

**Layar:** jendela C, **Tugas Saya**. Muat ulang halaman.

1. Saring status **Didisposisi**, lalu buka **Detail** aduan tadi. Tunjukkan panel **Status SLA (72 Jam)**.
2. Klik **Terima Tugas**, lalu konfirmasi.
3. Klik **Mulai Proses**, lalu konfirmasi.
4. Tunjukkan tombol **Tandai Selesai** yang masih terkunci dengan pesan "Unggah minimal satu foto bukti terlebih dahulu".
5. Pilih foto jalan yang sudah diperbaiki, lalu klik **Unggah Bukti**.
6. Klik **Tandai Selesai**, lalu konfirmasi.

> "Petugas hanya melihat aduan milik dinasnya. Status harus berurutan, dan aduan tidak bisa ditutup tanpa foto bukti. Aturan ini diperiksa di server, bukan hanya di tampilan. Kalau salah alamat, petugas bisa mengembalikannya ke operator."

## 5. Kembali ke warga (04:30 - 05:10)

**Layar:** jendela A. Muat ulang halaman supaya notifikasi terbaru langsung tampil.

1. Klik ikon lonceng dan tunjukkan notifikasi perubahan status.
2. Buka **Lacak Aduan**, masukkan nomor tiket, lalu klik **Lacak Status**.
3. Tunjukkan linimasa lengkap dan foto bukti penyelesaian.

> "Warga menerima notifikasi setiap kali status berubah. Siapa pun yang punya nomor tiket bisa melacaknya tanpa login, dan identitas pelapor tidak ditampilkan."

## 6. Dashboard publik (05:10 - 06:10)

**Layar:** jendela A, menu **Transparansi**.

1. Tunjukkan kartu ringkasan dan peta panas.
2. Tunjukkan **Kepatuhan SLA per SKPD**.
3. Di **Aduan Selesai Terbaru**, klik **Detail** pada aduan tadi. Tunjukkan foto **Sebelum** dan **Sesudah**.

> "Halaman ini terbuka untuk umum. Peta panas menggabungkan titik per kotak sekitar 500 meter, dan lokasi di halaman detail dibulatkan sekitar 110 meter untuk melindungi privasi pelapor. Kepatuhan SLA menunjukkan dinas mana yang menyelesaikan aduan tepat waktu."
>
> "Selain aduan yang baru saja saya buat, data di sini adalah data simulasi."

Angka ringkasan dan peta disimpan sementara selama 60 detik, jadi bisa belum menghitung aduan yang baru selesai. Daftar aduan selesai langsung terbaru.

## 7. Penutup (06:10 - 07:00)

**Layar:** hasil `npm test`, lalu `docs/rtm-ringkasan.md`.

> "Setiap modul dipisah menjadi routes, controller, service, dan repository. Fitur backend diuji otomatis dengan Jest, dan hasil terakhirnya ada di layar ini."
>
> "Dari 55 kebutuhan di SRS, 47 sudah terpenuhi, termasuk semua kebutuhan fungsional yang wajib. Yang tersisa terutama pengujian lapangan dan HTTPS saat deployment. Terima kasih, saya siap menjawab pertanyaan."

Sebelum demo, cocokkan angka 47 dan daftar sisanya dengan `docs/rtm-ringkasan.md`.

---

## Rencana Cadangan

**Backend atau database tidak merespons.** Jalankan perintah ini, lalu muat ulang browser:

```bash
sudo service postgresql restart; fuser -k 3000/tcp; cd ~/civicvoice/backend && npm run dev
```

**Peta abu-abu karena internet lambat.** Gambar peta diambil dari OpenStreetMap, tetapi koordinat tetap bisa diketik dan validasi wilayah tetap berjalan di server. Lanjutkan demo seperti biasa.

**Muncul pesan batas 5 aduan per jam.** Ketik `rs` lalu Enter di terminal backend, lalu kirim ulang.

**Satu langkah gagal di tengah alur.** Lanjutkan ke bagian 6 dengan aduan simulasi `CVD-` yang sudah selesai.

**Laptop bermasalah.** Putar rekaman layar demo dari flashdisk atau Google Drive. Rekam saat latihan terakhir.
