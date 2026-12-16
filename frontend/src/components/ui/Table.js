export default function Table({
  caption,
  columns = [],
  rows = [],
  rowKey = (row, idx) => row.id || idx,
  renderRow,
  mobileCardRender,
  className = '',
}) {
  return (
    <div className={`space-y-4 ${className}`.trim()}>
      {/* Tampilan Desktop / Layar Menengah-Besar */}
      <div
        className={`${
          mobileCardRender ? 'hidden lg:block' : 'block'
        } bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-700 uppercase tracking-wider font-semibold">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`py-3 px-4 ${col.align === 'right' ? 'text-right' : 'text-left'} ${
                      col.headerClassName || ''
                    }`.trim()}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row, idx) => renderRow(row, idx, rowKey(row, idx)))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tampilan Layar Kecil: Daftar Kartu */}
      {mobileCardRender && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
          {rows.map((row, idx) => mobileCardRender(row, idx, rowKey(row, idx)))}
        </div>
      )}
    </div>
  );
}
