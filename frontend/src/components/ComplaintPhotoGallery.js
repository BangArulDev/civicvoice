'use client';

import { useState } from 'react';
import { resolveMediaUrl } from '@/lib/complaintHelpers';

export default function ComplaintPhotoGallery({ photos = [], title = 'Foto Aduan' }) {
  const [selectedUrl, setSelectedUrl] = useState(null);

  if (!photos || photos.length === 0) {
    return (
      <div className="p-6 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-center text-xs text-gray-500">
        Tidak ada foto bukti yang terlampir pada aduan ini.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {photos.map((photoPath, idx) => {
          const fullUrl = resolveMediaUrl(photoPath);
          return (
            <button
              key={photoPath || idx}
              type="button"
              onClick={() => setSelectedUrl(fullUrl)}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-gray-200 bg-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <img
                src={fullUrl}
                alt={`${title} - foto ${idx + 1}`}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                loading="lazy"
              />
              <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 text-[10px] font-medium bg-black/60 text-white rounded">
                Foto {idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {selectedUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-xl overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-200">
              <span className="text-xs font-semibold text-gray-700">Pratinjau Foto Bukti</span>
              <button
                type="button"
                onClick={() => setSelectedUrl(null)}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 px-2 py-1"
              >
                Tutup
              </button>
            </div>
            <div className="bg-gray-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={selectedUrl}
                alt="Pratinjau foto aduan"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
