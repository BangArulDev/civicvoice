'use client';

import { useState } from 'react';
import { resolveMediaUrl } from '@/lib/complaintHelpers';
import { Dialog, Button } from './ui';

export default function ComplaintPhotoGallery({ photos = [], title = 'aduan' }) {
  const [selectedUrl, setSelectedUrl] = useState(null);

  if (!photos || photos.length === 0) {
    return (
      <div className="p-6 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-center text-xs text-gray-600">
        Tidak ada foto bukti yang terlampir pada aduan ini.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {photos.map((photoPath, idx) => {
          const fullUrl = resolveMediaUrl(photoPath);
          const altLabel =
            photos.length > 1
              ? `Foto bukti aduan ${title} (${idx + 1})`
              : `Foto bukti aduan ${title}`;

          return (
            <button
              key={photoPath || idx}
              type="button"
              onClick={() => setSelectedUrl(fullUrl)}
              aria-label={`Perbesar ${altLabel}`}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-gray-200 bg-gray-100"
            >
              <img
                src={fullUrl}
                alt={altLabel}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                loading="lazy"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 text-[11px] font-medium bg-black/75 text-white rounded"
              >
                Foto {idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      <Dialog
        isOpen={Boolean(selectedUrl)}
        onClose={() => setSelectedUrl(null)}
        title={`Pratinjau Foto Bukti Aduan ${title}`}
        size="xl"
      >
        <div className="bg-gray-900 flex items-center justify-center max-h-[75vh] p-2">
          {selectedUrl && (
            <img
              src={selectedUrl}
              alt={`Foto bukti aduan ${title}`}
              className="max-h-[70vh] w-auto object-contain"
            />
          )}
        </div>
        <div className="px-4 py-3 border-t border-gray-200 flex justify-end bg-white">
          <Button type="button" variant="secondary" size="sm" onClick={() => setSelectedUrl(null)}>
            Tutup Pratinjau
          </Button>
        </div>
      </Dialog>
    </>
  );
}
