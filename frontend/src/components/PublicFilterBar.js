'use client';

import { Button } from './ui';

const PUBLIC_STATUS_OPTIONS = [
  { value: 'didisposisi', label: 'Didisposisi' },
  { value: 'diterima', label: 'Diterima' },
  { value: 'diproses', label: 'Diproses' },
  { value: 'selesai', label: 'Selesai' },
];

export default function PublicFilterBar({
  filters,
  categories = [],
  skpdOptions = [],
  onFilterChange,
  onReset,
}) {
  return (
    <section
      aria-label="Filter data transparansi"
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-800">
          Filter Data Transparansi
        </h2>
        <Button type="button" variant="subtle" size="sm" onClick={onReset}>
          Atur ulang
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label htmlFor="public-filter-category" className="block text-xs font-semibold text-gray-700 mb-1">
            Kategori
          </label>
          <select
            id="public-filter-category"
            value={filters.categoryId}
            onChange={(e) => onFilterChange('categoryId', e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="public-filter-skpd" className="block text-xs font-semibold text-gray-700 mb-1">
            Dinas / SKPD
          </label>
          <select
            id="public-filter-skpd"
            value={filters.skpdId}
            onChange={(e) => onFilterChange('skpdId', e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua SKPD</option>
            {skpdOptions.map((skpd) => (
              <option key={skpd.skpdId} value={skpd.skpdId}>
                {skpd.skpdName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="public-filter-status" className="block text-xs font-semibold text-gray-700 mb-1">
            Status (untuk Peta)
          </label>
          <select
            id="public-filter-status"
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Status Publik</option>
            {PUBLIC_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="public-filter-from" className="block text-xs font-semibold text-gray-700 mb-1">
            Dari Tanggal
          </label>
          <input
            id="public-filter-from"
            type="date"
            value={filters.from}
            onChange={(e) => onFilterChange('from', e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="public-filter-to" className="block text-xs font-semibold text-gray-700 mb-1">
            Sampai Tanggal
          </label>
          <input
            id="public-filter-to"
            type="date"
            value={filters.to}
            onChange={(e) => onFilterChange('to', e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      </div>
    </section>
  );
}
