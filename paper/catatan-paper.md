# Catatan Draft Paper CivicVoice

Berkas ini untuk penulis, bukan bagian dari paper.

## 1. Asal angka

| Angka di paper | Bukti |
|---|---|
| Tabel 3, kolom API baca | `backend/tests/load/hasil-api.json` |
| Tabel 3, kolom data demo | `backend/tests/load/hasil-public.json` |
| Tabel 3, kolom 10.072 aduan | `backend/tests/load/hasil-public-10k.json` |
| 105 uji dan cakupan kode | `backend/tests/TEST-LOG.md` bagian 1 |
| 9.551 aduan publik dan 5.255 sel | Hanya ada di TEST-LOG versi commit `d90348d` |
| Kueri spasial 0,099 / 0,324 / 16,0 ms | `backend/tests/TEST-LOG.md` bagian 5 |
| Lighthouse | `backend/tests/TEST-LOG.md` bagian 4 |
| Uji keamanan | `docs-keamanan.md` bagian 1 |
| 33 FR dan 22 NFR | `docs/rtm.csv` |

## 2. Angka yang berbeda dengan TEST-LOG dan RTM

| Uji | TEST-LOG / RTM | Berkas JSON (dipakai di paper) |
|---|---|---|
| API baca | 17.284 permintaan, p95 65,95 ms | 17.581 permintaan, p95 31,64 ms |
| Dasbor, data demo | 83.245 permintaan, p95 peta panas 2,89 ms (RTM) | 79.833 permintaan, p95 peta panas 5,87 ms |
| Dasbor, 10.072 aduan: permintaan | 57.573 | 54.533 |
| Dasbor, 10.072 aduan: p95 peta panas | 174,31 ms | 738,87 ms |
| Dasbor, 10.072 aduan: p95 ringkasan | 364,98 ms (lolos) | 1.117,07 ms (melewati ambang 1.000 ms) |

Angka TEST-LOG kemungkinan berasal dari pengujian lain yang berkas JSON-nya tidak disimpan.
Sebaiknya ulangi uji 10.000 aduan tiga kali, simpan semua JSON, dan laporkan ketiganya.

## 3. Referensi

Metadata semua referensi sudah dicocokkan di Crossref. Yang dibaca baru abstrak, bukan artikel penuh.
Baca artikelnya sebelum paper diserahkan, terutama:

- [7] Peffers: abstraknya tidak tersedia. Pastikan enam tahapnya sesuai artikel.
- [10] Gao: baru dibaca dari cuplikan pencarian. Pastikan kalimat tentang privasi dan ketelitian didukung isinya.
- [5] dan [6]: pastikan artikel penuhnya memang tidak memuat uji beban, karena celah penelitian bergantung pada hal ini.
- [2]: Crossref hanya mencatat halaman 36. Lengkapi rentang halamannya.

## 4. Yang harus dilengkapi (disorot kuning di paper)

- [ ] Surel penulis, dan nama dosen bila menjadi penulis kedua
- [ ] Spesifikasi komputer saat pengujian 16 Desember 2026
- [ ] Tangkapan layar halaman `/transparansi`
- [ ] Hasil baru `npm run test:coverage`
- [ ] Pernyataan penggunaan AI sesuai aturan dosen dan jurnal
- [ ] Pastikan tahapan di Tabel 1 sesuai dengan yang benar-benar dikerjakan
- [ ] Pindahkan ke template jurnal SINTA yang dipilih
