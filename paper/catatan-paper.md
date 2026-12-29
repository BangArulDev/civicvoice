# Catatan Draft Paper CivicVoice

Versi terbaru paper ada di Google Docs. Berkas `.docx` di folder ini adalah salinan v3 (29 Desember 2026) dan tidak ikut berubah.

Berkas ini untuk penulis, bukan bagian dari paper.

## 1. Asal angka

| Angka di paper | Bukti |
|---|---|
| Tabel 3 (median dari tiga uji) | `backend/tests/load/hasil-ulang/*.json` |
| Pembanding 738,87 ms dan 1.117,07 ms | `backend/tests/load/hasil-public-10k.json` |
| 124 uji dan cakupan kode | `backend/tests/TEST-LOG.md` bagian 1 |
| 9.551 aduan publik dan 5.255 sel | Hanya ada di TEST-LOG versi commit `d90348d` |
| Kueri spasial 0,099 / 0,324 / 16,0 ms | `backend/tests/TEST-LOG.md` bagian 5 |
| Lighthouse | `backend/tests/TEST-LOG.md` bagian 4 |
| Uji keamanan | `docs-keamanan.md` bagian 1 |
| 33 FR dan 22 NFR | `docs/rtm.csv` |

## 2. Uji beban ulang 29 Desember 2026

Paper memakai uji ulang karena dilakukan tiga kali dan semua buktinya tersimpan.
Hasil lama tetap disebut di paper karena jauh lebih lambat dan penyebabnya belum diketahui.

- Kode dasbor dan skenario uji tidak berubah di antara kedua tanggal.
- Data per permintaan hampir sama (sekitar 64-66 KB), jadi ukuran data tidak menjelaskan perbedaannya.
- Dugaan: penjadwal SLA mungkin aktif pada uji lama. Ini belum dibuktikan.
- RTM (NFR-P-01 sampai NFR-P-03) sudah memakai angka uji ulang.

## 3. Referensi

Metadata semua referensi sudah dicocokkan di Crossref. Yang dibaca baru abstrak, bukan artikel penuh.
Baca artikelnya sebelum paper diserahkan, terutama:

- [7] Peffers: abstraknya tidak tersedia. Pastikan enam tahapnya sesuai artikel.
- [10] Gao: baru dibaca dari cuplikan pencarian. Pastikan kalimat tentang privasi dan ketelitian didukung isinya.
- [5] dan [6]: pastikan artikel penuhnya memang tidak memuat uji beban, karena celah penelitian bergantung pada hal ini.
- [2]: Crossref hanya mencatat halaman 36. Lengkapi rentang halamannya.

## 4. Yang harus dilengkapi (disorot kuning di paper)

- [x] Email penulis
- [ ] Nama dosen bila menjadi penulis kedua
- [x] Spesifikasi komputer uji beban (tercatat di `hasil-ulang/*-lingkungan.txt`)
- [x] Tangkapan layar halaman `/transparansi` (`gambar-3-dasbor-publik.png`)
- [x] Hasil baru `npm run test:coverage` (29 Desember 2026)
- [x] Pernyataan AI (tambahkan alat AI lain bila ada)
- [ ] Pastikan tahapan di Tabel 1 sesuai dengan yang benar-benar dikerjakan
- [ ] Pindahkan ke template jurnal SINTA yang dipilih
