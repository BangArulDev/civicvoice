'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const PURWODADI_CENTER = [-7.0881, 110.9167];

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
      zoom: 10,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    mapRef.current = map;

    // Impor leaflet.heat hanya di sisi klien setelah L tersedia di window
    if (typeof window !== 'undefined') {
      window.L = L;
      import('leaflet.heat')
        .then(() => {
          if (!isMounted || !mapRef.current || typeof L.heatLayer !== 'function') return;

          const currentCells = cellsRef.current || [];
          const maxCount = Math.max(1, ...currentCells.map((c) => Number(c.count) || 1));
          const points = currentCells.map((c) => [c.lat, c.lng, Number(c.count) || 1]);

          const layer = L.heatLayer(points, {
            radius: 26,
            blur: 18,
            maxZoom: 15,
            max: maxCount,
            gradient: {
              0.25: '#22c55e',
              0.55: '#eab308',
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

    const maxCount = Math.max(1, ...cells.map((c) => Number(c.count) || 1));
    const points = cells.map((c) => [c.lat, c.lng, Number(c.count) || 1]);

    layer.setOptions({ max: maxCount });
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
