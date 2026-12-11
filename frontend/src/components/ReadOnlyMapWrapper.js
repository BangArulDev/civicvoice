'use client';

import dynamic from 'next/dynamic';

// Peta Leaflet wajib dimuat dengan ssr: false agar tidak dijalankan di server Node.js
const ReadOnlyMap = dynamic(() => import('./ReadOnlyMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-64 sm:h-72 rounded-lg bg-gray-100 border border-gray-200 flex flex-col items-center justify-center text-gray-500">
      <div className="w-7 h-7 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2" />
      <span className="text-xs font-medium">Memuat peta lokasi aduan...</span>
    </div>
  ),
});

export default function ReadOnlyMapWrapper(props) {
  return <ReadOnlyMap {...props} />;
}
