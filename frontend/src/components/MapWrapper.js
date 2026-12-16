'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

function MapLoadingBox({ label }) {
  return (
    <div className="w-full h-full rounded-lg bg-gray-100 border border-gray-200 flex flex-col items-center justify-center text-gray-700 px-4 text-center">
      <div
        aria-hidden="true"
        className="w-8 h-8 border-3 border-emerald-700 border-t-transparent rounded-full animate-spin mb-2"
      />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

/**
 * Peta Leaflet wajib dimuat dengan ssr: false karena memanipulasi DOM browser secara langsung
 * dan bergantung pada objek global `window` serta `document` yang tidak tersedia pada runtime server Node.js.
 */
const MapPicker = dynamic(() => import('./MapPicker'), {
  ssr: false,
  loading: () => <MapLoadingBox label="Memuat peta interaktif Purwodadi..." />,
});

export default function MapWrapper({ forceLoad = false, ...props }) {
  const [hasInteracted, setHasInteracted] = useState(false);
  const shouldLoadMap = forceLoad || hasInteracted;

  // Muat Leaflet hanya setelah pengguna berinteraksi (scroll/sentuh/ketik) agar render awal formulir ringan
  useEffect(() => {
    if (shouldLoadMap) return undefined;

    const triggerLoad = () => setHasInteracted(true);
    window.addEventListener('scroll', triggerLoad, { once: true, passive: true });
    window.addEventListener('pointerdown', triggerLoad, { once: true, passive: true });
    window.addEventListener('keydown', triggerLoad, { once: true, passive: true });

    return () => {
      window.removeEventListener('scroll', triggerLoad);
      window.removeEventListener('pointerdown', triggerLoad);
      window.removeEventListener('keydown', triggerLoad);
    };
  }, [shouldLoadMap]);

  return (
    <div className="w-full h-72 sm:h-80 md:h-96 min-h-[288px]">
      {shouldLoadMap ? (
        <MapPicker {...props} />
      ) : (
        <div className="w-full h-full rounded-lg bg-gray-100 border border-gray-200 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-xs sm:text-sm text-gray-700 max-w-sm">
            Peta interaktif akan dimuat otomatis saat Anda menggulir atau mengisi formulir.
          </p>
          <button
            type="button"
            onClick={() => setHasInteracted(true)}
            className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition"
          >
            Muat Peta Interaktif Sekarang
          </button>
        </div>
      )}
    </div>
  );
}
