'use client';

import { useState, useRef } from 'react';
import { apiFetch, translateIssue } from '@/lib/api';
import { Dialog, Button } from './ui';

const ROLE_RANK = {
  warga: 1,
  skpd: 2,
  operator: 3,
  admin: 4,
};

function evaluatePasswordStrength(password) {
  if (!password) {
    return { label: 'Belum diisi', toneClass: 'bg-gray-200', widthClass: 'w-0', textClass: 'text-gray-600' };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8 || score <= 2) {
    return {
      label: 'Lemah (gunakan min. 8 karakter kombinasi huruf dan angka)',
      toneClass: 'bg-red-600',
      widthClass: 'w-1/3',
      textClass: 'text-red-700',
    };
  }
  if (score <= 3) {
    return {
      label: 'Sedang',
      toneClass: 'bg-amber-600',
      widthClass: 'w-2/3',
      textClass: 'text-amber-800',
    };
  }
  return {
    label: 'Kuat',
    toneClass: 'bg-emerald-700',
    widthClass: 'w-full',
    textClass: 'text-emerald-800',
  };
}

export function CreateUserDialog({ isOpen, onClose, skpdList = [], onCreated }) {
  if (!isOpen) return null;
  return <CreateUserDialogInner onClose={onClose} skpdList={skpdList} onCreated={onCreated} />;
}

function CreateUserDialogInner({ onClose, skpdList, onCreated }) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('operator');
  const [skpdId, setSkpdId] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const emailRef = useRef(null);
  const fullNameRef = useRef(null);
  const passwordRef = useRef(null);
  const skpdRef = useRef(null);
  const errorBoxRef = useRef(null);

  const strength = evaluatePasswordStrength(password);

  const focusFirstError = (errors) => {
    window.requestAnimationFrame(() => {
      if (errors.email && emailRef.current) emailRef.current.focus();
      else if (errors.fullName && fullNameRef.current) fullNameRef.current.focus();
      else if (errors.password && passwordRef.current) passwordRef.current.focus();
      else if (errors.skpdId && skpdRef.current) skpdRef.current.focus();
      else if (errorBoxRef.current) errorBoxRef.current.focus();
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Alamat email wajib diisi.';
    if (!fullName.trim()) nextErrors.fullName = 'Nama lengkap wajib diisi.';
    if (password.length < 8) nextErrors.password = 'Kata sandi minimal 8 karakter.';
    if (role === 'skpd' && !skpdId) nextErrors.skpdId = 'SKPD wajib dipilih untuk peran skpd.';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Mohon periksa kembali isian formulir petugas baru.');
      focusFirstError(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        email: email.trim(),
        fullName: fullName.trim(),
        password,
        role,
      };
      if (role === 'skpd') {
        payload.skpdId = Number(skpdId);
      }

      const created = await apiFetch('/admin/users', {
        method: 'POST',
        body: payload,
      });

      onCreated(created);
    } catch (err) {
      const errors = {};
      if (err.details && Array.isArray(err.details) && err.details.length > 0) {
        err.details.forEach((d) => {
          if (d.field) {
            errors[d.field] = translateIssue(d.issue, d.message);
          }
        });
        setFieldErrors(errors);
      }
      if (err.status === 409) {
        errors.email = err.message || 'Alamat email sudah terdaftar.';
        setFieldErrors(errors);
      }
      setFormError(err.message || 'Gagal membuat akun petugas.');
      focusFirstError(errors);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      disableEscape={isSubmitting}
      title="Tambah Petugas Baru"
      description="Buat akun operator, petugas SKPD, atau administrator dengan kata sandi awal."
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        {formError && (
          <div
            ref={errorBoxRef}
            tabIndex={-1}
            role="alert"
            aria-live="polite"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            {formError}
          </div>
        )}

        <div>
          <label htmlFor="create-user-email" className="block text-xs font-semibold text-gray-800 mb-1">
            Alamat Email <span className="text-red-700">*</span>
          </label>
          <input
            ref={emailRef}
            id="create-user-email"
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'create-user-email-err' : undefined}
            placeholder="petugas@civicvoice.grobo.go.id"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          {fieldErrors.email && (
            <p id="create-user-email-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-user-fullname" className="block text-xs font-semibold text-gray-800 mb-1">
            Nama Lengkap <span className="text-red-700">*</span>
          </label>
          <input
            ref={fullNameRef}
            id="create-user-fullname"
            type="text"
            required
            maxLength={150}
            autoComplete="off"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'create-user-fullname-err' : undefined}
            placeholder="Contoh: Siti Aminah"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          {fieldErrors.fullName && (
            <p id="create-user-fullname-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-user-password" className="block text-xs font-semibold text-gray-800 mb-1">
            Kata Sandi Awal (Min. 8 Karakter) <span className="text-red-700">*</span>
          </label>
          <div className="flex gap-2">
            <input
              ref={passwordRef}
              id="create-user-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password
                  ? 'create-user-password-strength create-user-password-err'
                  : 'create-user-password-strength'
              }
              placeholder="Minimal 8 karakter"
              className="flex-1 min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            >
              {showPassword ? 'Tutup' : 'Lihat'}
            </Button>
          </div>
          <div id="create-user-password-strength" className="mt-2 space-y-1">
            <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden" aria-hidden="true">
              <div className={`h-full transition-all duration-200 ${strength.toneClass} ${strength.widthClass}`} />
            </div>
            <p className={`text-xs font-medium ${strength.textClass}`}>
              Kekuatan kata sandi: {strength.label}
            </p>
          </div>
          {fieldErrors.password && (
            <p id="create-user-password-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="create-user-role" className="block text-xs font-semibold text-gray-800 mb-1">
            Peran Petugas <span className="text-red-700">*</span>
          </label>
          <select
            id="create-user-role"
            value={role}
            onChange={(e) => {
              const nextRole = e.target.value;
              setRole(nextRole);
              if (nextRole !== 'skpd') setSkpdId('');
            }}
            disabled={isSubmitting}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="operator">Operator</option>
            <option value="skpd">Petugas SKPD</option>
            <option value="admin">Administrator</option>
          </select>
        </div>

        {role === 'skpd' && (
          <div>
            <label htmlFor="create-user-skpd" className="block text-xs font-semibold text-gray-800 mb-1">
              SKPD / Dinas Terkait <span className="text-red-700">*</span>
            </label>
            <select
              ref={skpdRef}
              id="create-user-skpd"
              value={skpdId}
              onChange={(e) => setSkpdId(e.target.value)}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.skpdId)}
              aria-describedby={fieldErrors.skpdId ? 'create-user-skpd-err' : undefined}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <option value="">-- Pilih SKPD --</option>
              {skpdList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            {fieldErrors.skpdId && (
              <p id="create-user-skpd-err" className="text-xs text-red-700 mt-1">
                {fieldErrors.skpdId}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <Button type="button" variant="subtle" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting} loadingText="Memproses…">
            Simpan Petugas
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function EditUserDialog({
  user,
  currentUserId,
  onClose,
  skpdList = [],
  onUpdated,
}) {
  if (!user) return null;
  return (
    <EditUserDialogInner
      key={user.id}
      user={user}
      currentUserId={currentUserId}
      onClose={onClose}
      skpdList={skpdList}
      onUpdated={onUpdated}
    />
  );
}

function EditUserDialogInner({ user, currentUserId, onClose, skpdList, onUpdated }) {
  const isSelf = user.id === currentUserId;

  const [role, setRole] = useState(user.role);
  const [skpdId, setSkpdId] = useState(user.skpdId ? String(user.skpdId) : '');
  const [isActive, setIsActive] = useState(Boolean(user.isActive));

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const errorBoxRef = useRef(null);
  const skpdRef = useRef(null);

  const isDeactivating = Boolean(user.isActive) && !isActive;
  const isDemoting = (ROLE_RANK[role] || 0) < (ROLE_RANK[user.role] || 0);
  const needsConfirmation = isDeactivating || isDemoting;

  const submitChanges = async () => {
    setFormError('');
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const payload = {
        role,
        isActive,
        skpdId: role === 'skpd' ? Number(skpdId) : null,
      };

      const updated = await apiFetch(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: payload,
      });

      setIsConfirmOpen(false);
      onUpdated(updated);
    } catch (err) {
      setIsConfirmOpen(false);
      const errors = {};
      if (err.details && Array.isArray(err.details) && err.details.length > 0) {
        err.details.forEach((d) => {
          if (d.field) {
            errors[d.field] = translateIssue(d.issue, d.message);
          }
        });
        setFieldErrors(errors);
      }
      setFormError(err.message || 'Gagal memperbarui akun pengguna.');
      window.requestAnimationFrame(() => {
        if (errorBoxRef.current) errorBoxRef.current.focus();
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    if (isSelf) {
      setFormError('Anda tidak dapat mengubah peran atau status aktif akun Anda sendiri.');
      return;
    }

    if (role === 'skpd' && !skpdId) {
      setFieldErrors({ skpdId: 'SKPD wajib dipilih untuk peran skpd.' });
      setFormError('Mohon pilih SKPD tujuan untuk petugas SKPD.');
      window.requestAnimationFrame(() => {
        if (skpdRef.current) skpdRef.current.focus();
      });
      return;
    }

    if (needsConfirmation) {
      setIsConfirmOpen(true);
      return;
    }

    submitChanges();
  };

  return (
    <>
      <Dialog
        isOpen={!isConfirmOpen}
        onClose={onClose}
        disableEscape={isSubmitting}
        title={`Ubah Akun: ${user.fullName}`}
        description={user.email}
        size="md"
      >
        <form onSubmit={handleFormSubmit} noValidate className="p-5 space-y-4">
          {isSelf && (
            <div
              role="note"
              className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900"
            >
              Anda sedang membuka akun Anda sendiri. Demi keamanan, menonaktifkan atau menurunkan peran diri sendiri dinonaktifkan.
            </div>
          )}

          {formError && (
            <div
              ref={errorBoxRef}
              tabIndex={-1}
              role="alert"
              aria-live="polite"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="edit-user-role" className="block text-xs font-semibold text-gray-800 mb-1">
              Peran Pengguna
            </label>
            <select
              id="edit-user-role"
              value={role}
              onChange={(e) => {
                const nextRole = e.target.value;
                setRole(nextRole);
                if (nextRole !== 'skpd') setSkpdId('');
              }}
              disabled={isSubmitting || isSelf}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:bg-gray-100 disabled:text-gray-600"
            >
              <option value="warga">Warga</option>
              <option value="operator">Operator</option>
              <option value="skpd">Petugas SKPD</option>
              <option value="admin">Administrator</option>
            </select>
          </div>

          {role === 'skpd' && (
            <div>
              <label htmlFor="edit-user-skpd" className="block text-xs font-semibold text-gray-800 mb-1">
                SKPD / Dinas Terkait <span className="text-red-700">*</span>
              </label>
              <select
                ref={skpdRef}
                id="edit-user-skpd"
                value={skpdId}
                onChange={(e) => setSkpdId(e.target.value)}
                disabled={isSubmitting || isSelf}
                aria-invalid={Boolean(fieldErrors.skpdId)}
                aria-describedby={fieldErrors.skpdId ? 'edit-user-skpd-err' : undefined}
                className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                <option value="">-- Pilih SKPD --</option>
                {skpdList.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {fieldErrors.skpdId && (
                <p id="edit-user-skpd-err" className="text-xs text-red-700 mt-1">
                  {fieldErrors.skpdId}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-gray-50">
            <div>
              <span id="edit-user-active-label" className="block text-xs font-semibold text-gray-900">
                Status Akun
              </span>
              <span className="text-xs text-gray-600">
                {isActive ? 'Aktif — pengguna dapat masuk dan menggunakan sesi' : 'Nonaktif — login dan token langsung ditolak'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-labelledby="edit-user-active-label"
              disabled={isSubmitting || isSelf}
              onClick={() => setIsActive((prev) => !prev)}
              className={`min-h-[44px] min-w-[84px] px-3 py-1.5 rounded-lg text-xs font-bold border transition disabled:opacity-50 disabled:cursor-not-allowed ${
                isActive
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-gray-200 text-gray-800 border-gray-300'
              }`}
            >
              {isActive ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <Button type="button" variant="subtle" onClick={onClose} disabled={isSubmitting}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSelf}
              isLoading={isSubmitting}
              loadingText="Memproses…"
            >
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Dialog Konfirmasi Menonaktifkan / Menurunkan Peran */}
      <Dialog
        isOpen={isConfirmOpen}
        onClose={() => {
          if (!isSubmitting) setIsConfirmOpen(false);
        }}
        disableEscape={isSubmitting}
        title="Konfirmasi Perubahan Keamanan Akun"
        size="sm"
      >
        <div className="p-5 space-y-4">
          <p className="text-sm text-gray-800 leading-relaxed">
            Anda akan{' '}
            {isDeactivating && isDemoting
              ? `menonaktifkan akun dan menurunkan peran`
              : isDeactivating
              ? `menonaktifkan akun`
              : `menurunkan peran`}{' '}
            pengguna <span className="font-bold text-gray-900">{user.fullName}</span> ({user.email}).
            Sesi aktif pengguna ini akan langsung dicabut.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <Button
              type="button"
              variant="subtle"
              onClick={() => setIsConfirmOpen(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={submitChanges}
              isLoading={isSubmitting}
              loadingText="Memproses…"
            >
              Ya, Lanjutkan
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
