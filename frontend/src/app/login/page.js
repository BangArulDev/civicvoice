'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const errorBoxRef = useRef(null);

  const focusFirstError = (errors) => {
    window.requestAnimationFrame(() => {
      if (errors.email && emailRef.current) {
        emailRef.current.focus();
      } else if (errors.password && passwordRef.current) {
        passwordRef.current.focus();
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
    if (!email.trim()) {
      nextErrors.email = 'Alamat email wajib diisi.';
    }
    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage('Mohon lengkapi email dan kata sandi terlebih dahulu.');
      focusFirstError(nextErrors);
      return;
    }

    setIsLoading(true);

    try {
      const user = await login({ email: email.trim(), password });

      // Arahkan pengguna berdasarkan peran masing-masing
      if (user.role === 'warga') {
        router.push('/aduan/baru');
      } else if (user.role === 'operator') {
        router.push('/operator/antrean');
      } else if (user.role === 'skpd') {
        router.push('/skpd/tugas');
      } else if (user.role === 'admin') {
        router.push('/admin/pengguna');
      } else {
        router.push('/');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.');
      window.requestAnimationFrame(() => {
        if (errorBoxRef.current) errorBoxRef.current.focus();
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-gray-200">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Masuk ke Akun</h1>
          <p className="text-xs text-gray-600 mt-1">
            Gunakan akun CivicVoice Anda untuk mengakses layanan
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
              htmlFor="login-email"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Alamat Email
            </label>
            <input
              ref={emailRef}
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              placeholder="nama@email.com"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.email && (
              <p id="login-email-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
            >
              Kata Sandi
            </label>
            <input
              ref={passwordRef}
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              placeholder="Masukkan kata sandi"
              className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-emerald-700"
            />
            {fieldErrors.password && (
              <p id="login-password-error" className="text-xs text-red-700 mt-1">
                {fieldErrors.password}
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
            Masuk
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-600">
          Belum memiliki akun warga?{' '}
          <Link href="/register" className="font-semibold text-emerald-800 hover:text-emerald-900 underline">
            Daftar Akun Baru
          </Link>
        </div>
      </div>
    </div>
  );
}
