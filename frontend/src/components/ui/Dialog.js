'use client';

import { useEffect, useId, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-3xl',
};

export default function Dialog({
  isOpen,
  onClose,
  title,
  description,
  size = 'md',
  disableEscape = false,
  hideHeader = false,
  className = '',
  children,
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Pindahkan fokus ke elemen interaktif pertama di dalam dialog setelah terpasang
    const focusTimer = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = panel.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !disableEscape) {
        e.preventDefault();
        if (onCloseRef.current) onCloseRef.current();
        return;
      }

      // Perangkap fokus Tab dan Shift+Tab agar tetap berada di dalam dialog
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) {
          e.preventDefault();
          panelRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || document.activeElement === panelRef.current) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;

      // Kembalikan fokus ke elemen pemicu saat dialog ditutup
      const triggerEl = previousFocusRef.current;
      if (triggerEl && typeof triggerEl.focus === 'function' && document.contains(triggerEl)) {
        triggerEl.focus();
      }
    };
  }, [isOpen, disableEscape]);

  if (!isOpen) return null;

  const widthClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => {
        if (!disableEscape && onClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-xl border border-gray-200 shadow-xl w-full ${widthClass} max-h-[90vh] overflow-y-auto focus:outline-none ${className}`.trim()}
      >
        {hideHeader ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-gray-100">
            <div>
              <h2 id={titleId} className="text-base font-bold text-gray-900">
                {title}
              </h2>
              {description && (
                <p id={descId} className="text-xs text-gray-600 mt-1">
                  {description}
                </p>
              )}
            </div>
            {onClose && !disableEscape && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog"
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  &times;
                </span>
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
