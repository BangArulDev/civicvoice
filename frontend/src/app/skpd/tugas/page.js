'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import SlaCountdown from '@/components/SlaCountdown';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage } from '@/lib/complaintHelpers';
import { Button, Badge, StatusBadge, Table, buttonClasses } from '@/components/ui';

const PRIORITY_BADGES = {
  1: { label: 'Rendah', tone: 'neutral' },
  2: { label: 'Sedang', tone: 'amber' },
  3: { label: 'Tinggi', tone: 'red' },
};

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
    const controller = new AbortController();
    apiFetch(buildTasksEndpoint(), { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setTasks(res.data || []);
        setTotal(res.total || 0);
        setFetchedAtMs(Date.now());
        setErrorMessage('');
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat daftar tugas SKPD.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [buildTasksEndpoint]);

  const handleFilterChange = (e) => {
    setIsLoading(true);
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  const columns = [
    { key: 'ticketNo', label: 'Nomor Tiket' },
    { key: 'title', label: 'Judul Aduan' },
    { key: 'priority', label: 'Prioritas' },
    { key: 'status', label: 'Status' },
    { key: 'sla', label: 'Sisa Waktu SLA' },
    { key: 'actions', label: 'Aksi', align: 'right' },
  ];

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Daftar Tugas SKPD
            </h1>
            <Badge tone="purple">{total} Tugas</Badge>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Aduan yang sedang didisposisikan ke dinas Anda beserta batas waktu penanganan (SLA 72 jam)
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="skpd-status-filter" className="sr-only">
              Filter status tugas
            </label>
            <select
              id="skpd-status-filter"
              value={statusFilter}
              onChange={handleFilterChange}
              aria-label="Filter status tugas"
              className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium text-gray-800 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <option value="">Semua Status</option>
              <option value="didisposisi">Didisposisi</option>
              <option value="diterima">Diterima</option>
              <option value="diproses">Diproses</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={fetchTasks}
            isLoading={isLoading}
            loadingText="Memproses…"
          >
            Segarkan
          </Button>
        </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {!isLoading && `Menampilkan ${tasks.length} dari total ${total} tugas SKPD.`}
      </div>

      {errorMessage && (
        <div role="alert" aria-live="polite" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-live="polite" className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div
            aria-hidden="true"
            className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3"
          />
          <p className="text-xs sm:text-sm text-gray-600">Memuat daftar tugas SKPD...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div
            aria-hidden="true"
            className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto text-xl mb-3"
          >
            ✓
          </div>
          <h2 className="text-base font-bold text-gray-900 mb-1">Belum Ada Tugas</h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-sm mx-auto">
            {statusFilter
              ? `Tidak ada tugas SKPD dengan status "${statusFilter}" saat ini.`
              : 'Belum ada aduan yang didisposisikan ke dinas Anda saat ini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <Table
            caption="Daftar tugas SKPD yang aktif"
            columns={columns}
            rows={tasks}
            renderRow={(item) => {
              const prio = PRIORITY_BADGES[item.priority] || {
                label: String(item.priority),
                tone: 'neutral',
              };
              return (
                <tr key={item.id} className="hover:bg-gray-50 transition">
                  <td className="py-3 px-4 font-mono font-bold text-emerald-900 whitespace-nowrap">
                    {item.ticketNo}
                  </td>
                  <td className="py-3 px-4 max-w-md font-semibold text-gray-900 truncate">
                    {item.title}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <Badge tone={prio.tone}>{prio.label}</Badge>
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
                      aria-label={`Detail aduan ${item.ticketNo}`}
                      className={buttonClasses({ variant: 'primary', size: 'sm' })}
                    >
                      Detail
                    </Link>
                  </td>
                </tr>
              );
            }}
            mobileCardRender={(item) => {
              const prio = PRIORITY_BADGES[item.priority] || {
                label: String(item.priority),
                tone: 'neutral',
              };
              return (
                <article
                  key={item.id}
                  className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-900">
                        {item.ticketNo}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h2 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
                      {item.title}
                    </h2>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <Badge tone={prio.tone}>{prio.label}</Badge>
                    <SlaCountdown
                      remainingSeconds={item.remainingSeconds}
                      dueAt={item.dueAt}
                      fetchedAtMs={fetchedAtMs}
                    />
                  </div>

                  <Link
                    href={`/skpd/tugas/${item.id}`}
                    aria-label={`Detail tugas ${item.ticketNo}`}
                    className={buttonClasses({ variant: 'primary', size: 'sm', fullWidth: true })}
                  >
                    Detail Tugas
                  </Link>
                </article>
              );
            }}
          />

          {totalPages > 1 && (
            <nav aria-label="Paginasi daftar tugas" className="flex items-center justify-between pt-2 text-xs text-gray-700">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                &larr; Sebelumnya
              </Button>

              <span>
                Halaman <span className="font-bold text-gray-900">{page}</span> dari{' '}
                <span className="font-bold text-gray-900">{totalPages}</span> ({total} tugas)
              </span>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Selanjutnya &rarr;
              </Button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
