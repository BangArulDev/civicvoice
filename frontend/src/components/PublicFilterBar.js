'use client';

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
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
          Filter Data Transparansi
        </h2>
        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
        >
          Atur ulang
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Kategori */}
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
            Kategori
          </label>
          <select
            value={filters.categoryId}
            onChange={(e) => onFilterChange('categoryId', e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* SKPD */}
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
            Dinas / SKPD
          </label>
          <select
            value={filters.skpdId}
            onChange={(e) => onFilterChange('skpdId', e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua SKPD</option>
            {skpdOptions.map((skpd) => (
              <option key={skpd.skpdId} value={skpd.skpdId}>
                {skpd.skpdName}
              </option>
            ))}
          </select>
        </div>

        {/* Status Publik */}
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
            Status (untuk Peta)
          </label>
          <select
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Status Publik</option>
            {PUBLIC_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Dari Tanggal */}
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={filters.from}
            onChange={(e) => onFilterChange('from', e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Sampai Tanggal */}
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={filters.to}
            onChange={(e) => onFilterChange('to', e.target.value)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>
    </div>
  );
}
