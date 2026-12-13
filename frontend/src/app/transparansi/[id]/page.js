'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import ReadOnlyMapWrapper from '@/components/ReadOnlyMapWrapper';
import ComplaintPhotoGallery from '@/components/ComplaintPhotoGallery';
import { apiFetch } from '@/lib/api';
import { formatDateTimeId } from '@/lib/complaintHelpers';

export default function PublicComplaintDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <PublicComplaintDetailContent />
    </Suspense>
  );
}

function PublicComplaintDetailContent() {
  const params = useParams();
  const complaintId = params?.id;

  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!complaintId) return undefined;

    const controller = new AbortController();
    apiFetch(`/public/complaints/${complaintId}`, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setDetail(res);
        setErrorMessage('');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        if (err.status === 404 || err.status === 422) {
          setErrorMessage('Aduan tidak ditemukan atau belum selesai');
        } else {
          setErrorMessage(err.message || 'Gagal memuat detail aduan publik.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [complaintId]);

  return (
    <div className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <Link
          href="/transparansi"
          className="inline-flex items-center text-xs font-semibold text-gray-600 hover:text-emerald-700 transition"
        >
          &larr; Kembali ke Dashboard Transparansi
        </Link>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 space-y-4 animate-pulse">
          <div className="h-6 w-2/3 bg-gray-200 rounded" />
          <div className="h-4 w-1/3 bg-gray-100 rounded" />
          <div className="h-64 w-full bg-gray-100 rounded-lg" />
        </div>
      ) : errorMessage ? (
        <div className="bg-white rounded-xl border border-red-200 p-8 text-center space-y-3">
          <p className="text-base font-bold text-red-700">{errorMessage}</p>
          <Link
            href="/transparansi"
            className="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition"
          >
            Lihat Daftar Aduan Selesai
          </Link>
        </div>
      ) : detail ? (
        <>
          {/* Ringkasan Detail Publik */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs sm:text-sm font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                {detail.ticketNo}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Selesai
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">{detail.title}</h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gray-100 text-xs text-gray-600">
              <div>
                <span className="text-gray-400 block">Kategori</span>
                <span className="font-semibold text-gray-800">{detail.category}</span>
              </div>
              <div>
                <span className="text-gray-400 block">SKPD Penindaklanjut</span>
                <span className="font-semibold text-gray-800">{detail.skpdName}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Tanggal Selesai</span>
                <span className="font-semibold text-gray-800">
                  {formatDateTimeId(detail.resolvedAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Perbandingan Foto Sebelum dan Sesudah (berdampingan di layar besar, bertumpuk di layar kecil) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Sebelum
                </h2>
                <span className="text-[11px] font-medium text-gray-500">Foto Laporan Awal</span>
              </div>
              <ComplaintPhotoGallery photos={detail.beforePhotos || []} title="Foto Sebelum" />
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-emerald-800 uppercase tracking-wider">
                  Sesudah
                </h2>
                <span className="text-[11px] font-medium text-emerald-700">
                  Foto Bukti Penyelesaian
                </span>
              </div>
              <ComplaintPhotoGallery photos={detail.afterPhotos || []} title="Foto Sesudah" />
            </div>
          </div>

          {/* Peta Lokasi (Koordinat Dibulatkan) */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                  Lokasi Perkiraan
                </h2>
                <p className="text-xs text-gray-500">
                  Koordinat dibulatkan 3 desimal (~110 m) untuk melindungi privasi pelapor.
                </p>
              </div>
              {detail.location && (
                <span className="text-xs font-mono text-gray-500">
                  {detail.location.lat}, {detail.location.lng}
                </span>
              )}
            </div>

            <ReadOnlyMapWrapper lat={detail.location?.lat} lng={detail.location?.lng} />
          </div>
        </>
      ) : null}
    </div>
  );
}
