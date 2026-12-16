'use client';

import dynamic from 'next/dynamic';

const HeatmapMap = dynamic(() => import('./HeatmapMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[320px] sm:h-[400px] lg:h-[440px] rounded-lg bg-gray-100 border border-gray-200 flex flex-col items-center justify-center text-gray-700">
      <div className="w-8 h-8 border-3 border-emerald-700 border-t-transparent rounded-full animate-spin mb-2" />
      <span className="text-xs font-medium">Memuat peta sebaran heatmap Grobogan...</span>
    </div>
  ),
});

export default function HeatmapMapWrapper(props) {
  return <HeatmapMap {...props} />;
}
