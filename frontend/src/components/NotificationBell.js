'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { apiFetch } from '@/lib/api';
import { useSharedNowMs } from '@/lib/useSharedTicker';
import { formatRelativeTimeId, extractTicketNoFromText } from '@/lib/complaintHelpers';

const POLL_INTERVAL_MS = 60000;

export default function NotificationBell() {
  const { user, role } = useAuth();
  const router = useRouter();
  const nowMs = useSharedNowMs();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const containerRef = useRef(null);

  const loadNotifications = useCallback(() => {
    if (!user) return Promise.resolve();

    return apiFetch('/notifications?page=1&limit=10')
      .then((res) => {
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {
        // Abaikan kegagalan polling sementara agar tidak mengganggu navigasi
      });
  }, [user]);

  // Muat awal + polling setiap 60 detik (berhenti saat tab tidak aktif)
  useEffect(() => {
    if (!user) return undefined;

    let active = true;

    apiFetch('/notifications?page=1&limit=10')
      .then((res) => {
        if (!active) return;
        setNotifications(res.data || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});

    const intervalId = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        apiFetch('/notifications?page=1&limit=10')
          .then((res) => {
            if (!active) return;
            setNotifications(res.data || []);
            setUnreadCount(res.unreadCount || 0);
          })
          .catch(() => {});
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        apiFetch('/notifications?page=1&limit=10')
          .then((res) => {
            if (!active) return;
            setNotifications(res.data || []);
            setUnreadCount(res.unreadCount || 0);
          })
          .catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user]);

  // Tutup dropdown saat mengklik di luar komponen atau menekan Escape
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!user) return null;

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      setIsLoading(true);
      loadNotifications().finally(() => setIsLoading(false));
    }
  };

  const handleItemClick = async (item) => {
    setIsOpen(false);

    if (!item.readAt) {
      try {
        const updated = await apiFetch(`/notifications/${item.id}/read`, {
          method: 'PATCH',
        });
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, readAt: updated.readAt } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Tetap lanjut navigasi meski gagal menandai dibaca
      }
    }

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
      if (ticketNo) {
        router.push(`/lacak?tiket=${encodeURIComponent(ticketNo)}`);
      } else {
        router.push('/aduan-saya');
      }
      return;
    }

    if (role === 'operator' || role === 'admin') {
      if (item.complaintId) {
        router.push(`/operator/aduan/${item.complaintId}`);
      } else {
        router.push('/operator/antrean');
      }
      return;
    }

    if (role === 'skpd') {
      if (item.complaintId) {
        router.push(`/skpd/tugas/${item.complaintId}`);
      } else {
        router.push('/skpd/tugas');
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : 'Notifikasi'}
        className="relative min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center p-2 rounded-lg text-gray-700 hover:text-emerald-800 hover:bg-gray-100 transition"
      >
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl border border-gray-200 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
            <span className="text-xs font-bold text-gray-900">
              Notifikasi Terbaru
            </span>
            {unreadCount > 0 && (
              <span className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                {unreadCount} belum dibaca
              </span>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {isLoading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500">
                Memuat notifikasi...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500">
                Belum ada notifikasi.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition flex items-start gap-2.5 ${
                    item.readAt ? 'bg-white' : 'bg-emerald-50/40'
                  }`}
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${
                      item.readAt ? 'bg-gray-300' : 'bg-emerald-600'
                    }`}
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p
                      className={`text-xs leading-snug ${
                        item.readAt ? 'font-medium text-gray-800' : 'font-bold text-gray-900'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-gray-600 line-clamp-2">{item.body}</p>
                    <p className="text-[11px] text-gray-400">
                      {formatRelativeTimeId(item.createdAt, nowMs)}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50 text-center">
            <Link
              href="/notifikasi"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Lihat semua notifikasi &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
