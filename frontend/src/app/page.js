import Link from 'next/link';
import HomeSummaryStrip from '@/components/HomeSummaryStrip';
import { buttonClasses } from '@/components/ui/buttonStyles';

export const metadata = {
  title: 'Beranda',
  description:
    'Sampaikan pengaduan publik berbasis geotagging di Kabupaten Grobogan secara transparan dan terpantau.',
};

export default function HomePage() {
  return (
    <div className="flex-1 flex flex-col justify-center">
      {/* Hero Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900 border border-emerald-200 mb-6">
          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-700" />
          Wilayah Layanan Kabupaten Grobogan
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold text-gray-900 tracking-tight leading-tight mb-4">
          Sampaikan Aduan Publik dengan{' '}
          <span className="text-emerald-700">Geotagging Presisi</span>
        </h1>

        <p className="text-base sm:text-lg text-gray-700 max-w-2xl mx-auto mb-8 sm:mb-10 leading-relaxed">
          CivicVoice memfasilitasi warga Kabupaten Grobogan untuk melaporkan jalan rusak, tumpukan
          sampah, lampu penerangan padam, dan gangguan ketertiban secara transparan, akurat, dan dapat
          dilacak kapan saja.
        </p>

        {/* Call to Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto">
          <Link
            href="/aduan/baru"
            className={buttonClasses({
              variant: 'primary',
              size: 'lg',
              className: 'w-full sm:w-auto px-6 py-3.5 shadow-md hover:shadow-lg',
            })}
          >
            <span>Buat Aduan Sekarang</span>
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M14 5l7 7m0 0l-7 7m7-7H3"
              />
            </svg>
          </Link>

          <Link
            href="/lacak"
            className={buttonClasses({
              variant: 'secondary',
              size: 'lg',
              className: 'w-full sm:w-auto px-6 py-3.5',
            })}
          >
            Lacak Status Tiket
          </Link>
        </div>
      </section>

      {/* Ringkasan Transparansi Publik */}
      <HomeSummaryStrip />

      {/* Feature Highlights */}
      <section className="bg-white border-t border-gray-200 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          <div className="p-6 rounded-xl border border-gray-200 bg-gray-50 hover:bg-white hover:shadow-md transition">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center text-xl font-bold mb-4"
            >
              📍
            </div>
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Validasi Lokasi Geospasial
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Titik lokasi aduan divalidasi langsung menggunakan PostGIS untuk memastikan berada di dalam
              batas resmi wilayah Kabupaten Grobogan dengan toleransi akurasi GPS yang presisi.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-gray-200 bg-gray-50 hover:bg-white hover:shadow-md transition">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center text-xl font-bold mb-4"
            >
              🛡️
            </div>
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Jaminan Privasi Anonim
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Pelapor dapat memilih mode anonim. Identitas akun dienkripsi dengan standar AES-256-GCM
              dan tidak pernah dibocorkan pada data maupun respons publik.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-gray-200 bg-gray-50 hover:bg-white hover:shadow-md transition">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-purple-100 text-purple-800 flex items-center justify-center text-xl font-bold mb-4"
            >
              ⏱️
            </div>
            <h2 className="text-base font-bold text-gray-900 mb-2">
              Pelacakan Transparan &amp; SLA
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Setiap aduan mendapatkan nomor tiket unik untuk melacak linimasa penanganan dari verifikasi
              operator, disposisi ke dinas terkait (SKPD), hingga pengunggahan bukti selesai.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
