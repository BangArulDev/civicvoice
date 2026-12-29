'use client';

import { useState, useEffect, useRef } from 'react';
import RequireRole from '@/components/RequireRole';
import { apiFetch } from '@/lib/api';
import { formatDateTimeId } from '@/lib/complaintHelpers';
import { Button, Badge, Table } from '@/components/ui';

// Kunci HARUS sama dengan nilai `action` yang dicatat backend di tabel audit_logs
const ACTION_LABELS = {
  'auth.register': { label: 'Pendaftaran warga', tone: 'blue' },
  'auth.login.success': { label: 'Login berhasil', tone: 'emerald' },
  'auth.login.failure': { label: 'Login gagal', tone: 'red' },
  'auth.refresh': { label: 'Perpanjangan sesi', tone: 'neutral' },
  'user.created': { label: 'Akun dibuat', tone: 'indigo' },
  'user.updated': { label: 'Akun diperbarui', tone: 'amber' },
  'complaint.verify': { label: 'Aduan diverifikasi', tone: 'emerald' },
  'complaint.reject': { label: 'Aduan ditolak', tone: 'red' },
  'complaint.disposition': { label: 'Aduan didisposisi', tone: 'purple' },
  'complaint.return': { label: 'Aduan dikembalikan SKPD', tone: 'amber' },
  'complaint.status.diterima': { label: 'Tugas diterima SKPD', tone: 'sky' },
  'complaint.status.diproses': { label: 'Aduan mulai diproses', tone: 'sky' },
  'complaint.status.selesai': { label: 'Aduan selesai', tone: 'emerald' },
  'complaint.evidence.upload': { label: 'Bukti penyelesaian diunggah', tone: 'emerald' },
  'sla.breached': { label: 'SLA terlewati', tone: 'red' },
};

function formatAuditDetails(details) {
  if (!details || typeof details !== 'object') return '-';
  if (details.before && details.after) {
    return `Sebelum: ${details.before.role || '-'} (${details.before.isActive ? 'Aktif' : 'Nonaktif'}) -> Sesudah: ${details.after.role || '-'} (${details.after.isActive ? 'Aktif' : 'Nonaktif'})`;
  }
  if (details.email && details.role) {
    return `Akun ${details.email} (${details.role})`;
  }
  return Object.entries(details)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(', ');
}

export default function AdminAuditPage() {
  return (
    <RequireRole allowedRoles={['admin']}>
      <AdminAuditContent />
    </RequireRole>
  );
}

function AdminAuditContent() {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);

  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const abortRef = useRef(null);

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);
  const displayError = dateRangeInvalid
    ? 'Tanggal awal tidak boleh lebih besar dari tanggal akhir.'
    : errorMessage;
  const showLoading = isLoading && !dateRangeInvalid;

  useEffect(() => {
    if (dateRangeInvalid) {
      return undefined;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (actionFilter) params.set('action', actionFilter);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);

    apiFetch(`/admin/audit-logs?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const rows = res.data || [];
        const totalCount = res.total || 0;
        setLogs(rows);
        setTotal(totalCount);
        setErrorMessage('');
        setIsLoading(false);
        setStatusAnnouncement(`Menampilkan ${rows.length} dari total ${totalCount} catatan audit.`);
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setErrorMessage(err.message || 'Gagal memuat catatan audit log.');
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [page, limit, actionFilter, fromDate, toDate, dateRangeInvalid]);

  const totalPages = Math.ceil(total / limit) || 1;

  const handleReset = () => {
    setIsLoading(true);
    setActionFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const columns = [
    { key: 'createdAt', label: 'Waktu Lokal' },
    { key: 'action', label: 'Aktivitas' },
    { key: 'userName', label: 'Pelaku' },
    { key: 'entity', label: 'Objek / Ringkasan' },
    { key: 'ip', label: 'Alamat IP' },
  ];

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Catatan Audit Sistem
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Jejak aktivitas keamanan akun, perubahan peran, disposisi aduan, dan eskalasi SLA.
        </p>
      </div>

      <div role="status" aria-live="polite" className="text-xs text-emerald-900 font-medium min-h-[1rem]">
        {statusAnnouncement && !isLoading ? statusAnnouncement : ''}
      </div>

      {/* Filter Audit Log */}
      <section
        aria-label="Filter catatan audit"
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label htmlFor="audit-action-filter" className="block text-xs font-semibold text-gray-800 mb-1">
            Jenis Aktivitas
          </label>
          <select
            id="audit-action-filter"
            value={actionFilter}
            onChange={(e) => {
              setIsLoading(true);
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Aktivitas</option>
            {Object.entries(ACTION_LABELS).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-from-date" className="block text-xs font-semibold text-gray-800 mb-1">
            Dari Tanggal
          </label>
          <input
            id="audit-from-date"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setIsLoading(true);
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-invalid={dateRangeInvalid}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="audit-to-date" className="block text-xs font-semibold text-gray-800 mb-1">
            Sampai Tanggal
          </label>
          <input
            id="audit-to-date"
            type="date"
            value={toDate}
            onChange={(e) => {
              setIsLoading(true);
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-invalid={dateRangeInvalid}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <Button type="button" variant="secondary" fullWidth onClick={handleReset}>
            Atur Ulang Filter
          </Button>
        </div>
      </section>

      {displayError && (
        <div role="alert" aria-live="polite" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {displayError}
        </div>
      )}

      {showLoading ? (
        <div role="status" aria-live="polite" className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <div
            aria-hidden="true"
            className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3"
          />
          <p className="text-xs sm:text-sm text-gray-600">Memuat catatan audit...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center space-y-2">
          <h2 className="text-base font-bold text-gray-900">Belum Ada Catatan Audit</h2>
          <p className="text-xs sm:text-sm text-gray-600">
            Tidak ditemukan aktivitas yang cocok dengan filter yang dipilih.
          </p>
        </div>
      ) : (
        <>
          <Table
            caption="Daftar catatan audit aktivitas sistem CivicVoice"
            columns={columns}
            rows={logs}
            renderRow={(row) => {
              const meta = ACTION_LABELS[row.action] || { label: row.action, tone: 'neutral' };
              return (
                <tr key={row.id} className="hover:bg-gray-50 transition">
                  <td className="py-3 px-4 text-gray-700 whitespace-nowrap">
                    {formatDateTimeId(row.createdAt)}
                  </td>
                  <td className="py-3 px-4">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <p className="text-[11px] font-mono text-gray-600 mt-0.5">{row.action}</p>
                  </td>
                  <td className="py-3 px-4 text-gray-900 font-medium">
                    {row.userName || (row.userId ? row.userId.slice(0, 8) : 'Sistem / Tamu')}
                  </td>
                  <td className="py-3 px-4 text-gray-700 max-w-sm">
                    <p className="font-medium text-gray-900">
                      {row.entity || '-'} {row.entityId ? `(${row.entityId})` : ''}
                    </p>
                    {row.details && (
                      <p className="text-[11px] text-gray-600 mt-0.5">
                        {formatAuditDetails(row.details)}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-600 whitespace-nowrap">
                    {row.ip || '-'}
                  </td>
                </tr>
              );
            }}
            mobileCardRender={(row) => {
              const meta = ACTION_LABELS[row.action] || { label: row.action, tone: 'neutral' };
              return (
                <article
                  key={row.id}
                  className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="text-xs text-gray-600">{formatDateTimeId(row.createdAt)}</span>
                  </div>
                  <p className="text-xs font-semibold text-gray-900">
                    Pelaku: {row.userName || (row.userId ? row.userId.slice(0, 8) : 'Sistem / Tamu')}
                  </p>
                  <p className="text-xs text-gray-700 break-all">
                    Objek: {row.entity || '-'} {row.entityId ? `(${row.entityId})` : ''}
                  </p>
                  {row.details && (
                    <p className="text-xs text-gray-700 bg-gray-50 p-2 rounded border border-gray-200">
                      {formatAuditDetails(row.details)}
                    </p>
                  )}
                  <p className="text-[11px] font-mono text-gray-600">IP: {row.ip || '-'}</p>
                </article>
              );
            }}
          />

          {totalPages > 1 && (
            <nav aria-label="Paginasi audit log" className="flex items-center justify-between pt-2">
              <span className="text-xs text-gray-700">
                Halaman {page} dari {totalPages} ({total} catatan)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    setIsLoading(true);
                    setPage((p) => p - 1);
                  }}
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setIsLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Berikutnya
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
