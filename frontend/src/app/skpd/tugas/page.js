'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import StatusBadge from '@/components/StatusBadge';
import SlaCountdown from '@/components/SlaCountdown';
import { apiFetch } from '@/lib/api';
import { PRIORITY_LABELS, formatApiErrorMessage } from '@/lib/complaintHelpers';

export default function SkpdTasksPage() {
  return (
    <RequireRole allowedRoles={['skpd']}>
      <SkpdTasksContent />
    </RequireRole>
  );
}

function SkpdTasksContent() {
  const [tasks, setTasks] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [fetchedAtMs, setFetchedAtMs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const buildTasksEndpoint = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (statusFilter) {
      params.set('status', statusFilter);
    }
    return `/skpd/tasks?${params.toString()}`;
  }, [page, limit, statusFilter]);

  const fetchTasks = async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const res = await apiFetch(buildTasksEndpoint());
      setTasks(res.data || []);
      setTotal(res.total || 0);
      setFetchedAtMs(Date.now());
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat daftar tugas SKPD.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiFetch(buildTasksEndpoint())
      .then((res) => {
        if (!active) return;
        setTasks(res.data || []);
        setTotal(res.total || 0);
        setFetchedAtMs(Date.now());
        setErrorMessage('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat daftar tugas SKPD.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildTasksEndpoint]);

  const handleFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8">
      {/* Header & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Daftar Tugas SKPD
            </h1>
            <span className="text-xs bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded-full">
              {total} Tugas
            </span>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Aduan yang sedang didisposisikan ke dinas Anda beserta batas waktu penanganan (SLA 72 jam)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={handleFilterChange}
            aria-label="Filter status tugas"
            className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Status</option>
            <option value="didisposisi">Didisposisi</option>
            <option value="diterima">Diterima</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
          </select>

          <button
            type="button"
            onClick={fetchTasks}
            disabled={isLoading}
            className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg shadow-sm transition disabled:opacity-50"
          >
            {isLoading ? 'Menyegarkan...' : 'Segarkan'}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-gray-500">Memuat daftar tugas SKPD...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl mb-3">
            ✓
          </div>
          <h3 className="text-base font-bold text-gray-800 mb-1">Belum Ada Tugas</h3>
          <p className="text-xs sm:text-sm text-gray-500 max-w-sm mx-auto">
            {statusFilter
              ? `Tidak ada tugas SKPD dengan status "${statusFilter}" saat ini.`
              : 'Belum ada aduan yang didisposisikan ke dinas Anda saat ini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Tampilan Desktop: Tabel */}
          <div className="hidden lg:block bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Nomor Tiket</th>
                    <th className="py-3 px-4">Judul Aduan</th>
                    <th className="py-3 px-4">Prioritas</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Sisa Waktu SLA</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tasks.map((item) => {
                    const prio = PRIORITY_LABELS[item.priority] || {
                      label: item.priority,
                      classes: 'text-gray-700 bg-gray-100 border-gray-200',
                    };

                    return (
                      <tr key={item.id} className="hover:bg-gray-50/75 transition">
                        <td className="py-3 px-4 font-mono font-bold text-emerald-800 whitespace-nowrap">
                          {item.ticketNo}
                        </td>
                        <td className="py-3 px-4 max-w-md font-semibold text-gray-900 truncate">
                          {item.title}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded text-[11px] border ${prio.classes}`}>
                            {prio.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <SlaCountdown
                            remainingSeconds={item.remainingSeconds}
                            dueAt={item.dueAt}
                            fetchedAtMs={fetchedAtMs}
                          />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/skpd/tugas/${item.id}`}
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
          </div>

          {/* Tampilan Layar Kecil: Kartu */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:hidden gap-3">
            {tasks.map((item) => {
              const prio = PRIORITY_LABELS[item.priority] || {
                label: item.priority,
                classes: 'text-gray-700 bg-gray-100 border-gray-200',
              };

              return (
                <div
                  key={item.id}
                  className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-800">
                        {item.ticketNo}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className={`px-2 py-0.5 rounded text-[11px] border ${prio.classes}`}>
                      {prio.label}
                    </span>
                    <SlaCountdown
                      remainingSeconds={item.remainingSeconds}
                      dueAt={item.dueAt}
                      fetchedAtMs={fetchedAtMs}
                    />
                  </div>

                  <Link
                    href={`/skpd/tugas/${item.id}`}
                    className="w-full text-center px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition"
                  >
                    Detail Tugas
                  </Link>
                </div>
              );
            })}
          </div>

          {/* Kontrol Paginasi */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-gray-600">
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
                <span className="font-bold text-gray-900">{totalPages}</span> ({total} tugas)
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
