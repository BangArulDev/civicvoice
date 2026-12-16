'use client';

import { useState, useEffect, useRef } from 'react';
import RequireRole from '@/components/RequireRole';
import { apiFetch } from '@/lib/api';
import { formatDateTimeId } from '@/lib/complaintHelpers';
import { useAuth } from '@/lib/auth';
import { Button, Badge, Table } from '@/components/ui';
import { CreateUserDialog, EditUserDialog } from '@/components/AdminUserDialogs';

const ROLE_LABELS = {
  warga: { label: 'Warga', tone: 'neutral' },
  operator: { label: 'Operator', tone: 'blue' },
  skpd: { label: 'SKPD', tone: 'purple' },
  admin: { label: 'Admin', tone: 'indigo' },
};

export default function AdminPenggunaPage() {
  return (
    <RequireRole allowedRoles={['admin']}>
      <AdminPenggunaContent />
    </RequireRole>
  );
}

function AdminPenggunaContent() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [skpdList, setSkpdList] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [total, setTotal] = useState(0);

  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const abortRef = useRef(null);

  // Muat daftar SKPD aktif untuk pilihan dropdown pada dialog
  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/skpd', { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setSkpdList(res.data || []);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  // Debounce 400 ms untuk pencarian teks
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timerId);
  }, [searchInput]);

  // Ambil daftar pengguna dengan pembatalan permintaan lama (AbortController)
  useEffect(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (roleFilter) params.set('role', roleFilter);
    if (activeFilter) params.set('isActive', activeFilter);
    if (debouncedQuery) params.set('q', debouncedQuery);

    apiFetch(`/admin/users?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const rows = res.data || [];
        const totalCount = res.total || 0;
        setUsers(rows);
        setTotal(totalCount);
        setErrorMessage('');
        setIsLoading(false);
        setStatusAnnouncement(`Menampilkan ${rows.length} dari total ${totalCount} akun pengguna.`);
      })
      .catch((err) => {
        if (err.name === 'AbortError' || controller.signal.aborted) return;
        setErrorMessage(err.message || 'Gagal memuat daftar pengguna.');
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [page, limit, roleFilter, activeFilter, debouncedQuery, reloadNonce]);

  const totalPages = Math.ceil(total / limit) || 1;

  const columns = [
    { key: 'fullName', label: 'Nama' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Peran' },
    { key: 'skpdName', label: 'SKPD' },
    { key: 'isActive', label: 'Status' },
    { key: 'createdAt', label: 'Tanggal Dibuat' },
    { key: 'actions', label: 'Aksi', align: 'right' },
  ];

  const handleCreated = (createdUser) => {
    setIsCreateOpen(false);
    setStatusAnnouncement(`Akun petugas ${createdUser.fullName} berhasil dibuat.`);
    setReloadNonce((n) => n + 1);
  };

  const handleUpdated = (updatedUser) => {
    setEditingUser(null);
    setStatusAnnouncement(`Akun ${updatedUser.fullName} berhasil diperbarui.`);
    setReloadNonce((n) => n + 1);
  };

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Pengelolaan Pengguna
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            Kelola akun petugas operator, SKPD, administrator, serta status aktif pengguna sistem.
          </p>
        </div>

        <Button type="button" variant="primary" onClick={() => setIsCreateOpen(true)}>
          + Tambah Petugas
        </Button>
      </div>

      {/* Pengumuman Status Dinamis */}
      <div role="status" aria-live="polite" className="text-xs text-emerald-900 font-medium min-h-[1rem]">
        {statusAnnouncement && !isLoading ? statusAnnouncement : ''}
      </div>

      {/* Filter & Pencarian */}
      <section
        aria-label="Filter dan pencarian pengguna"
        className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        <div className="sm:col-span-2 lg:col-span-2">
          <label htmlFor="admin-users-search" className="block text-xs font-semibold text-gray-800 mb-1">
            Cari Nama atau Email
          </label>
          <input
            id="admin-users-search"
            type="search"
            value={searchInput}
            onChange={(e) => {
              setIsLoading(true);
              setSearchInput(e.target.value);
            }}
            placeholder="Ketik nama atau alamat email..."
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div>
          <label htmlFor="admin-users-role-filter" className="block text-xs font-semibold text-gray-800 mb-1">
            Filter Peran
          </label>
          <select
            id="admin-users-role-filter"
            value={roleFilter}
            onChange={(e) => {
              setIsLoading(true);
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Peran</option>
            <option value="warga">Warga</option>
            <option value="operator">Operator</option>
            <option value="skpd">Petugas SKPD</option>
            <option value="admin">Administrator</option>
          </select>
        </div>

        <div>
          <label htmlFor="admin-users-status-filter" className="block text-xs font-semibold text-gray-800 mb-1">
            Status Aktif
          </label>
          <select
            id="admin-users-status-filter"
            value={activeFilter}
            onChange={(e) => {
              setIsLoading(true);
              setActiveFilter(e.target.value);
              setPage(1);
            }}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">Semua Status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>
        </div>
      </section>

      {errorMessage && (
        <div role="alert" aria-live="polite" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-live="polite" className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <div
            aria-hidden="true"
            className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3"
          />
          <p className="text-xs sm:text-sm text-gray-600">Memuat daftar pengguna...</p>
        </div>
      ) : users.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center space-y-2">
          <h2 className="text-base font-bold text-gray-900">Tidak Ada Pengguna Ditemukan</h2>
          <p className="text-xs sm:text-sm text-gray-600">
            Coba ubah kata kunci pencarian atau atur ulang filter peran/status.
          </p>
        </div>
      ) : (
        <>
          <Table
            caption="Daftar akun pengguna CivicVoice"
            columns={columns}
            rows={users}
            renderRow={(item) => {
              const roleMeta = ROLE_LABELS[item.role] || { label: item.role, tone: 'neutral' };
              const isSelf = currentUser && item.id === currentUser.id;
              return (
                <tr key={item.id} className="hover:bg-gray-50 transition">
                  <td className="py-3 px-4 font-semibold text-gray-900">
                    <div>{item.fullName}</div>
                    {isSelf && (
                      <span className="text-[11px] font-medium text-emerald-800">
                        (Akun Anda saat ini)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-gray-700">{item.email}</td>
                  <td className="py-3 px-4">
                    <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                  </td>
                  <td className="py-3 px-4 text-gray-700">{item.skpdName || '-'}</td>
                  <td className="py-3 px-4">
                    <Badge tone={item.isActive ? 'emerald' : 'red'}>
                      {item.isActive ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                    {formatDateTimeId(item.createdAt)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {isSelf ? (
                      <div className="inline-flex flex-col items-end gap-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled
                          aria-label={`Ubah akun ${item.fullName} (dinonaktifkan untuk akun sendiri)`}
                          title="Akun Anda sendiri tidak dapat dinonaktifkan atau diturunkan perannya"
                        >
                          Ubah
                        </Button>
                        <span className="text-[11px] text-gray-600">Akun sendiri terkunci</span>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        aria-label={`Ubah akun ${item.fullName} (${item.email})`}
                        onClick={() => setEditingUser(item)}
                      >
                        Ubah
                      </Button>
                    )}
                  </td>
                </tr>
              );
            }}
            mobileCardRender={(item) => {
              const roleMeta = ROLE_LABELS[item.role] || { label: item.role, tone: 'neutral' };
              const isSelf = currentUser && item.id === currentUser.id;
              return (
                <article
                  key={item.id}
                  className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-bold text-gray-900 break-words">
                        {item.fullName}
                      </h2>
                      <Badge tone={item.isActive ? 'emerald' : 'red'}>
                        {item.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-700 break-all">{item.email}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                      {item.skpdName && (
                        <span className="text-xs text-gray-700 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                          {item.skpdName}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 pt-1">
                      Dibuat: {formatDateTimeId(item.createdAt)}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    {isSelf ? (
                      <div className="space-y-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          fullWidth
                          disabled
                          aria-label={`Ubah akun ${item.fullName} (dinonaktifkan untuk akun sendiri)`}
                        >
                          Ubah
                        </Button>
                        <p className="text-xs text-gray-600 text-center">
                          Akun Anda sendiri tidak dapat diubah di sini.
                        </p>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        aria-label={`Ubah akun ${item.fullName} (${item.email})`}
                        onClick={() => setEditingUser(item)}
                      >
                        Ubah
                      </Button>
                    )}
                  </div>
                </article>
              );
            }}
          />

          {/* Paginasi */}
          {totalPages > 1 && (
            <nav aria-label="Paginasi daftar pengguna" className="flex items-center justify-between pt-2">
              <span className="text-xs text-gray-700">
                Halaman {page} dari {totalPages} ({total} akun)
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

      <CreateUserDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        skpdList={skpdList}
        onCreated={handleCreated}
      />

      <EditUserDialog
        user={editingUser}
        currentUserId={currentUser?.id}
        onClose={() => setEditingUser(null)}
        skpdList={skpdList}
        onUpdated={handleUpdated}
      />
    </div>
  );
}
