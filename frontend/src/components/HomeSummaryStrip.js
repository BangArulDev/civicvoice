'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { formatDurationHoursId } from '@/lib/complaintHelpers';

export default function HomeSummaryStrip() {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/public/summary', { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setSummary(res);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <section className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-12">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Ringkasan Kinerja Publik</h2>
            <p className="text-xs sm:text-sm text-gray-600">
              Data terbuka penanganan aduan masyarakat di Kabupaten Grobogan
            </p>
          </div>

          <Link
            href="/transparansi"
            className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition"
          >
            <span>Lihat Dashboard Transparansi</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-pulse">
            {[1, 2, 3].map((n) => (
              <div key={n} className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
                <div className="h-3 w-28 bg-gray-200 rounded" />
                <div className="h-7 w-20 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Total Aduan Ditangani
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 mt-1">
                {(summary?.totalComplaints ?? 0).toLocaleString('id-ID')}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Persentase Selesai
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-blue-800 mt-1">
                {summary?.resolvedPercent ?? 0}%
              </p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100">
              <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Rata-rata Penanganan
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-amber-800 mt-1">
                {formatDurationHoursId(summary?.avgResolutionHours ?? 0)}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
