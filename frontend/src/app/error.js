'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button, buttonClasses } from '@/components/ui';

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error('[CIVICVOICE UI ERROR]', error);
  }, [error]);

  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
      <div
        role="alert"
        className="max-w-md w-full bg-white rounded-xl border border-red-200 shadow-sm p-6 sm:p-8 text-center space-y-4"
      >
        <div
          aria-hidden="true"
          className="w-16 h-16 rounded-full bg-red-100 text-red-800 border border-red-300 flex items-center justify-center mx-auto text-2xl font-extrabold"
        >
          !
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
          Terjadi Kesalahan Sistem
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          Maaf, halaman mengalami gangguan sementara saat memuat data. Anda dapat mencoba memuat ulang atau kembali ke beranda.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button type="button" variant="primary" onClick={() => reset()}>
            Coba Muat Ulang
          </Button>
          <Link href="/" className={buttonClasses({ variant: 'secondary', size: 'md' })}>
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  );
}
