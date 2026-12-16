import Link from 'next/link';
import { resolveMediaUrl, formatDateTimeId } from '@/lib/complaintHelpers';
import { Button, Badge, Table, buttonClasses } from './ui';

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
      <div
        role="status"
        aria-live="polite"
        aria-label="Memuat daftar aduan selesai"
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 animate-pulse"
      >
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

  const columns = [
    { key: 'thumb', label: 'Bukti' },
    { key: 'title', label: 'Judul Aduan' },
    { key: 'category', label: 'Kategori' },
    { key: 'skpdName', label: 'SKPD' },
    { key: 'resolvedAt', label: 'Tanggal Selesai' },
    { key: 'actions', label: 'Aksi', align: 'right' },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
            Aduan Selesai Terbaru
          </h2>
          <p className="text-xs text-gray-600 mt-0.5">
            Klik aduan untuk melihat perbandingan foto sebelum dan sesudah penanganan.
          </p>
        </div>
        <Badge tone="emerald">{total} Aduan Selesai</Badge>
      </div>

      {complaints.length === 0 ? (
        <div className="p-10 rounded-lg border border-dashed border-gray-300 text-center text-xs sm:text-sm text-gray-600">
          Belum ada data untuk filter ini
        </div>
      ) : (
        <>
          <Table
            caption="Daftar aduan selesai terbaru CivicVoice"
            columns={columns}
            rows={complaints}
            renderRow={(item) => {
              const thumbUrl = item.thumbUrl ? resolveMediaUrl(item.thumbUrl) : null;
              return (
                <tr key={item.id} className="hover:bg-gray-50 transition">
                  <td className="py-2.5 px-4">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={`Foto bukti aduan ${item.title}`}
                        className="w-14 h-11 object-cover rounded-lg border border-gray-200"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-14 h-11 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 text-[11px]">
                        Tanpa Foto
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 max-w-md">
                    <Link
                      href={`/transparansi/${item.id}`}
                      className="font-semibold text-gray-900 hover:text-emerald-800 line-clamp-2"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs font-mono text-gray-600">{item.ticketNo}</p>
                  </td>
                  <td className="py-2.5 px-4 text-gray-800 whitespace-nowrap">
                    {item.category}
                  </td>
                  <td className="py-2.5 px-4 text-gray-800 whitespace-nowrap">
                    {item.skpdName}
                  </td>
                  <td className="py-2.5 px-4 text-gray-600 whitespace-nowrap">
                    {formatDateTimeId(item.resolvedAt)}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <Link
                      href={`/transparansi/${item.id}`}
                      aria-label={`Detail aduan selesai ${item.ticketNo}`}
                      className={buttonClasses({ variant: 'primary', size: 'sm' })}
                    >
                      Detail
                    </Link>
                  </td>
                </tr>
              );
            }}
            mobileCardRender={(item) => {
              const thumbUrl = item.thumbUrl ? resolveMediaUrl(item.thumbUrl) : null;
              return (
                <Link
                  key={item.id}
                  href={`/transparansi/${item.id}`}
                  aria-label={`Detail aduan selesai ${item.ticketNo} - ${item.title}`}
                  className="p-4 rounded-xl border border-gray-200 hover:border-emerald-700 bg-white shadow-sm flex flex-col justify-between gap-3 transition"
                >
                  <div className="flex gap-3">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={`Foto bukti aduan ${item.title}`}
                        className="w-16 h-16 object-cover rounded-lg border border-gray-200 flex-shrink-0"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 text-[11px] flex-shrink-0">
                        Tanpa Foto
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-mono font-bold text-emerald-800">
                        {item.ticketNo}
                      </p>
                      <h3 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-gray-600">{item.category}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600 gap-2">
                    <span className="font-medium text-gray-800 truncate">{item.skpdName}</span>
                    <span className="whitespace-nowrap">{formatDateTimeId(item.resolvedAt)}</span>
                  </div>
                </Link>
              );
            }}
          />

          {totalPages > 1 && (
            <nav aria-label="Paginasi aduan selesai" className="flex items-center justify-between pt-2 text-xs text-gray-700">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page <= 1}
              >
                &larr; Sebelumnya
              </Button>
              <span>
                Halaman <span className="font-bold text-gray-900">{page}</span> dari{' '}
                <span className="font-bold text-gray-900">{totalPages}</span>
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages}
              >
                Selanjutnya &rarr;
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
