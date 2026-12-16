'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import { apiFetch } from '@/lib/api';
import { Button, StatusBadge, buttonClasses } from '@/components/ui';

export default function AduanSayaPage() {
  return (
    <RequireRole allowedRoles={['warga']}>
      <AduanSayaList />
    </RequireRole>
  );
}

function AduanSayaList() {
  const [complaints, setComplaints] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    let query = `/complaints/mine?page=${page}&limit=${limit}`;
    if (statusFilter) {
      query += `&status=${statusFilter}`;
    }

    apiFetch(query)
      .then((res) => {
        if (!active) return;
        setComplaints(res.data || []);
        setTotal(res.total || 0);
        setErrorMessage('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || 'Gagal memuat daftar aduan Anda.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, limit, statusFilter]);

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 lg:p-8">
      {/* Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Aduan Saya
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Riwayat seluruh aspirasi dan laporan publik yang telah Anda kirimkan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="my-complaints-status-filter" className="text-xs font-semibold text-gray-800 whitespace-nowrap">
            Filter Status:
          </label>
          <select
            id="my-complaints-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1); // Reset ke halaman pertama saat filter berubah
            }}
            className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs sm:text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Status</option>
            <option value="baru">Baru</option>
            <option value="diverifikasi">Diverifikasi</option>
            <option value="ditolak">Ditolak</option>
            <option value="didisposisi">Didisposisi</option>
            <option value="diterima">Diterima</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
          </select>

          <Link
            href="/aduan/baru"
            className={buttonClasses({ variant: 'primary', size: 'sm', className: 'whitespace-nowrap' })}
          >
            + Aduan Baru
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" aria-live="polite" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {/* Konten Daftar / Tabel */}
      {isLoading ? (
        <div role="status" aria-live="polite" className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div aria-hidden="true" className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-gray-600">Memuat riwayat aduan Anda...</p>
        </div>
      ) : complaints.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div aria-hidden="true" className="w-12 h-12 bg-gray-100 text-gray-700 rounded-full flex items-center justify-center mx-auto text-xl mb-3">
            📋
          </div>
          <h2 className="text-base font-bold text-gray-900 mb-1">Belum Ada Aduan</h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-sm mx-auto mb-4">
            {statusFilter
              ? `Tidak ditemukan aduan dengan status '${statusFilter}'.`
              : 'Anda belum pernah menyampaikan aduan publik.'}
          </p>
          <Link href="/aduan/baru" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
            Buat Aduan Sekarang
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((item) => {
            const dateStr = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '-';

            return (
              <div
                key={item.id}
                className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-sm hover:border-emerald-400 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {item.ticketNo}
                    </span>
                    <StatusBadge status={item.status} />
                    {item.isAnonymous && (
                      <span className="text-xs text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">
                        Anonim
                      </span>
                    )}
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-gray-900 leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-gray-500 flex items-center gap-2">
                    <span>{dateStr}</span>
                    {item.location && (
                      <>
                        <span>&bull;</span>
                        <span className="font-mono">
                          {item.location.lat.toFixed(4)}, {item.location.lng.toFixed(4)}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center sm:self-center pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                  <Link
                    href={`/lacak?tiket=${item.ticketNo}`}
                    aria-label={`Lacak status aduan ${item.ticketNo}`}
                    className="min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center w-full sm:w-auto text-center px-3.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition"
                  >
                    Lacak Status &rarr;
                  </Link>
                </div>
              </div>
            );
          })}

          {/* Kontrol Paginasi */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 text-xs text-gray-600">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                &larr; Sebelumnya
              </button>

              <span>
                Halaman <span className="font-bold text-gray-900">{page}</span> dari{' '}
                <span className="font-bold text-gray-900">{totalPages}</span> ({total} aduan)
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Selanjutnya &rarr;
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
