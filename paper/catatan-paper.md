# Catatan Draft Paper CivicVoice

Versi terbaru: Google Docs "Paper CivicVoice (JUTEI)", 31 Desember 2026, 9 halaman, 21 referensi.

- `paper-civicvoice-jutei.docx`: salinan versi JUTEI. Tidak ikut berubah bila Google Docs disunting.
- `draft-paper-civicvoice.docx`: salinan v3 (versi lama).

Kedua berkas memuat email penulis. Pertimbangkan sebelum memasukkannya ke repo publik.

Berkas ini untuk penulis, bukan bagian dari paper.

## 1. Asal angka

| Angka di paper | Bukti |
|---|---|
| Tabel VIII (median dari tiga uji) | `backend/tests/load/hasil-ulang/*.json` |
| Gambar 5 dan pembanding 738,87 ms serta 1.117,07 ms | `backend/tests/load/hasil-public-10k.json` |
| 124 uji dan cakupan kode | `backend/tests/TEST-LOG.md` bagian 1 |
| 9.551 aduan publik dan 5.255 sel | Hanya ada di TEST-LOG versi commit `d90348d` |
| Kueri spasial 0,099 / 0,324 / 16,0 ms | `backend/tests/TEST-LOG.md` bagian 5 |
| Tabel XI (Lighthouse) | `backend/tests/TEST-LOG.md` bagian 4 |
| Tabel X (uji keamanan) | `docs-keamanan.md` bagian 1 |
| 33 FR dan 22 NFR, Tabel VI | `docs/rtm.csv` |
| Tabel III dan contoh skor | `backend/tests/category-classifier.test.js` |
| Tabel IV (perpindahan status) | `backend/src/modules/triage/service.js` dan `sla/service.js` |
| Tabel IX (uji lokasi) | `backend/tests/exif-gps.test.js` dan uji pengiriman aduan |
| Daftar aduan 140-178 ms | Perkiraan: 4 x rata-rata semua - rata-rata ringkasan - 2 x rata-rata peta panas |

Penyebab daftar aduan lambat (hitung dan urut sekitar 4.000 baris) masih dugaan. Belum diperiksa dengan EXPLAIN.

## 2. Uji beban ulang 29 Desember 2026

Paper memakai uji ulang karena dilakukan tiga kali dan semua buktinya tersimpan.
Hasil lama tetap disebut di paper karena jauh lebih lambat dan penyebabnya belum diketahui.

- Kode dasbor dan skenario uji tidak berubah di antara kedua tanggal.
- Data per permintaan hampir sama (sekitar 64-66 KB), jadi ukuran data tidak menjelaskan perbedaannya.
- Dugaan: penjadwal SLA mungkin aktif pada uji lama. Ini belum dibuktikan.
- RTM (NFR-P-01 sampai NFR-P-03) sudah memakai angka uji ulang.

## 3. Referensi

Metadata semua referensi sudah dicocokkan di Crossref. Teks penuh yang sudah dibaca hanya [6] Affiza dan [10] Soni. Lainnya baru abstrak.
Baca artikelnya sebelum paper diserahkan, terutama:

- [20] Peffers: artikelnya belum bisa dibuka. Pastikan enam tahapnya sesuai.
- [7], [8], [9]: pastikan artikel penuhnya memang tidak memuat uji beban, karena celah penelitian bergantung pada hal ini.
- [8] Wahyudi sudah memakai validasi lokasi EXIF, dan [9] Ajitama sudah membuat pengaduan berpeta di Grobogan. Jadi EXIF dan peta tidak boleh diklaim sebagai kebaruan.
- [2]: Crossref hanya mencatat halaman 36. Lengkapi rentang halamannya.

Dua referensi v3 dilepas karena sudah lama: Alkaff (2021) dan Gao (2019).

## 4. Yang harus dilengkapi

- [x] Alamat kampus (dari situs resmi unan.ac.id)
- [x] Konflik kepentingan dan pendanaan (dikonfirmasi penulis 31 Desember 2026)
- [x] Kalimat "Penulis telah memeriksa isi naskah" (dikonfirmasi penulis)
- [x] Kontribusi penulis (dikonfirmasi penulis)
- [ ] Nama dosen bila menjadi penulis kedua
- [x] Gambar 4 diganti setelah warna peta panas diperjelas (`gambar-4-dasbor-publik.png`, 31 Desember 2026)
- [ ] Pastikan tahapan di Tabel II sesuai dengan yang benar-benar dikerjakan
- [ ] Tambahkan alat AI lain di deklarasi bila ada
- [x] Pindahkan ke template jurnal SINTA (JUTEI, SINTA 4)

Tanggal riwayat artikel dibiarkan kosong karena diisi oleh jurnal.

## 5. Ketentuan JUTEI

- Template meminta 10-12 halaman, sedangkan halaman pengiriman meminta minimal 7. Paper ini 9 halaman.
- Kandungan AI di atas 20% atau kemiripan di atas 15% dapat ditolak. Tulis ulang dengan kata sendiri bila akan dikirim.
- JUTEI sedang tidak menerima naskah (dicek Desember 2026).
