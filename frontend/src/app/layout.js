import { Suspense } from 'react';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata = {
  title: {
    default: 'CivicVoice — Pengaduan Publik Kabupaten Grobogan',
    template: '%s | CivicVoice',
  },
  description:
    'Platform pengaduan publik dan aspirasi warga berbasis geotagging untuk wilayah Kabupaten Grobogan, Jawa Tengah.',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="h-full">
      <body className="min-h-full flex flex-col bg-gray-50 text-gray-900 antialiased font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-emerald-800 focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          Lewati ke konten utama
        </a>
        <AuthProvider>
          <header>
            <Suspense fallback={<div className="h-16 bg-white border-b border-gray-200" />}>
              <Navbar />
            </Suspense>
          </header>
          <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col focus:outline-none">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
