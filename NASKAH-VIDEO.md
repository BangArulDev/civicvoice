# Naskah Video Demo CivicVoice (sekitar 8 menit 40 detik)

Ketentuan tugas: durasi 7-10 menit, menjelaskan 4 modul wajib, dan menampilkan pengujian sistem.
Untuk presentasi langsung di kelas, tetap pakai `DEMO.md`.

| Waktu | Adegan | Layar |
|---|---|---|
| 00:00 - 00:35 | 1. Pembukaan | Beranda |
| 00:35 - 01:10 | 2. Arsitektur | Gambar 1 di paper |
| 01:10 - 02:50 | 3. Modul 1: aduan berlokasi | Buat Aduan |
| 02:50 - 03:50 | 4. Modul 2: triase dan disposisi | Antrean Operator |
| 03:50 - 05:05 | 5. Modul 3: SLA dan bukti | Tugas Saya |
| 05:05 - 05:35 | 6. Pelacakan oleh warga | Lacak Aduan |
| 05:35 - 06:35 | 7. Modul 4: transparansi publik | Transparansi |
| 06:35 - 08:10 | 8. Pengujian sistem | Terminal, TEST-LOG |
| 08:10 - 08:40 | 9. Penutup | Beranda |

---

## Persiapan

- [ ] Jalankan tes saat backend mati, dan **rekam layarnya** untuk adegan 8:

```bash
cd ~/civicvoice/backend && npm run test:coverage
```

- [ ] Segarkan data demo pada hari rekaman (hanya mengganti aduan bernomor `CVD-`):

```bash
cd ~/civicvoice/backend && npm run seed:demo
```

- [ ] Nyalakan backend (terminal 1):

```bash
cd ~/civicvoice/backend && npm run dev
```

- [ ] Nyalakan frontend versi produksi (terminal 2). Ikon "N" milik Next.js tidak muncul di versi ini:

```bash
cd ~/civicvoice/frontend && npm run build && npm start
```

- [ ] Login **sebelum merekam** di tiga profil browser terpisah:

| Jendela | Akun | Halaman awal |
|---|---|---|
| A | `warga.demo@gmail.com` | Beranda |
| B | `operator@civicvoice.grobo.go.id` | Antrean Operator |
| C | `petugas.dpu@civicvoice.grobo.go.id` | Tugas Saya |

- [ ] Siapkan foto jalan rusak dan foto jalan yang sudah diperbaiki: JPEG atau PNG, di bawah 5 MB, tanpa data lokasi (misalnya tangkapan layar).
- [ ] Buka Gambar 1 di paper dan `backend/tests/TEST-LOG.md` di tab lain.
- [ ] Matikan notifikasi Windows. Tutup `.env`, chat, dan email supaya tidak ikut terekam.
- [ ] Rekam layar 1920 x 1080, zoom browser 110-125% supaya teks terbaca.

**Cara merekam:** rekam per adegan, lalu gabungkan. Kalau salah bicara, ulangi adegan itu saja. Potong waktu tunggu dan pengetikan yang panjang.

Tulisan di dalam kotak kutipan adalah kalimat yang diucapkan. Tidak harus sama persis, pakai gaya bicara sendiri.

---

## 1. Pembukaan (00:00 - 00:35)

**Layar:** jendela A, Beranda. Gulir pelan ke bawah.

> "Assalamualaikum warahmatullahi wabarakatuh. Saya Amrully Arun Hadi, NIM 2407026, dari Program Studi Ilmu Komputer Universitas An Nuur. Ini adalah CivicVoice, platform pengaduan publik berbasis lokasi untuk Kabupaten Grobogan.
>
> Masalah yang ingin dibantu adalah warga sering tidak tahu kelanjutan laporannya, sedangkan dinas menerima laporan tanpa lokasi yang jelas. Di video ini, saya akan mengikuti satu aduan dari dilaporkan sampai selesai."

## 2. Arsitektur (00:35 - 01:10)

**Layar:** Gambar 1 di paper. Arahkan kursor ke bagian yang sedang disebut.

> "Tampilannya dibuat dengan Next.js dan peta Leaflet. Server memakai Node.js dan Express, sedangkan datanya disimpan di PostgreSQL dengan PostGIS untuk mengolah lokasi.
>
> Bentuknya modular monolith: satu aplikasi, tetapi isinya dipisah per modul. Setiap modul punya controller untuk HTTP, service untuk aturan bisnis, dan repository untuk kueri database. Jadi kodenya rapi, dan tetap mudah dijalankan."

## 3. Modul 1: Aduan Berlokasi (01:10 - 02:50)

**Layar:** jendela A, menu **Buat Aduan**.

1. Isi formulir. Kategorinya **sengaja dipilih salah**:
   - Judul: `Jalan berlubang di depan Pasar Purwodadi`
   - Kategori: **Sampah Menumpuk**
   - Kronologi: `Aspal amblas sedalam 15 cm dan membahayakan pengendara motor.`
2. Unggah foto jalan rusak.
3. Arahkan kursor ke tombol **Ambil Lokasi Saya**. Jangan diklik, karena akurasi lokasi di laptop sering lebih dari 100 meter.
4. Isi titik Semarang: Latitude `-6.9667`, Longitude `110.4203`.
5. Arahkan kursor ke **Kirim sebagai pelapor anonim**, tetapi jangan dicentang.
6. Klik **Kirimkan Aduan Sekarang**. Tunjukkan pesan penolakan.
7. Ganti ke titik Purwodadi: Latitude `-7.0881`, Longitude `110.9167`. Kirim lagi.
8. Catat nomor tiket, lalu klik **Lacak Aduan Ini**. Tunjukkan catatan perubahan kategori di linimasa.

> "Modul pertama adalah pengaduan. Warga mengisi judul, kategori, kronologi, dan foto. Lokasinya bisa diambil otomatis dari GPS, atau ditentukan sendiri di peta.
>
> Sekarang saya coba memasukkan titik di Semarang. Ternyata ditolak, karena server memeriksa titik itu terhadap batas wilayah Grobogan. Sistem juga menolak akurasi GPS di atas 100 meter. Kalau foto menyimpan data lokasi, jaraknya dari titik aduan tidak boleh lebih dari satu kilometer.
>
> Saya ganti ke Purwodadi, dan aduan berhasil dikirim.
>
> Tadi saya sengaja salah memilih kategori, yaitu Sampah Menumpuk. Sistem menemukan kata seperti 'berlubang' dan 'aspal', lalu memindahkannya ke Jalan Rusak. Perubahan ini tercatat di linimasa.
>
> Warga juga bisa melapor secara anonim. Identitasnya dienkripsi dan tidak ditampilkan ke publik."

## 4. Modul 2: Triase dan Disposisi (02:50 - 03:50)

**Layar:** jendela B, **Antrean Operator**. Muat ulang halaman.

1. Buka halaman terakhir antrean, lalu klik **Detail** pada aduan tadi.
2. Ubah prioritas menjadi **3 - Tinggi**, lalu klik **Verifikasi**.
3. Tunjukkan **Dinas Pekerjaan Umum (Usulan Sistem)**, lalu klik **Disposisikan**.
4. Tunjukkan tenggat yang muncul.

> "Modul kedua adalah triase, yang dikerjakan operator. Aduan tadi sudah masuk ke antrean dengan kategori Jalan Rusak.
>
> Operator memeriksa isinya, menentukan prioritas, lalu melakukan verifikasi. Aduan yang tidak layak juga bisa ditolak dengan alasan.
>
> Berdasarkan kategorinya, sistem mengusulkan Dinas Pekerjaan Umum, tetapi keputusan akhirnya tetap di tangan operator. Setelah saya klik Disposisikan, tenggat 72 jam langsung berjalan."

## 5. Modul 3: SLA dan Bukti Penyelesaian (03:50 - 05:05)

**Layar:** jendela C, **Tugas Saya**. Muat ulang halaman.

1. Saring status **Didisposisi**, lalu buka **Detail**. Tunjukkan panel **Status SLA (72 Jam)**.
2. Klik **Terima Tugas**, lalu konfirmasi.
3. Klik **Mulai Proses**, lalu konfirmasi.
4. Tunjukkan tombol **Tandai Selesai** yang masih terkunci.
5. Pilih foto jalan yang sudah diperbaiki, lalu klik **Unggah Bukti**.
6. Klik **Tandai Selesai**, lalu konfirmasi.

> "Modul ketiga adalah pemantauan penanganan. Ini tampilan petugas Dinas Pekerjaan Umum. Petugas hanya melihat aduan milik dinasnya, lengkap dengan sisa waktunya.
>
> Saya terima tugasnya, lalu mulai proses. Perhatikan, tombol Tandai Selesai masih terkunci karena belum ada foto bukti. Aturan ini juga diperiksa di server, jadi tidak bisa dilewati dari tampilan saja.
>
> Setelah foto bukti diunggah, aduan bisa diselesaikan.
>
> Di belakang layar, penjadwal memeriksa tenggat setiap 15 menit. Dinas mendapat peringatan saat sisa waktunya 12 jam. Kalau tenggat terlewati, dinas, operator, dan admin diberi tahu."

## 6. Pelacakan oleh Warga (05:05 - 05:35)

**Layar:** jendela A. Muat ulang halaman.

1. Klik ikon lonceng.
2. Buka **Lacak Aduan**, masukkan nomor tiket, lalu klik **Lacak Status**.
3. Tunjukkan linimasa dan foto bukti.

> "Kembali ke warga. Setiap perubahan status masuk ke notifikasi. Dengan nomor tiket, aduan juga bisa dilacak tanpa login. Di sini terlihat seluruh riwayatnya, dari aduan masuk sampai selesai, beserta foto buktinya."

## 7. Modul 4: Transparansi Publik (05:35 - 06:35)

**Layar:** jendela A, menu **Transparansi**.

1. Tunjukkan kartu ringkasan, lalu peta panas. Perbesar peta satu atau dua kali.
2. Tunjukkan **Kepatuhan SLA per SKPD**.
3. Di **Aduan Selesai Terbaru**, klik **Detail** pada aduan tadi. Tunjukkan foto **Sebelum** dan **Sesudah**.

> "Modul keempat adalah dasbor transparansi, yang terbuka untuk umum. Selain aduan yang baru saya buat, data di sini adalah data simulasi.
>
> Peta panas menunjukkan daerah dengan banyak aduan. Titiknya digabung per kotak sekitar 500 meter, supaya lokasi pelapor tidak terlihat persis.
>
> Di sebelahnya ada kepatuhan setiap dinas terhadap tenggat. Aduan yang terlambat dan belum selesai ikut menurunkan nilainya, jadi tidak bisa ditutupi dengan membiarkannya terbuka.
>
> Ini aduan saya tadi, dengan foto sebelum dan sesudah diperbaiki."

## 8. Pengujian Sistem (06:35 - 08:10)

**Layar:** ikuti urutan ini.

1. Rekaman `npm run test:coverage`. Percepat bagian prosesnya, lalu berhenti di jumlah tes dan baris **All files**.
2. `backend/tests/TEST-LOG.md` bagian 2, baris uji ulang tanggal 29 Desember 2026.
3. `docs-keamanan.md` bagian 1, tunjukkan baris 6 dan 8.
4. `backend/tests/TEST-LOG.md` bagian 4.

> "Sekarang pengujiannya. Pertama, tes otomatis dengan Jest. Ada 124 tes dan semuanya lolos. Cakupan pernyataannya sekitar 92 persen, di atas target 60 persen.
>
> Kedua, uji beban dengan k6. Saya memakai 500 pengguna virtual dan sekitar sepuluh ribu aduan, lalu mengulangnya tiga kali. Tidak ada permintaan yang gagal. Untuk peta panas, 95 persen permintaan selesai dalam sekitar 13 milidetik. Uji ini dilakukan di laptop saya, jadi hasil di server sebenarnya bisa berbeda.
>
> Pada pengujian sebelumnya, hasilnya pernah jauh lebih lambat dan penyebabnya belum saya ketahui. Karena itu, saya menguji ulang tiga kali dan mencatat keduanya.
>
> Ketiga, uji keamanan dengan sepuluh skenario berdasarkan OWASP Top 10. Saya menemukan dua celah, yaitu pada pemeriksaan foto palsu dan pengaturan CORS. Keduanya sudah diperbaiki dan diuji ulang.
>
> Terakhir, delapan halaman mendapat skor aksesibilitas 100 di Lighthouse."

**Cocokkan dulu:** kalau jumlah tes atau cakupan di rekaman berbeda, ucapkan angka yang tampil di layar.

## 9. Penutup (08:10 - 08:40)

**Layar:** kembali ke Beranda.

> "Dari 55 kebutuhan yang dirancang, 47 sudah terpenuhi, termasuk semua kebutuhan fungsional yang wajib. Yang belum antara lain uji coba dengan pengguna langsung, HTTPS di server produksi, dan deteksi aduan ganda.
>
> Sekian demo CivicVoice. Terima kasih. Wassalamualaikum warahmatullahi wabarakatuh."

---

## Periksa Sebelum Dikumpulkan

- [ ] Durasi antara 7 dan 10 menit.
- [ ] Keempat modul disebut dan terlihat, dan pengujian ditampilkan.
- [ ] Suara jelas, teks di layar terbaca, dan waktu tunggu sudah dipotong.
- [ ] Tidak ada kata sandi, isi `.env`, atau chat pribadi yang terekam.
- [ ] Angka yang diucapkan sama dengan yang tampil di layar.
- [ ] Tautan video sudah dicoba dari jendela penyamaran.

## Kalau Ada Masalah Saat Merekam

| Masalah | Yang dilakukan |
|---|---|
| Muncul batas 5 aduan per jam | Ketik `rs` lalu Enter di terminal backend |
| Aduan baru belum terhitung di ringkasan | Tunggu 60 detik (cache), lalu muat ulang |
| Foto ditolak karena jauh dari lokasi | Pakai tangkapan layar dari foto itu |
| Durasi lebih dari 10 menit | Potong adegan 2 dan kalimat terakhir adegan 8 |
| Durasi kurang dari 7 menit | Perlambat bicara, jangan menambah fitur |
