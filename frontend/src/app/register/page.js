'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { translateIssue } from '@/lib/api';
import { Button, buttonClasses } from '@/components/ui';

export default function RegisterPage() {
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSuccess, setIsSuccess] = useState(false);

  const fullNameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const errorBoxRef = useRef(null);

  const focusFirstError = (errors) => {
    window.requestAnimationFrame(() => {
      if (errors.fullName && fullNameRef.current) {
        fullNameRef.current.focus();
      } else if (errors.email && emailRef.current) {
        emailRef.current.focus();
      } else if (errors.password && passwordRef.current) {
        passwordRef.current.focus();
      } else if (errors.confirmPassword && confirmRef.current) {
        confirmRef.current.focus();
      } else if (errorBoxRef.current) {
        errorBoxRef.current.focus();
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setFieldErrors({});

    const nextErrors = {};
    if (!fullName.trim()) nextErrors.fullName = 'Nama lengkap wajib diisi.';
    if (!email.trim()) nextErrors.email = 'Alamat email wajib diisi.';
    if (password.length < 8) nextErrors.password = 'Kata sandi minimal 8 karakter.';
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage('Mohon periksa kembali isian formulir Anda.');
      focusFirstError(nextErrors);
      return;
    }

    setIsLoading(true);

    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      setIsSuccess(true);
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
      setErrorMessage(err.message || 'Pendaftaran gagal. Silakan periksa kembali data Anda.');
      focusFirstError(errors);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div
          role="status"
          aria-live="polite"
          className="max-w-md w-full bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-gray-200 text-center"
        >
          <div
            aria-hidden="true"
            className="w-14 h-14 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto text-2xl font-bold mb-4"
          >
            ✓
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Pendaftaran Berhasil!</h1>
          <p className="text-sm text-gray-700 mb-6">
            Akun warga untuk <span className="font-semibold text-gray-900">{email}</span> telah
            berhasil dibuat. Silakan masuk untuk mulai membuat dan memantau aduan Anda.
          </p>
          <Link href="/login" className={buttonClasses({ variant: 'primary', size: 'md', fullWidth: true })}>
            Lanjut Masuk ke Akun
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-gray-200">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Daftar Akun Warga</h1>
          <p className="text-xs text-gray-600 mt-1">
            Buat akun untuk mempermudah pelacakan dan riwayat aduan publik Anda
          </p>
        </div>

        {errorMessage && (
          <div
            ref={errorBoxRef}
            tabIndex={-1}
            role="alert"
            aria-live="polite"
            className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2 focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <span aria-hidden="true" className="font-bold text-red-700 mt-0.5">
              !
            </span>
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="register-fullname"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Nama Lengkap
            </label>
            <input
              ref={fullNameRef}
              id="register-fullname"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? 'register-fullname-error' : undefined}
              placeholder="Contoh: Budi Santoso"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.fullName && (
              <p id="register-fullname-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Alamat Email
            </label>
            <input
              ref={emailRef}
              id="register-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
              placeholder="nama@email.com"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.email && (
              <p id="register-email-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Kata Sandi (Min. 8 Karakter)
            </label>
            <input
              ref={passwordRef}
              id="register-password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'register-password-error' : undefined}
              placeholder="Minimal 8 karakter"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.password && (
              <p id="register-password-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Konfirmasi Kata Sandi
            </label>
            <input
              ref={confirmRef}
              id="register-confirm-password"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-error' : undefined}
              placeholder="Ulangi kata sandi"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.confirmPassword && (
              <p id="register-confirm-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            isLoading={isLoading}
            loadingText="Memproses…"
            className="mt-2"
          >
            Daftar Akun
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-600">
          Sudah memiliki akun?{' '}
          <Link href="/login" className="font-semibold text-emerald-800 hover:text-emerald-900 underline">
            Masuk di Sini
          </Link>
        </div>
      </div>
    </div>
  );
}
