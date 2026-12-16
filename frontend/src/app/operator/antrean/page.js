'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import SlaCountdown from '@/components/SlaCountdown';
import { apiFetch } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/complaintHelpers';
import { Button, Badge, StatusBadge, Table, buttonClasses } from '@/components/ui';

const PRIORITY_BADGES = {
  1: { label: 'Rendah', tone: 'neutral' },
  2: { label: 'Sedang', tone: 'amber' },
  3: { label: 'Tinggi', tone: 'red' },
};

export default function AntreanOperatorPage() {
  return (
    <RequireRole allowedRoles={['operator', 'admin']}>
      <AntreanOperatorList />
    </RequireRole>
  );
}

function AntreanOperatorList() {
  const [queue, setQueue] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [fetchedAtMs, setFetchedAtMs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadQueue = useCallback(async () => {
    try {
      const res = await apiFetch(`/triage/queue?page=${page}&limit=${limit}`);
      setQueue(res.data || []);
      setTotal(res.total || 0);
      setFetchedAtMs(Date.now());
      setErrorMessage('');
    } catch (err) {
      setErrorMessage(err.message || 'Gagal memuat antrean triase.');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit]);

  const fetchQueue = () => {
    setIsLoading(true);
    setErrorMessage('');
    loadQueue();
  };

  useEffect(() => {
    const controller = new AbortController();
    apiFetch(`/triage/queue?page=${page}&limit=${limit}`, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setQueue(res.data || []);
        setTotal(res.total || 0);
        setFetchedAtMs(Date.now());
        setErrorMessage('');
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setErrorMessage(err.message || 'Gagal memuat antrean triase.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [page, limit]);

  const totalPages = Math.ceil(total / limit) || 1;

  const columns = [
    { key: 'photo', label: 'Foto' },
    { key: 'ticketNo', label: 'Nomor Tiket' },
    { key: 'title', label: 'Judul Aduan' },
    { key: 'category', label: 'Kategori' },
    { key: 'status', label: 'Status' },
    { key: 'priority', label: 'Prioritas' },
    { key: 'skpd', label: 'SKPD Usulan' },
    { key: 'sla', label: 'SLA' },
    { key: 'createdAt', label: 'Waktu Masuk' },
    { key: 'actions', label: 'Aksi', align: 'right' },
  ];

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Antrean Triase Operator
            </h1>
            <Badge tone="blue">{total} Masuk</Badge>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Daftar aduan berstatus baru dan diverifikasi yang perlu ditindaklanjuti ke dinas terkait (SKPD)
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={fetchQueue}
          isLoading={isLoading}
          loadingText="Memproses…"
          className="self-start sm:self-auto"
        >
          Segarkan Data
        </Button>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {!isLoading && `Menampilkan ${queue.length} dari total ${total} aduan dalam antrean.`}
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
          <p className="text-xs sm:text-sm text-gray-600">Memuat antrean triase...</p>
        </div>
      ) : queue.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div
            aria-hidden="true"
            className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto text-xl mb-3"
          >
            ✓
          </div>
          <h2 className="text-base font-bold text-gray-900 mb-1">Semua Aduan Telah Diproses!</h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-sm mx-auto">
            Tidak ada aduan berstatus baru dalam antrean triase saat ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <Table
            caption="Daftar antrean triase operator CivicVoice"
            columns={columns}
            rows={queue}
            renderRow={(item) => {
              const thumbUrl = item.thumbnailUrl ? resolveMediaUrl(item.thumbnailUrl) : null;
              const dateStr = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '-';
              const prio = PRIORITY_BADGES[item.priority] || {
                label: String(item.priority),
                tone: 'neutral',
              };

              return (
                <tr key={item.id} className="hover:bg-gray-50 transition">
                  <td className="py-2.5 px-4">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={`Foto bukti aduan ${item.title}`}
                        className="w-12 h-12 object-cover rounded-lg border border-gray-200"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center text-gray-600 text-[11px]">
                        Tanpa Foto
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-emerald-900 whitespace-nowrap">
                    {item.ticketNo}
                  </td>
                  <td className="py-2.5 px-4 max-w-xs font-semibold text-gray-900 truncate">
                    {item.title}
                  </td>
                  <td className="py-2.5 px-4 text-gray-800 whitespace-nowrap">{item.category}</td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <Badge tone={prio.tone}>{prio.label}</Badge>
                  </td>
                  <td className="py-2.5 px-4 text-gray-800 whitespace-nowrap">
                    {item.suggestedSkpdName || (
                      <span className="text-gray-600 italic">Belum Dipetakan</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <SlaCountdown
                      remainingSeconds={item.remainingSeconds ?? null}
                      dueAt={item.dueAt ?? null}
                      fetchedAtMs={fetchedAtMs}
                    />
                  </td>
                  <td className="py-2.5 px-4 text-gray-600 whitespace-nowrap">{dateStr}</td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <Link
                      href={`/operator/aduan/${item.id}`}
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
              const thumbUrl = item.thumbnailUrl ? resolveMediaUrl(item.thumbnailUrl) : null;
              const dateStr = item.createdAt
                ? new Date(item.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '-';
              const prio = PRIORITY_BADGES[item.priority] || {
                label: String(item.priority),
                tone: 'neutral',
              };

              return (
                <article
                  key={item.id}
                  className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between gap-3"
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

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-emerald-900">
                          {item.ticketNo}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                      <h2 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">
                        {item.title}
                      </h2>
                      <p className="text-xs text-gray-600">{item.category}</p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                    <span className="font-medium text-gray-800 truncate max-w-[150px]">
                      {item.suggestedSkpdName || 'Belum Dipetakan'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={prio.tone}>{prio.label}</Badge>
                      {item.dueAt && (
                        <SlaCountdown
                          remainingSeconds={item.remainingSeconds ?? null}
                          dueAt={item.dueAt ?? null}
                          fetchedAtMs={fetchedAtMs}
                        />
                      )}
                      <span>{dateStr}</span>
                    </div>
                  </div>

                  <Link
                    href={`/operator/aduan/${item.id}`}
                    aria-label={`Detail aduan ${item.ticketNo}`}
                    className={buttonClasses({ variant: 'primary', size: 'sm', fullWidth: true })}
                  >
                    Detail
                  </Link>
                </article>
              );
            }}
          />

          {totalPages > 1 && (
            <nav aria-label="Paginasi antrean operator" className="flex items-center justify-between pt-2 text-xs text-gray-700">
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
                <span className="font-bold text-gray-900">{totalPages}</span> ({total} aduan)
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
