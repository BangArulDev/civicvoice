# Panduan Uji Beban Ulang (3 Kali per Skenario)

Tujuan: mendapat angka yang punya bukti lengkap untuk paper, `TEST-LOG.md`, dan RTM.
Perkiraan waktu: 30 menit, sebagian besar menunggu.

Pakai **dua terminal Ubuntu**: Terminal A untuk backend, Terminal B untuk uji.

## Aturan supaya hasilnya sah

- Semua hasil dilaporkan, termasuk yang melewati ambang. Jangan memilih yang terbaik.
- Jangan mengubah kode di antara pengujian.
- Colokkan pengisi daya, tutup aplikasi berat, dan jangan memakai laptop selama uji berjalan.
- Bila uji terganggu (misalnya laptop tertidur), ulangi seluruh skenario itu dan catat alasannya.

## Langkah 1. Matikan backend lain (Terminal A)

Tekan `Ctrl+C` pada backend yang sedang berjalan, lalu periksa port 3000:

```bash
ss -ltnp | grep ':3000'
```

Hasil yang benar: tidak ada keluaran.

Backend lain harus mati karena penjadwal SLA-nya akan menganggap ribuan data uji sebagai aduan terlambat, lalu membuat ribuan notifikasi dan catatan audit.

## Langkah 2. Jalankan backend mode uji (Terminal A)

```bash
cd ~/civicvoice/backend && RATE_LIMIT_MAX=1000000 PUBLIC_RATE_LIMIT=1000000 SLA_CHECK_CRON="0 0 1 1 *" npm start
```

Hasil yang benar: muncul `Penjadwal SLA aktif dengan ekspresi: "0 0 1 1 *"`.

- Batas laju dinaikkan karena semua permintaan datang dari satu alamat IP.
- Penjadwal SLA dibuat hanya berjalan setiap 1 Januari pukul 00.00, jadi jangan menguji pada waktu itu.
- Nilai ini hanya berlaku untuk proses ini. Berkas `.env` tidak perlu diubah.

Biarkan Terminal A terbuka sampai Langkah 6.

## Langkah 3. Pastikan data uji lama bersih (Terminal B)

```bash
cd ~/civicvoice/backend && npm run seed:load:clean
```

Perintah ini hanya menghapus aduan dengan nomor tiket berawalan `LOAD-`. Data demo tidak tersentuh.

## Langkah 4. Uji API baca dan data demo (Terminal B)

Uji API baca, sekitar 7 menit. Masukkan kata sandi akun demo (`SEED_USER_PASSWORD` di `.env`) saat diminta:

```bash
cd ~/civicvoice/backend && bash tests/load/uji-ulang.sh api
```

Uji dasbor dengan data demo, sekitar 9 menit:

```bash
cd ~/civicvoice/backend && bash tests/load/uji-ulang.sh public-demo
```

## Langkah 5. Uji dengan 10.000 aduan (Terminal B)

Isi data uji:

```bash
cd ~/civicvoice/backend && npm run seed:load
```

Jalankan uji, sekitar 9 menit:

```bash
cd ~/civicvoice/backend && bash tests/load/uji-ulang.sh public-10k
```

Pada baris `Ringkasan`, `totalComplaints` seharusnya sekitar 9.551. Aduan berstatus `baru` memang tidak dihitung.

Tanda silang pada ambang `summary` bukan berarti uji rusak. Itu hasil yang harus dicatat apa adanya.

## Langkah 6. Bersihkan dan kembalikan (WAJIB)

Hapus data uji lebih dulu (Terminal B):

```bash
cd ~/civicvoice/backend && npm run seed:load:clean
```

Setelah itu tekan `Ctrl+C` di Terminal A, lalu jalankan backend seperti biasa:

```bash
cd ~/civicvoice/backend && npm run dev
```

Urutannya jangan dibalik. Bila backend biasa menyala saat data `LOAD-` masih ada, penjadwal SLA akan memprosesnya.

## Langkah 7. Periksa hasil

```bash
ls ~/civicvoice/backend/tests/load/hasil-ulang
```

Harus ada 12 berkas: 9 berkas `.json` dan 3 berkas `-lingkungan.txt`.

Laporkan ketiga hasil, atau median beserta nilai terendah dan tertinggi.

## Bila ada masalah

| Gejala | Penyebab dan tindakan |
|---|---|
| `Backend tidak merespons` | Backend di Terminal A belum menyala. Ulangi Langkah 2. |
| Banyak permintaan gagal (429) | Backend dijalankan tanpa batas laju yang dinaikkan. Ulangi Langkah 2. |
| `Login setup gagal (status 401)` | Kata sandi salah. Hapus hasil `api` bila ada, lalu ulangi. |
| `Login setup gagal (status 429)` | Login lebih dari 10 kali dalam 15 menit. Tunggu 15 menit. |
| `Hasil ... sudah ada` | Pindahkan hasil lama ke folder lain agar tidak tertimpa. |
