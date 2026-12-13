const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const pool = require('../pool');
const config = require('../../common/config');

/**
 * Titik koordinat pusat perkiraan untuk 8 kecamatan utama di Kabupaten Grobogan.
 * CATATAN PENTING:
 * Koordinat pusat kecamatan di bawah ini adalah perkiraan titik representatif
 * untuk simulasi sebaran aduan publik saat demo MVP.
 */
const KECAMATAN_CENTERS = [
  { name: 'Purwodadi', lat: -7.0881, lng: 110.9167 },
  { name: 'Godong', lat: -7.0542, lng: 110.7604 },
  { name: 'Gubug', lat: -7.0526, lng: 110.6558 },
  { name: 'Toroh', lat: -7.1362, lng: 110.9115 },
  { name: 'Wirosari', lat: -7.1089, lng: 111.1098 },
  { name: 'Pulokulon', lat: -7.1681, lng: 111.0825 },
  { name: 'Geyer', lat: -7.2183, lng: 110.9022 },
  { name: 'Tawangharjo', lat: -7.0782, lng: 111.0125 },
];

/**
 * Menghasilkan koordinat acak dalam radius ~3 km dari pusat kecamatan.
 * Setiap koordinat WAJIB divalidasi dengan ST_Covers terhadap service_areas.
 * Jika berada di luar wilayah Grobogan, titik dibuang dan di-generate ulang.
 */
async function generateValidCoordinate(center, client) {
  const maxRadiusKm = 3.0;
  let attempts = 0;

  while (attempts < 50) {
    attempts++;
    // Distribusi titik acak dalam lingkaran 2D (uniform disk)
    const radius = Math.sqrt(Math.random()) * maxRadiusKm;
    const angle = Math.random() * 2 * Math.PI;

    // 1 derajat lintang ~ 111 km, bujur disesuaikan kosinus lintang
    const deltaLat = (radius / 111.0) * Math.sin(angle);
    const deltaLng =
      (radius / (111.0 * Math.cos((center.lat * Math.PI) / 180))) * Math.cos(angle);

    const candidateLat = parseFloat((center.lat + deltaLat).toFixed(6));
    const candidateLng = parseFloat((center.lng + deltaLng).toFixed(6));

    // Periksa apakah titik berada di dalam batas administratif resmi Kabupaten Grobogan
    const checkRes = await client.query(
      `SELECT EXISTS (
         SELECT 1 FROM service_areas
         WHERE is_active = TRUE
           AND ST_Covers(geom, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)
       ) AS inside;`,
      [candidateLng, candidateLat]
    );

    if (checkRes.rows[0]?.inside) {
      return { lat: candidateLat, lng: candidateLng };
    }
  }

  // Fallback ke titik pusat kecamatan jika loop melebihi 50 iterasi
  return { lat: center.lat, lng: center.lng };
}

/**
 * Template narasi realistis per kategori aduan publik di Kabupaten Grobogan.
 */
const COMPLAINT_TEMPLATES = {
  'Jalan Rusak': [
    {
      title: 'Aspal Berlubang Cukup Parah di Jalur Penghubung Kecamatan {kecamatan}',
      desc: 'Permukaan aspal terkelupas dan berlubang sedalam sekitar 15 cm. Saat hujan jalanan tergenang air keruh sehingga sering membuat pengendara motor terperosok dan terjatuh.',
    },
    {
      title: 'Bahu Jalan Amblas Dekat Jembatan Irigasi di {kecamatan}',
      desc: 'Bahu jalan di dekat jembatan saluran irigasi terkikis arus air dan amblas sedalam 30 cm. Sudah dipasang penanda darurat dari bambu, perlu penanganan bronjong segera.',
    },
    {
      title: 'Kerusakan Jalan Beton Retak Membahayakan Pengendara di {kecamatan}',
      desc: 'Lempengan cor beton jalan utama patah dan mencuat setinggi 10 cm. Kendaraan berkecepatan sedang rawan mengalami pecah ban atau terpelanting.',
    },
    {
      title: 'Jalan Utama {kecamatan} Bergelombang Parah Akibat Muatan Berat',
      desc: 'Kondisi jalan bergelombang dan berlubang memanjang di lajur kiri. Jalur ini merupakan akses vital warga menuju pasar dan fasilitas kesehatan.',
    },
    {
      title: 'Paving Block Jalan Lingkungan Lepas dan Berserakan di {kecamatan}',
      desc: 'Akses jalan desa dengan konstruksi paving block banyak yang ambrol dan hilang terbawa aliran air hujan, menyulitkan mobilitas warga dan anak sekolah.',
    },
  ],
  'Sampah Menumpuk': [
    {
      title: 'Tumpukan Sampah Liar Meluber ke Bahu Jalan di {kecamatan}',
      desc: 'Timbunan kantong plastik, sampah pasar, dan sisa makanan menumpuk setinggi 1 meter di pinggir jalan utama. Menimbulkan aroma busuk menyengat dan mengundang lalat.',
    },
    {
      title: 'Tempat Pembuangan Sampah Liar Mencemari Saluran Air {kecamatan}',
      desc: 'Banyak warga luar membuang sampah karungan langsung ke saluran irigasi sekunder. Aliran air tersumbat dan memicu luapan air kotor ke pemukiman saat hujan lebat.',
    },
    {
      title: 'Sampah Pasar Tradisional Menumpuk Tidak Diangkut di {kecamatan}',
      desc: 'Bak penampungan sampah sementara di area pasar meluber hingga memakan separuh jalan desa. Sudah 4 hari truk pengangkut sampah belum datang mengangkut.',
    },
    {
      title: 'Limbah Plastik dan Sampah Rumah Tangga Dibuang di Lahan Terbuka {kecamatan}',
      desc: 'Lahan kosong di pinggir perkebunan dijadikan tempat pembuangan liar oleh oknum tak bertanggung jawab. Warga memohon pemasangan papan peringatan tegas.',
    },
    {
      title: 'Tumpukan Sampah Ranting dan Kresek Menutup Drainase di {kecamatan}',
      desc: 'Saluran drainase depan pemukiman penuh dengan endapan sampah organik dan plastik, mengakibatkan genangan air setinggi mata kaki saat hujan deras.',
    },
  ],
  'Lampu Penerangan Mati': [
    {
      title: 'Lampu Penerangan Jalan Umum (LPJU) Padam di Tikungan Rawan {kecamatan}',
      desc: 'Empat titik lampu penerangan jalan umum padam sejak satu pekan terakhir. Kawasan tikungan tajam menjadi gelap gulita dan rawan terjadi kecelakaan malam hari.',
    },
    {
      title: 'Tiang Lampu Jalan Mati di Depan Sekolah Dasar {kecamatan}',
      desc: 'Lampu penerangan tepat di depan gerbang sekolah padam total. Lokasi ini ramai lalu lalang anak-anak dan warga yang beraktivitas di musala pada malam hari.',
    },
    {
      title: 'Kabel Lampu Penerangan Kendur Menjuntai di Jalan Raya {kecamatan}',
      desc: 'Kabel suplai daya lampu jalan terlepas dari klem tiang dan menjuntai cukup rendah, membahayakan truk bermuatan tinggi dan lampu dalam kondisi tidak menyala.',
    },
    {
      title: 'Lampu Jalan Berkedip dan Padam Total Sepanjang Jalur {kecamatan}',
      desc: 'Bohlam lampu LPJU merkuri berkedip tidak stabil lalu mati. Kondisi jalur persawahan yang sepi memerlukan penerangan yang memadai.',
    },
    {
      title: 'Deretan Lampu Penerangan Menuju Jembatan {kecamatan} Mati',
      desc: 'Akses jembatan penghubung antar-desa sangat gelap karena tiga tiang lampu berturut-turut tidak menyala, diduga sekring pada boks panel putus.',
    },
  ],
  'Ketertiban/Parkir Liar': [
    {
      title: 'Parkir Liar Truk Tronton Memakan Badan Jalan Sempit di {kecamatan}',
      desc: 'Deretan truk ekspedisi parkir inap di pinggir jalan raya tanpa penerangan atau rambu darurat. Mengganggu kelancaran arus lalu lintas pada jam sibuk pagi hari.',
    },
    {
      title: 'Lapak PKL Liar Menutup Akses Trotoar Pejalan Kaki di {kecamatan}',
      desc: 'Pedagang kaki lima mendirikan lapak semi-permanen tepat di atas trotoar, memaksa pejalan kaki dan lansia berjalan di tepi aspal jalan yang ramai kendaraan.',
    },
    {
      title: 'Parkir Sembarangan Pengunjung Toko Menyebabkan Macet di {kecamatan}',
      desc: 'Kendaraan roda empat parkir berlapis di depan pertokoan tanpa juru parkir resmi, menghalangi lajur kendaraan lain dan memicu kemacetan panjang.',
    },
    {
      title: 'Tumpukan Pasir dan Material Proyek Memakan Bahu Jalan di {kecamatan}',
      desc: 'Material pasir dan batu kali dibiarkan menumpuk di badan jalan tanpa penutup terpal atau rambu penanda, sudah menyebabkan pengendara motor tergelincir.',
    },
    {
      title: 'Spanduk Promosi Liar Roboh Melintang di Atas Jalan {kecamatan}',
      desc: 'Baliho komersial tanpa izin roboh dan bambu penyangganya melintang di atas jalan raya, sangat membahayakan pengendara sepeda motor yang melintas.',
    },
  ],
};

/**
 * Palet warna per kategori untuk pembuatan foto placeholder lokal dengan Sharp.
 */
const CATEGORY_COLORS = {
  1: { bg: '#1e3a8a', accent: '#3b82f6', label: 'Infrastruktur Jalan' }, // Blue
  2: { bg: '#14532d', accent: '#22c55e', label: 'Kebersihan & Sampah' }, // Green
  3: { bg: '#78350f', accent: '#f59e0b', label: 'Penerangan Jalan' }, // Amber
  4: { bg: '#581c87', accent: '#a855f7', label: 'Ketertiban Umum' }, // Purple
};

function escapeXml(unsafe) {
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Menghasilkan buffer JPEG gambar placeholder lokal menggunakan Sharp & SVG.
 * Tanpa mengunduh dari internet sama sekali.
 */
async function generateCategoryPhotos(categories) {
  const photoMap = {};

  for (const cat of categories) {
    const color = CATEGORY_COLORS[cat.id] || {
      bg: '#1e293b',
      accent: '#64748b',
      label: cat.name,
    };

    const categoryTitle = escapeXml(cat.name.toUpperCase());

    const svg = `
      <svg width="1200" height="900" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad-${cat.id}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${color.bg};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${color.accent};stop-opacity:0.85" />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#grad-${cat.id})" />
        <rect x="50" y="50" width="1100" height="800" rx="24" fill="none" stroke="#ffffff" stroke-width="4" stroke-opacity="0.3" />
        
        <!-- Badge Tag -->
        <rect x="100" y="100" width="300" height="50" rx="12" fill="#ffffff" fill-opacity="0.2" />
        <text x="250" y="133" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">
          CIVICVOICE GROBOGAN
        </text>

        <!-- Nama Kategori Utama -->
        <text x="600" y="420" font-family="Arial, sans-serif" font-size="58" font-weight="bold" fill="#ffffff" text-anchor="middle">
          ${categoryTitle}
        </text>

        <!-- Keterangan Subtitle -->
        <text x="600" y="490" font-family="Arial, sans-serif" font-size="26" fill="#f1f5f9" text-anchor="middle">
          Dokumentasi Bukti Aduan Lapangan (Simulasi Demo MVP)
        </text>
        <text x="600" y="540" font-family="Arial, sans-serif" font-size="20" fill="#cbd5e1" text-anchor="middle">
          Foto diproses otomatis secara lokal dengan Sharp (EXIF Sanitized)
        </text>

        <!-- Footer Bar -->
        <rect x="50" y="770" width="1100" height="80" rx="12" fill="#000000" fill-opacity="0.3" />
        <text x="600" y="818" font-family="Arial, sans-serif" font-size="20" fill="#94a3b8" text-anchor="middle">
          Wilayah Layanan Kabupaten Grobogan, Jawa Tengah &#8226; Koordinat Geotagged
        </text>
      </svg>
    `;

    // Gambar Utama (1200x900 JPEG kualitas 85)
    const mainBuffer = await sharp(Buffer.from(svg))
      .jpeg({ quality: 85 })
      .toBuffer();

    // Gambar Thumbnail (320x240 JPEG kualitas 80)
    const thumbBuffer = await sharp(Buffer.from(svg))
      .resize(320, 240)
      .jpeg({ quality: 80 })
      .toBuffer();

    photoMap[cat.id] = { mainBuffer, thumbBuffer };
  }

  return photoMap;
}

/**
 * Menghasilkan buffer JPEG placeholder untuk foto bukti penyelesaian dengan Sharp.
 */
async function generateEvidencePhoto() {
  const svg = `
    <svg width="1200" height="900" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad-evidence" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:#065f46;stop-opacity:1" />
          <stop offset="100%" style="stop-color:#10b981;stop-opacity:0.9" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#grad-evidence)" />
      <rect x="50" y="50" width="1100" height="800" rx="24" fill="none" stroke="#ffffff" stroke-width="4" stroke-opacity="0.35" />
      <text x="600" y="420" font-family="Arial, sans-serif" font-size="60" font-weight="bold" fill="#ffffff" text-anchor="middle">
        Bukti penyelesaian
      </text>
      <text x="600" y="495" font-family="Arial, sans-serif" font-size="26" fill="#ecfdf5" text-anchor="middle">
        Dokumentasi Tindak Lanjut Petugas SKPD (Simulasi Demo MVP)
      </text>
    </svg>
  `;

  const mainBuffer = await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
  const thumbBuffer = await sharp(Buffer.from(svg)).resize(320, 240).jpeg({ quality: 80 }).toBuffer();

  return { mainBuffer, thumbBuffer };
}

/**
 * Skrip Seeder Data Demo MVP CivicVoice:
 * - 60 Aduan simulasi anonim berawalan nomor tiket CVD-XXXX
 * - Tersebar di 8 kecamatan utama Grobogan
 * - Sebaran status: 20% baru/diverifikasi (12), 20% didisposisi/diterima (12),
 *   25% diproses (15), 35% selesai (21)
 * - Aduan yang sudah didisposisikan memiliki dispositions, sla_tracking (due_at +72 jam),
 *   status_history berurutan, dan resolution_evidence (untuk yang selesai)
 * - Tidak membuat notifikasi
 */
async function seedDemo(customClient = null) {
  const isExternalClient = Boolean(customClient);
  const client = customClient || (await pool.connect());

  try {
    console.log('=== [SEED DEMO] Memulai Pengisian Data Demo MVP CivicVoice (60 Aduan) ===');
    await client.query('BEGIN');

    // 1. Ambil semua kategori aktif beserta pemetaan SKPD utamanya
    const catRes = await client.query(`
      SELECT
        c.id,
        c.name,
        cs.skpd_id AS primary_skpd_id
      FROM categories c
      LEFT JOIN LATERAL (
        SELECT skpd_id
        FROM category_skpd
        WHERE category_id = c.id
        ORDER BY is_primary DESC, skpd_id ASC
        LIMIT 1
      ) cs ON TRUE
      WHERE c.is_active = TRUE
      ORDER BY c.id ASC;
    `);
    const categories = catRes.rows;
    if (categories.length === 0) {
      throw new Error('Tidak ada kategori aduan aktif. Jalankan npm run seed terlebih dahulu.');
    }

    // Ambil ID operator dan petugas SKPD (opsional, untuk referensi history/disposisi)
    const usersRes = await client.query(`
      SELECT u.id, r.name AS role, u.skpd_id
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.is_active = TRUE
      ORDER BY u.created_at ASC;
    `);
    const operatorUser = usersRes.rows.find((u) => u.role === 'operator');
    const skpdUserBySkpdId = {};
    for (const u of usersRes.rows) {
      if (u.role === 'skpd' && u.skpd_id && !skpdUserBySkpdId[u.skpd_id]) {
        skpdUserBySkpdId[u.skpd_id] = u.id;
      }
    }

    // 2. Bersihkan data demo lama (idempoten) termasuk folder foto & bukti
    const oldDemoRes = await client.query(
      "SELECT id FROM complaints WHERE ticket_no LIKE 'CVD-%';"
    );
    if (oldDemoRes.rows.length > 0) {
      console.log(`-> Menghapus ${oldDemoRes.rows.length} aduan demo lama (tiket CVD-*)...`);
      for (const row of oldDemoRes.rows) {
        for (const sub of ['complaints', 'evidence']) {
          const oldDir = path.join(config.uploadDir, sub, row.id);
          if (fs.existsSync(oldDir)) {
            fs.rmSync(oldDir, { recursive: true, force: true });
          }
        }
      }
      await client.query("DELETE FROM complaints WHERE ticket_no LIKE 'CVD-%';");
    }

    // 3. Siapkan buffer foto aduan & bukti penyelesaian dengan Sharp
    console.log('-> Menghasilkan gambar placeholder JPEG dengan Sharp...');
    const categoryPhotos = await generateCategoryPhotos(categories);
    const evidencePhoto = await generateEvidencePhoto();

    // 4. Susun 60 skenario status + kondisi SLA (tepat waktu / terlambat / lewat tenggat)
    // - 12 (20%) baru atau diverifikasi (6 baru, 6 diverifikasi)
    // - 12 (20%) didisposisi atau diterima (6 didisposisi [2 overdue], 6 diterima)
    // - 15 (25%) diproses (15 diproses [2 overdue])
    // - 21 (35%) selesai (17 tepat waktu, 4 terlambat)
    const scenarios = [
      ...Array(6).fill({ status: 'baru', slaMode: 'none' }),
      ...Array(6).fill({ status: 'diverifikasi', slaMode: 'none' }),
      ...Array(4).fill({ status: 'didisposisi', slaMode: 'active' }),
      ...Array(2).fill({ status: 'didisposisi', slaMode: 'overdue' }),
      ...Array(6).fill({ status: 'diterima', slaMode: 'active' }),
      ...Array(13).fill({ status: 'diproses', slaMode: 'active' }),
      ...Array(2).fill({ status: 'diproses', slaMode: 'overdue' }),
      ...Array(17).fill({ status: 'selesai', slaMode: 'ontime' }),
      ...Array(4).fill({ status: 'selesai', slaMode: 'late' }),
    ];

    // Acak urutan skenario agar distribusi antar kategori dan kecamatan merata
    for (let i = scenarios.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [scenarios[i], scenarios[j]] = [scenarios[j], scenarios[i]];
    }

    console.log('-> Menyisipkan 60 aduan demo dengan alur status, disposisi, SLA, dan bukti...');

    const totalComplaints = scenarios.length;
    const now = Date.now();
    const HOUR_MS = 3600000;
    const DAY_MS = 86400000;

    for (let i = 1; i <= totalComplaints; i++) {
      const ticketNo = `CVD-${String(i).padStart(4, '0')}`;
      const { status, slaMode } = scenarios[i - 1];

      const kecamatan = KECAMATAN_CENTERS[(i - 1) % KECAMATAN_CENTERS.length];
      const coord = await generateValidCoordinate(kecamatan, client);
      const category = categories[(i - 1) % categories.length];
      const mappedSkpdId = category.primary_skpd_id || null;

      const templateList = COMPLAINT_TEMPLATES[category.name] || COMPLAINT_TEMPLATES['Jalan Rusak'];
      const template = templateList[(i - 1) % templateList.length];
      const title = template.title.replace('{kecamatan}', kecamatan.name);
      const description = template.desc.replace('{kecamatan}', kecamatan.name);
      const priority = (i % 3) + 1;
      const accuracyM = parseFloat((Math.random() * 15 + 5).toFixed(1));

      // Tentukan createdAt dalam 30 hari terakhir sesuai skenario SLA agar urutan waktu selalu logis
      let createdAtMs;
      if (slaMode === 'active') {
        // Dibuat 8..48 jam lalu sehingga disposedAt + 72 jam masih di masa depan
        const hoursAgo = 8 + ((i * 5) % 40);
        createdAtMs = now - hoursAgo * HOUR_MS;
      } else if (slaMode === 'overdue') {
        // Dibuat 6..18 hari lalu sehingga due_at sudah terlewati (pelanggaran SLA)
        const daysAgo = 6 + (i % 13);
        createdAtMs = now - daysAgo * DAY_MS - ((i * 3) % 12) * HOUR_MS;
      } else if (slaMode === 'late') {
        // Dibuat 7..22 hari lalu agar cukup ruang untuk selesai terlambat (> 72 jam)
        const daysAgo = 7 + (i % 16);
        createdAtMs = now - daysAgo * DAY_MS - ((i * 3) % 12) * HOUR_MS;
      } else if (slaMode === 'ontime') {
        // Dibuat 4..28 hari lalu agar selesai tepat waktu (<= 72 jam) sebelum saat ini
        const daysAgo = 4 + (i % 25);
        createdAtMs = now - daysAgo * DAY_MS - ((i * 3) % 12) * HOUR_MS;
      } else {
        // 'baru' / 'diverifikasi' tersebar dalam 1..28 hari terakhir
        const daysAgo = 1 + (i % 28);
        createdAtMs = now - daysAgo * DAY_MS - ((i * 5) % 18) * HOUR_MS;
      }

      const createdAt = new Date(createdAtMs);
      const isDisposedOrLater = ['didisposisi', 'diterima', 'diproses', 'selesai'].includes(status);
      const complaintSkpdId = isDisposedOrLater ? mappedSkpdId : null;

      // Hitung stempel waktu berurutan setelah createdAt
      const verifiedAt = new Date(createdAtMs + 1 * HOUR_MS);
      const disposedAt = new Date(createdAtMs + 2 * HOUR_MS);
      const dueAt = new Date(disposedAt.getTime() + 72 * HOUR_MS);
      const receivedAt = new Date(disposedAt.getTime() + 2 * HOUR_MS);
      const processedAt = new Date(disposedAt.getTime() + 6 * HOUR_MS);

      let completedAt = null;
      if (status === 'selesai') {
        const completionOffsetHours =
          slaMode === 'late' ? 84 + (i % 24) : 14 + (i % 40); // terlambat: 84-107j (>72j), tepat waktu: 14-53j (<=72j)
        completedAt = new Date(Math.min(now - 60000, disposedAt.getTime() + completionOffsetHours * HOUR_MS));
      }

      const updatedAt = completedAt
        ? completedAt
        : status === 'diproses'
          ? processedAt
          : status === 'diterima'
            ? receivedAt
            : status === 'didisposisi'
              ? disposedAt
              : status === 'diverifikasi'
                ? verifiedAt
                : createdAt;

      const { rows: insertedRows } = await client.query(
        `INSERT INTO complaints (
          ticket_no,
          reporter_id,
          reporter_identity_enc,
          is_anonymous,
          category_id,
          title,
          description,
          location,
          gps_accuracy_m,
          location_source,
          priority,
          status,
          skpd_id,
          created_at,
          updated_at
        )
        VALUES (
          $1, NULL, NULL, TRUE, $2, $3, $4,
          ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography,
          $7, 'auto', $8, $9, $10, $11, $12
        )
        RETURNING id;`,
        [
          ticketNo,
          category.id,
          title,
          description,
          coord.lng,
          coord.lat,
          accuracyM,
          priority,
          status,
          complaintSkpdId,
          createdAt,
          updatedAt,
        ]
      );

      const complaintId = insertedRows[0].id;

      // 5. Simpan foto aduan awal ke UPLOAD_DIR/complaints/<id>
      const complaintDir = path.join(config.uploadDir, 'complaints', complaintId);
      fs.mkdirSync(complaintDir, { recursive: true });

      const photoId = crypto.randomUUID();
      const mainFileName = `${photoId}.jpg`;
      const thumbFileName = `${photoId}_thumb.jpg`;

      const catPhoto = categoryPhotos[category.id] || categoryPhotos[categories[0].id];
      fs.writeFileSync(path.join(complaintDir, mainFileName), catPhoto.mainBuffer);
      fs.writeFileSync(path.join(complaintDir, thumbFileName), catPhoto.thumbBuffer);

      await client.query(
        `INSERT INTO complaint_photos (complaint_id, photo_url, caption, created_at)
         VALUES ($1, $2, $3, $4);`,
        [
          complaintId,
          `/uploads/complaints/${complaintId}/${mainFileName}`,
          `Foto Simulasi - ${category.name}`,
          createdAt,
        ]
      );

      // 6. Buat dispositions, sla_tracking, dan resolution_evidence bila relevan
      const opId = operatorUser ? operatorUser.id : null;
      const skpdOfficerId = mappedSkpdId ? skpdUserBySkpdId[mappedSkpdId] || null : null;

      if (isDisposedOrLater && mappedSkpdId) {
        await client.query(
          `INSERT INTO dispositions (complaint_id, skpd_id, operator_id, note, disposed_at)
           VALUES ($1, $2, $3, $4, $5);`,
          [
            complaintId,
            mappedSkpdId,
            opId,
            'Disposisi simulasi demo berdasarkan pemetaan kategori.',
            disposedAt,
          ]
        );

        const breachedAt = slaMode === 'overdue' ? new Date(dueAt.getTime() + 15 * 60000) : null;
        await client.query(
          `INSERT INTO sla_tracking (complaint_id, due_at, breached_at, completed_at)
           VALUES ($1, $2, $3, $4);`,
          [complaintId, dueAt, breachedAt, completedAt]
        );
      }

      if (status === 'selesai') {
        const evidenceCount = (i % 2) + 1; // 1 sampai 2 bukti penyelesaian
        const evidenceDir = path.join(config.uploadDir, 'evidence', complaintId);
        fs.mkdirSync(evidenceDir, { recursive: true });

        for (let eIdx = 1; eIdx <= evidenceCount; eIdx++) {
          const evUuid = crypto.randomUUID();
          const evMainName = `${evUuid}.jpg`;
          const evThumbName = `${evUuid}_thumb.jpg`;

          fs.writeFileSync(path.join(evidenceDir, evMainName), evidencePhoto.mainBuffer);
          fs.writeFileSync(path.join(evidenceDir, evThumbName), evidencePhoto.thumbBuffer);

          await client.query(
            `INSERT INTO resolution_evidence (complaint_id, uploaded_by, photo_url, thumb_url, note, created_at)
             VALUES ($1, $2, $3, $4, $5, $6);`,
            [
              complaintId,
              skpdOfficerId,
              `/uploads/evidence/${complaintId}/${evMainName}`,
              `/uploads/evidence/${complaintId}/${evThumbName}`,
              `Bukti penyelesaian penanganan lapangan #${eIdx}`,
              new Date(completedAt.getTime() - 15 * 60000),
            ]
          );
        }
      }

      // 7. Riwayat status berurutan dan logis
      await client.query(
        `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
         VALUES ($1, 'baru', NULL, 'Aduan berhasil dibuat oleh warga dan masuk antrean triase.', $2);`,
        [complaintId, createdAt]
      );

      if (['diverifikasi', 'didisposisi', 'diterima', 'diproses', 'selesai'].includes(status)) {
        await client.query(
          `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
           VALUES ($1, 'diverifikasi', $2, 'Aduan telah diverifikasi oleh operator.', $3);`,
          [complaintId, opId, verifiedAt]
        );
      }

      if (isDisposedOrLater) {
        await client.query(
          `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
           VALUES ($1, 'didisposisi', $2, 'Aduan didisposisikan ke SKPD berwenang.', $3);`,
          [complaintId, opId, disposedAt]
        );
      }

      if (['diterima', 'diproses', 'selesai'].includes(status)) {
        await client.query(
          `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
           VALUES ($1, 'diterima', $2, 'Tugas diterima oleh petugas SKPD.', $3);`,
          [complaintId, skpdOfficerId, receivedAt]
        );
      }

      if (['diproses', 'selesai'].includes(status)) {
        await client.query(
          `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
           VALUES ($1, 'diproses', $2, 'Petugas SKPD sedang melakukan penanganan di lapangan.', $3);`,
          [complaintId, skpdOfficerId, processedAt]
        );
      }

      if (status === 'selesai') {
        await client.query(
          `INSERT INTO status_history (complaint_id, status, changed_by, note, created_at)
           VALUES ($1, 'selesai', $2, 'Penanganan selesai dan foto bukti telah diunggah.', $3);`,
          [complaintId, skpdOfficerId, completedAt]
        );
      }
    }

    await client.query('COMMIT');
    console.log('=== [SEED DEMO] Berhasil menyisipkan 60 aduan simulasi demo MVP! ===');
    console.log('   - 12 aduan baru / diverifikasi (20%)');
    console.log('   - 12 aduan didisposisi / diterima (20%, termasuk pelanggaran SLA aktif)');
    console.log('   - 15 aduan diproses (25%, termasuk pelanggaran SLA aktif)');
    console.log('   - 21 aduan selesai (35%: 17 tepat waktu, 4 terlambat, masing-masing 1-2 bukti)');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Fatal error saat seeding data demo:', error.message);
    throw error;
  } finally {
    if (!isExternalClient) {
      client.release();
    }
  }
}

if (require.main === module) {
  seedDemo()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

module.exports = seedDemo;
