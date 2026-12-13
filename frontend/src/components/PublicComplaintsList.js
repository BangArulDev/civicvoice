import Link from 'next/link';
import { resolveMediaUrl, formatDateTimeId } from '@/lib/complaintHelpers';

export default function PublicComplaintsList({
  complaints = [],
  page,
  limit,
  total,
  isLoading,
  onPageChange,
}) {
  const totalPages = Math.ceil(total / limit) || 1;

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 animate-pulse">
        <div className="h-4 w-52 bg-gray-200 rounded" />
        {[1, 2, 3].map((n) => (
          <div key={n} className="flex items-center gap-4 py-3 border-b border-gray-100">
            <div className="w-16 h-12 bg-gray-200 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/4 bg-gray-200 rounded" />
              <div className="h-3 w-1/2 bg-gray-100 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
            Aduan Selesai Terbaru
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Klik aduan untuk melihat perbandingan foto sebelum dan sesudah penanganan.
          </p>
        </div>
        <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
          {total} Aduan Selesai
        </span>
      </div>

      {complaints.length === 0 ? (
        <div className="p-10 rounded-lg border border-dashed border-gray-200 text-center text-xs sm:text-sm text-gray-500">
          Belum ada data untuk filter ini
        </div>
      ) : (
        <>
          {/* Tampilan Desktop: Tabel */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Bukti</th>
                  <th className="py-3 px-4">Judul Aduan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">SKPD</th>
                  <th className="py-3 px-4">Tanggal Selesai</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {complaints.map((item) => {
                  const thumbUrl = item.thumbUrl ? resolveMediaUrl(item.thumbUrl) : null;
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/75 transition">
                      <td className="py-2.5 px-4">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={item.title}
                            className="w-14 h-11 object-cover rounded-lg border border-gray-200"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-14 h-11 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center text-gray-400 text-[10px]">
                            Tanpa Foto
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 max-w-md">
                        <Link
                          href={`/transparansi/${item.id}`}
                          className="font-semibold text-gray-900 hover:text-emerald-700 line-clamp-2"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[11px] font-mono text-gray-500">{item.ticketNo}</p>
                      </td>
                      <td className="py-2.5 px-4 text-gray-700 whitespace-nowrap">
                        {item.category}
                      </td>
                      <td className="py-2.5 px-4 text-gray-700 whitespace-nowrap">
                        {item.skpdName}
                      </td>
                      <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">
                        {formatDateTimeId(item.resolvedAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <Link
                          href={`/transparansi/${item.id}`}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition"
                        >
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tampilan Layar Kecil: Kartu */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
            {complaints.map((item) => {
              const thumbUrl = item.thumbUrl ? resolveMediaUrl(item.thumbUrl) : null;
              return (
                <Link
                  key={item.id}
                  href={`/transparansi/${item.id}`}
                  className="p-4 rounded-xl border border-gray-200 hover:border-emerald-300 bg-white shadow-sm flex flex-col justify-between gap-3 transition"
                >
                  <div className="flex gap-3">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={item.title}
                        className="w-16 h-16 object-cover rounded-lg border border-gray-200 flex-shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center text-gray-400 text-[10px] flex-shrink-0">
                        Tanpa Foto
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] font-mono font-bold text-emerald-700">
                        {item.ticketNo}
                      </p>
                      <h3 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-gray-500">{item.category}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500 gap-2">
                    <span className="font-medium text-gray-700 truncate">{item.skpdName}</span>
                    <span className="whitespace-nowrap">{formatDateTimeId(item.resolvedAt)}</span>
                  </div>
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-gray-600">
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                &larr; Sebelumnya
              </button>
              <span>
                Halaman <span className="font-bold text-gray-900">{page}</span> dari{' '}
                <span className="font-bold text-gray-900">{totalPages}</span>
              </span>
              <button
                type="button"
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Selanjutnya &rarr;
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
