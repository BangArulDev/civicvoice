'use client';

import { useState, useEffect, Suspense, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import StatusTimeline from '@/components/StatusTimeline';
import EvidenceSection from '@/components/EvidenceSection';
import { apiFetch } from '@/lib/api';
import { Button, StatusBadge } from '@/components/ui';

export default function LacakPage() {
  return (
    <Suspense
      fallback={
        <div role="status" aria-live="polite" className="flex-1 flex items-center justify-center p-8">
          <div
            aria-hidden="true"
            className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin"
          />
          <span className="sr-only">Memuat halaman pelacakan...</span>
        </div>
      }
    >
      <LacakContainer />
    </Suspense>
  );
}

function LacakContainer() {
  const searchParams = useSearchParams();
  const initialTicket = searchParams.get('tiket') || '';

  const [ticketInput, setTicketInput] = useState(initialTicket);
  const [trackResult, setTrackResult] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(initialTicket));
  const [errorMessage, setErrorMessage] = useState('');

  const inputRef = useRef(null);

  const handleTrack = useCallback(async (ticketToSearch) => {
    const cleanTicket = (ticketToSearch || '').trim();
    if (!cleanTicket) {
      setErrorMessage('Masukkan nomor tiket aduan yang ingin dilacak.');
      setTrackResult(null);
      if (inputRef.current) inputRef.current.focus();
      return;
    }

    setIsLoading(true);
    setErrorMessage('');
    setTrackResult(null);

    try {
      const data = await apiFetch(`/complaints/track/${encodeURIComponent(cleanTicket)}`);
      setTrackResult(data);
    } catch (err) {
      if (err.status === 404 || err.code === 'NOT_FOUND') {
        setErrorMessage('Nomor tiket tidak ditemukan. Pastikan format nomor tiket benar (contoh: CV-20261115-0001).');
      } else {
        setErrorMessage(err.message || 'Gagal melacak status tiket. Silakan coba beberapa saat lagi.');
      }
      window.requestAnimationFrame(() => {
        if (inputRef.current) inputRef.current.focus();
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const cleanTicket = (initialTicket || '').trim();
    if (!cleanTicket) return undefined;

    let active = true;
    apiFetch(`/complaints/track/${encodeURIComponent(cleanTicket)}`)
      .then((data) => {
        if (!active) return;
        setTrackResult(data);
        setErrorMessage('');
      })
      .catch((err) => {
        if (!active) return;
        setTrackResult(null);
        if (err.status === 404 || err.code === 'NOT_FOUND') {
          setErrorMessage('Nomor tiket tidak ditemukan. Pastikan format nomor tiket benar (contoh: CV-20261115-0001).');
        } else {
          setErrorMessage(err.message || 'Gagal melacak status tiket. Silakan coba beberapa saat lagi.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialTicket]);

  const handleSubmit = (e) => {
    e.preventDefault();
    handleTrack(ticketInput);
  };

  return (
    <div className="flex-1 max-w-3xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="text-center max-w-xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Lacak Status Aduan
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Pantau transparansi progres penanganan aduan masyarakat secara real-time tanpa perlu masuk ke akun
        </p>
      </div>

      {/* Form Input Nomor Tiket */}
      <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-sm">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="track-ticket-input" className="block text-xs font-semibold text-gray-800 mb-1">
              Nomor Tiket Aduan
            </label>
            <input
              ref={inputRef}
              id="track-ticket-input"
              type="text"
              required
              value={ticketInput}
              onChange={(e) => setTicketInput(e.target.value.toUpperCase())}
              aria-invalid={Boolean(errorMessage)}
              aria-describedby={errorMessage ? 'track-ticket-error' : undefined}
              placeholder="Contoh: CV-20261115-0001"
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-mono text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 uppercase tracking-wider"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isLoading}
            loadingText="Memproses…"
            className="whitespace-nowrap"
          >
            Lacak Status
          </Button>
        </form>
      </div>

      {errorMessage && (
        <div
          id="track-ticket-error"
          role="alert"
          aria-live="polite"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-3"
        >
          <span aria-hidden="true" className="font-bold text-red-700 mt-0.5">
            !
          </span>
          <span>{errorMessage}</span>
        </div>
      )}

      {trackResult && (
        <div role="status" aria-live="polite" className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-gray-200 gap-2">
              <div>
                <span className="text-xs uppercase font-semibold text-gray-600 tracking-wider">
                  Nomor Tiket
                </span>
                <h2 className="text-xl sm:text-2xl font-mono font-bold text-emerald-900">
                  {trackResult.ticketNo}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-600">Status Terkini:</span>
                <StatusBadge status={trackResult.status} />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">
                Linimasa Penanganan
              </h3>
              <StatusTimeline history={trackResult.history || []} />
            </div>
          </div>

          {trackResult.status === 'selesai' &&
            trackResult.evidence &&
            trackResult.evidence.length > 0 && (
              <EvidenceSection
                evidence={trackResult.evidence}
                status={trackResult.status}
                canUpload={false}
                complaintTitle={trackResult.ticketNo}
              />
            )}
        </div>
      )}
    </div>
  );
}
