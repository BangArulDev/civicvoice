import Link from 'next/link';
import { buttonClasses } from '@/components/ui/buttonStyles';

export const metadata = {
  title: 'Halaman Tidak Ditemukan (404)',
  description: 'Halaman yang Anda cari tidak tersedia pada layanan pengaduan CivicVoice Kabupaten Grobogan.',
};

export default function NotFound() {
  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-xl border border-gray-200 shadow-sm p-6 sm:p-8 text-center space-y-4">
        <div
          aria-hidden="true"
          className="w-16 h-16 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center justify-center mx-auto text-2xl font-extrabold"
        >
          404
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          Maaf, alamat halaman yang Anda buka tidak tersedia atau telah dipindahkan.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link href="/" className={buttonClasses({ variant: 'primary', size: 'md' })}>
            Kembali ke Beranda
          </Link>
          <Link href="/transparansi" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
            Lihat Transparansi Publik
          </Link>
        </div>
      </div>
    </div>
  );
}
