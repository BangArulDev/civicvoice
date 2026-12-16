'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import NotificationBell from './NotificationBell';
import { Button, buttonClasses } from './ui/Button';

export default function Navbar() {
  const { user, role, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  const isActive = (path) => pathname === path;

  const navLinks = [];

  if (role === 'admin') {
    navLinks.push(
      { href: '/operator/antrean', label: 'Antrean Operator', active: pathname?.startsWith('/operator') },
      { href: '/admin/pengguna', label: 'Pengguna', active: pathname?.startsWith('/admin/pengguna') },
      { href: '/admin/audit', label: 'Audit Log', active: pathname?.startsWith('/admin/audit') },
      { href: '/transparansi', label: 'Transparansi', active: pathname?.startsWith('/transparansi') }
    );
  } else {
    navLinks.push({ href: '/', label: 'Beranda', active: isActive('/') });

    if (role === 'warga') {
      navLinks.push(
        { href: '/aduan/baru', label: 'Buat Aduan', active: isActive('/aduan/baru') },
        { href: '/aduan-saya', label: 'Aduan Saya', active: isActive('/aduan-saya') }
      );
    }

    if (role === 'operator') {
      navLinks.push({
        href: '/operator/antrean',
        label: 'Antrean Operator',
        active: pathname?.startsWith('/operator'),
      });
    }

    if (role === 'skpd') {
      navLinks.push({
        href: '/skpd/tugas',
        label: 'Tugas Saya',
        active: pathname?.startsWith('/skpd/tugas'),
      });
    }

    navLinks.push(
      { href: '/lacak', label: 'Lacak Aduan', active: isActive('/lacak') },
      { href: '/transparansi', label: 'Transparansi', active: pathname?.startsWith('/transparansi') }
    );
  }

  return (
    <nav aria-label="Navigasi utama" className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center">
            <Link
              href={role === 'admin' ? '/admin/pengguna' : '/'}
              onClick={closeMenu}
              className="flex items-center gap-2 font-bold text-xl text-emerald-800 tracking-tight min-h-[44px]"
            >
              <span
                aria-hidden="true"
                className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-black text-lg shadow-sm"
              >
                CV
              </span>
              <span>CivicVoice</span>
              <span className="text-xs bg-emerald-100 text-emerald-900 font-semibold px-2 py-0.5 rounded-full hidden sm:inline-block border border-emerald-200">
                Grobogan
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1 lg:space-x-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`px-3 py-2 rounded-md text-sm font-medium transition ${
                  item.active
                    ? 'text-emerald-900 bg-emerald-50 border border-emerald-200'
                    : 'text-gray-700 hover:text-emerald-800 hover:bg-gray-50'
                }`}
              >
                {item.label}
              </Link>
            ))}

            {/* User State */}
            {user ? (
              <div className="flex items-center pl-3 border-l border-gray-200 gap-3">
                <NotificationBell />
                <div className="text-right">
                  <p className="text-xs font-semibold text-gray-900 leading-tight">
                    {user.fullName || user.email}
                  </p>
                  <span className="text-[11px] text-emerald-900 font-semibold capitalize bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-200">
                    {user.role}
                  </span>
                </div>
                <Button type="button" variant="dangerOutline" size="sm" onClick={logout}>
                  Keluar
                </Button>
              </div>
            ) : (
              <div className="flex items-center pl-3 border-l border-gray-200 gap-2">
                <Link
                  href="/login"
                  className="px-3 py-2 text-sm font-medium text-gray-800 hover:text-emerald-800 rounded-md transition"
                >
                  Masuk
                </Link>
                <Link href="/register" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                  Daftar
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Bell + Hamburger Button */}
          <div className="flex items-center gap-1 md:hidden">
            {user && <NotificationBell />}
            <button
              type="button"
              onClick={toggleMenu}
              aria-expanded={isOpen}
              aria-controls="mobile-nav-menu"
              aria-label={isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-md text-gray-700 hover:text-gray-900 hover:bg-gray-100"
            >
              <svg
                aria-hidden="true"
                className="h-6 w-6"
                stroke="currentColor"
                fill="none"
                viewBox="0 0 24 24"
              >
                {isOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isOpen && (
        <div
          id="mobile-nav-menu"
          className="md:hidden border-t border-gray-200 px-4 pt-2 pb-4 space-y-1 bg-white shadow-lg"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMenu}
              aria-current={item.active ? 'page' : undefined}
              className={`min-h-[44px] flex items-center px-3 py-2 rounded-md text-base font-medium ${
                item.active
                  ? 'text-emerald-900 bg-emerald-50 border border-emerald-200'
                  : 'text-gray-800 hover:bg-gray-50'
              }`}
            >
              {item.label}
            </Link>
          ))}

          <div className="pt-3 border-t border-gray-200 mt-2">
            {user ? (
              <div className="space-y-2">
                <div className="px-3 py-1">
                  <p className="text-sm font-semibold text-gray-900">
                    {user.fullName || user.email}
                  </p>
                  <p className="text-xs text-gray-600 capitalize">Peran: {user.role}</p>
                </div>
                <Button
                  type="button"
                  variant="dangerOutline"
                  fullWidth
                  onClick={() => {
                    closeMenu();
                    logout();
                  }}
                >
                  Keluar dari Akun
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className={buttonClasses({ variant: 'subtle', size: 'md', fullWidth: true })}
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className={buttonClasses({ variant: 'primary', size: 'md', fullWidth: true })}
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
