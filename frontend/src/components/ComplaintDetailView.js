'use client';

import StatusBadge from './StatusBadge';
import ComplaintPhotoGallery from './ComplaintPhotoGallery';
import ReadOnlyMapWrapper from './ReadOnlyMapWrapper';
import StatusTimeline from './StatusTimeline';
import { PRIORITY_LABELS, formatDateTimeId } from '@/lib/complaintHelpers';

export default function ComplaintDetailView({
  complaint,
  categoryName,
  children,
}) {
  const prio = PRIORITY_LABELS[complaint.priority] || {
    label: complaint.priority,
    classes: 'text-gray-700 bg-gray-100 border-gray-200',
  };

  return (
    <div className="space-y-6">
      {/* Header & Ringkasan */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                {complaint.ticketNo}
              </span>
              <StatusBadge status={complaint.status} />
              <span className={`px-2.5 py-0.5 rounded-full text-xs border ${prio.classes}`}>
                Prioritas: {prio.label}
              </span>
              {complaint.isAnonymous && (
                <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600 border border-gray-200">
                  Pelapor Anonim
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 pt-1">
              {complaint.title}
            </h1>
          </div>

          <div className="text-xs text-gray-500 sm:text-right whitespace-nowrap">
            <p>Kategori: <span className="font-semibold text-gray-800">{categoryName || `#${complaint.categoryId}`}</span></p>
            <p className="mt-0.5">Masuk: {formatDateTimeId(complaint.createdAt)}</p>
          </div>
        </div>

        {/* Kronologi */}
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">
            Kronologi Kejadian
          </h2>
          <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
            {complaint.description}
          </p>
        </div>

        {/* Info Disposisi Aktif bila ada */}
        {complaint.disposition && (
          <div className="p-4 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-900 space-y-1">
            <p className="font-bold text-purple-950">Informasi Disposisi Aktif</p>
            <p>
              SKPD Tujuan: <span className="font-semibold">{complaint.disposition.skpdName}</span>
            </p>
            <p>Waktu Disposisi: {formatDateTimeId(complaint.disposition.disposedAt)}</p>
            {complaint.disposition.dueAt && (
              <p>
                Tenggat SLA:{' '}
                <span className="font-semibold">{formatDateTimeId(complaint.disposition.dueAt)}</span>
              </p>
            )}
            {complaint.disposition.note && (
              <p className="pt-1 text-purple-800">Catatan: {complaint.disposition.note}</p>
            )}
          </div>
        )}
      </div>

      {/* Slot Aksi Khusus Peran (Verifikasi/Disposisi atau Return) */}
      {children}

      {/* Foto & Peta */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
            Foto Bukti Aduan
          </h2>
          <ComplaintPhotoGallery photos={complaint.photos} title={complaint.title} />
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Lokasi Kejadian
            </h2>
            {complaint.location && (
              <span className="text-[11px] font-mono text-gray-500">
                {complaint.location.lat?.toFixed(5)}, {complaint.location.lng?.toFixed(5)}
              </span>
            )}
          </div>
          <ReadOnlyMapWrapper
            lat={complaint.location?.lat}
            lng={complaint.location?.lng}
          />
          {complaint.location && (
            <p className="text-xs text-gray-500">
              Sumber titik: <span className="font-medium capitalize">{complaint.location.source}</span>
              {complaint.location.accuracyM !== null && complaint.location.accuracyM !== undefined
                ? ` • Akurasi GPS ±${complaint.location.accuracyM} m`
                : ''}
            </p>
          )}
        </div>
      </div>

      {/* Riwayat Status */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
          Riwayat Status Aduan
        </h2>
        <StatusTimeline history={complaint.history || []} />
      </div>
    </div>
  );
}
