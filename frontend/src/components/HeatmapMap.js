'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const PURWODADI_CENTER = [-7.0881, 110.9167];
const DEFAULT_ZOOM = 10;

// Batas minimal skala, supaya satu aduan tunggal tidak langsung berwarna "Sangat Padat"
const MIN_SCALE = 4;

// Mengubah sel grid menjadi titik [lat, lng, jumlah] dan nilai tertinggi untuk skala warna
function toHeatData(cells) {
  const points = cells.map((c) => [c.lat, c.lng, Number(c.count) || 1]);
  const max = Math.max(MIN_SCALE, ...points.map((point) => point[2]));
  return { points, max };
}

export default function HeatmapMap({ cells = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const heatLayerRef = useRef(null);
  const cellsRef = useRef(cells);

  useEffect(() => {
    cellsRef.current = cells;
  }, [cells]);

  // 1. Inisialisasi peta Leaflet & layer heatmap hanya satu kali saat mount
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    let isMounted = true;

    const map = L.map(containerRef.current, {
      center: PURWODADI_CENTER,
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      opacity: 0.6, // peta dasar dipudarkan agar warna kepadatan lebih menonjol
    }).addTo(map);

    mapRef.current = map;

    // Impor leaflet.heat hanya di sisi klien setelah L tersedia di window
    if (typeof window !== 'undefined') {
      window.L = L;
      import('leaflet.heat')
        .then(() => {
          if (!isMounted || !mapRef.current || typeof L.heatLayer !== 'function') return;

          const { points, max } = toHeatData(cellsRef.current || []);

          const layer = L.heatLayer(points, {
            radius: 26,
            blur: 18,
            // leaflet.heat membagi dua intensitas untuk tiap tingkat zoom di bawah maxZoom.
            // Cukup satu tingkat di atas zoom awal: warna tetap jelas, tetapi sel yang
            // berdekatan tidak langsung menumpuk menjadi merah.
            maxZoom: DEFAULT_ZOOM + 1,
            minOpacity: 0.4,
            max,
            gradient: {
              0.4: '#22c55e',
              0.6: '#eab308',
              0.8: '#f97316',
              1.0: '#dc2626',
            },
          });

          layer.addTo(mapRef.current);
          heatLayerRef.current = layer;
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
      if (heatLayerRef.current && mapRef.current) {
        mapRef.current.removeLayer(heatLayerRef.current);
      }
      heatLayerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // 2. Perbarui data lapisan heatmap tanpa membuat ulang instance peta
  useEffect(() => {
    const layer = heatLayerRef.current;
    if (!layer) return;

    const { points, max } = toHeatData(cells);

    layer.setOptions({ max });
    layer.setLatLngs(points);
  }, [cells]);

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        role="region"
        aria-label="Peta sebaran kepadatan aduan publik Kabupaten Grobogan"
        className="w-full h-[320px] sm:h-[400px] lg:h-[440px] rounded-lg overflow-hidden border border-gray-200 relative z-0"
      />

      {/* Legenda sederhana intensitas aduan */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 px-1">
        <span className="font-medium">Kepadatan Aduan per Sel Grid (~500 m):</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-green-500 inline-block" />
            Rendah
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-yellow-500 inline-block" />
            Sedang
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-orange-500 inline-block" />
            Tinggi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
            Sangat Padat
          </span>
        </div>
      </div>
    </div>
  );
}
