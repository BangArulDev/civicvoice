'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import RequireRole from '@/components/RequireRole';
import { useAuth } from '@/lib/auth';
import { apiFetch } from '@/lib/api';
import { useSharedNowMs } from '@/lib/useSharedTicker';
import {
  formatRelativeTimeId,
  formatDateTimeId,
  extractTicketNoFromText,
} from '@/lib/complaintHelpers';

export default function NotificationsPage() {
  return (
    <RequireRole allowedRoles={[]}>
      <NotificationsListContent />
    </RequireRole>
  );
}

function NotificationsListContent() {
  const { role } = useAuth();
  const router = useRouter();
  const nowMs = useSharedNowMs();

  const [notifications, setNotifications] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const buildEndpoint = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (unreadOnly) {
      params.set('unread', 'true');
    }
    return `/notifications?${params.toString()}`;
  }, [page, limit, unreadOnly]);

  const handleRefresh = () => {
    setIsLoading(true);
    setErrorMessage('');
    apiFetch(buildEndpoint())
      .then((res) => {
        setNotifications(res.data || []);
        setTotal(res.total || 0);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch((err) => {
        setErrorMessage(err.message || 'Gagal memuat daftar notifikasi.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    apiFetch(buildEndpoint())
      .then((res) => {
        if (!active) return;
        setNotifications(res.data || []);
        setTotal(res.total || 0);
        setUnreadCount(res.unreadCount || 0);
        setErrorMessage('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err.message || 'Gagal memuat daftar notifikasi.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [buildEndpoint]);

  const markRead = async (item) => {
    if (item.readAt) return;
    try {
      const updated = await apiFetch(`/notifications/${item.id}/read`, {
        method: 'PATCH',
      });
      setNotifications((prev) =>
        prev
          .map((n) => (n.id === item.id ? { ...n, readAt: updated.readAt } : n))
          .filter((n) => (!unreadOnly ? true : !n.readAt))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setErrorMessage(err.message || 'Gagal menandai notifikasi sebagai dibaca.');
    }
  };

  const openRelated = async (item) => {
    await markRead(item);

    if (role === 'warga') {
      let ticketNo = extractTicketNoFromText(`${item.title} ${item.body}`);
      if (!ticketNo && item.complaintId) {
        try {
          const detail = await apiFetch(`/complaints/${item.complaintId}`);
          ticketNo = detail.ticketNo;
        } catch {
          ticketNo = null;
        }
      }
      router.push(ticketNo ? `/lacak?tiket=${encodeURIComponent(ticketNo)}` : '/aduan-saya');
      return;
    }

    if (role === 'operator' || role === 'admin') {
      router.push(item.complaintId ? `/operator/aduan/${item.complaintId}` : '/operator/antrean');
      return;
    }

    if (role === 'skpd') {
      router.push(item.complaintId ? `/skpd/tugas/${item.complaintId}` : '/skpd/tugas');
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="flex-1 max-w-4xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Notifikasi
            </h1>
            {unreadCount > 0 && (
              <span className="text-xs bg-red-100 text-red-700 font-bold px-2.5 py-0.5 rounded-full">
                {unreadCount} Belum Dibaca
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Pembaruan status aduan, penugasan dinas, dan peringatan SLA
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setUnreadOnly((prev) => !prev);
              setPage(1);
            }}
            aria-pressed={unreadOnly}
            className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition ${
              unreadOnly
                ? 'bg-emerald-700 text-white border-emerald-800'
                : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
            }`}
          >
            {unreadOnly ? 'Hanya Belum Dibaca (Aktif)' : 'Filter: Belum Dibaca'}
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold text-gray-800 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg shadow-sm transition disabled:opacity-50"
          >
            {isLoading ? 'Memproses…' : 'Segarkan'}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" aria-live="polite" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-live="polite" className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div aria-hidden="true" className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-gray-600">Memuat daftar notifikasi...</p>
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <h2 className="text-base font-bold text-gray-900 mb-1">Tidak Ada Notifikasi</h2>
          <p className="text-xs sm:text-sm text-gray-600">
            {unreadOnly
              ? 'Semua notifikasi Anda sudah dibaca.'
              : 'Belum ada notifikasi yang tercatat untuk akun ini.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.readAt ? 'bg-white' : 'bg-emerald-50/60'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className={`mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                    item.readAt ? 'bg-gray-400' : 'bg-emerald-700'
                  }`}
                />
                <div className="space-y-1 min-w-0">
                  <p className={`text-sm ${item.readAt ? 'font-medium text-gray-800' : 'font-bold text-gray-900'}`}>
                    {item.title}
                  </p>
                  <p className="text-xs sm:text-sm text-gray-700">{item.body}</p>
                  <p
                    title={formatDateTimeId(item.createdAt)}
                    className="text-xs text-gray-600"
                  >
                    {formatRelativeTimeId(item.createdAt, nowMs)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {!item.readAt && (
                  <button
                    type="button"
                    onClick={() => markRead(item)}
                    aria-label={`Tandai notifikasi "${item.title}" sebagai dibaca`}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-semibold text-gray-800 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg transition"
                  >
                    Tandai Dibaca
                  </button>
                )}
                {item.complaintId && (
                  <button
                    type="button"
                    onClick={() => openRelated(item)}
                    aria-label={`Buka aduan terkait notifikasi "${item.title}"`}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition"
                  >
                    Buka Aduan
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-1 text-xs text-gray-600">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            disabled={page <= 1}
            className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            &larr; Sebelumnya
          </button>

          <span>
            Halaman <span className="font-bold text-gray-900">{page}</span> dari{' '}
            <span className="font-bold text-gray-900">{totalPages}</span> ({total} notifikasi)
          </span>

          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setPage((p) => Math.min(totalPages, p + 1));
            }}
            disabled={page >= totalPages}
            className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Selanjutnya &rarr;
          </button>
        </div>
      )}
    </div>
  );
}
