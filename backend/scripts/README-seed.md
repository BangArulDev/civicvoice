# Panduan Skrip Seed Beban (`seed-load.js`)

Skrip ini digunakan untuk mengisi **10.000 data aduan sintetis** ke tabel `complaints` untuk keperluan uji kinerja spasial (`ST_Covers`, `ST_DWithin`) dan uji beban dashboard publik (`k6`).

---

## 1. Prasyarat

Pastikan layanan PostgreSQL aktif, skema migrasi sudah dijalankan, serta data referensi dasar (peran, kategori, SKPD, dan poligon batas wilayah Kabupaten Grobogan di `service_areas`) sudah tersedia:

```bash
cd ~/civicvoice/backend
npm run migrate
npm run seed
npm run seed:boundary
```

---

## 2. Perintah Penggunaan (Terminal Ubuntu)

### A. Mengisi 10.000 Aduan Uji Beban

```bash
cd ~/civicvoice/backend
npm run seed:load
```

Untuk jumlah khusus (misalnya `1000` baris):

```bash
node scripts/seed-load.js 1000
```

### B. Membersihkan Data Uji Beban

```bash
cd ~/civicvoice/backend
npm run seed:load:clean
```

---

## 3. Cara Kerja Skrip

1. **Pengambilan Titik Acak Spasial**: Mengambil poligon aktif dari tabel `service_areas` beserta bounding box-nya (`ST_XMin`, `ST_YMin`, `ST_XMax`, `ST_YMax`), membangkitkan koordinat acak di dalam bounding box, lalu menyaring titik dengan `ST_Covers` sehingga hanya titik yang berada di dalam poligon Kabupaten Grobogan yang disimpan.
2. **Penandaan Tiket `LOAD-`**: Setiap baris diberi nomor tiket unik berformat `LOAD-000001` sampai `LOAD-010000` agar mudah dibedakan dari data demo maupun data asli.
3. **Sisip Per Batch dalam Transaksi**: Data disisipkan per batch sebanyak **500 baris** menggunakan query SQL berparameter di dalam satu transaksi (`BEGIN ... COMMIT`), termasuk pengisian relasi `dispositions` dan `sla_tracking` untuk status yang sudah terdisposisi.
4. **Pembaruan Statistik PostgreSQL**: Setelah transaksi selesai (`COMMIT`), skrip menjalankan `ANALYZE complaints;` agar perencana kueri PostgreSQL/PostGIS memakai statistik terbaru.
5. **Pembersihan Aman (`seed:load:clean`)**: Hanya menghapus baris dengan `ticket_no LIKE 'LOAD-%'` (serta tabel turunannya melalui `ON DELETE CASCADE`), tanpa menyentuh data demo maupun struktur migrasi.
