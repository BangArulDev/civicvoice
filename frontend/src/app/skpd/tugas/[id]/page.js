'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import ComplaintDetailView from '@/components/ComplaintDetailView';
import ReasonDialog from '@/components/ReasonDialog';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage } from '@/lib/complaintHelpers';

export default function SkpdTaskDetailPage() {
  return (
    <RequireRole allowedRoles={['skpd']}>
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <SkpdTaskDetailContent />
      </Suspense>
    </RequireRole>
  );
}

function SkpdTaskDetailContent() {
  const params = useParams();
  const router = useRouter();
  const complaintId = params?.id;

  const [complaint, setComplaint] = useState(null);
  const [categories, setCategories] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReturnDialogOpen, setIsReturnDialogOpen] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!complaintId) return undefined;
    let active = true;

    Promise.all([
      apiFetch(`/complaints/${complaintId}`),
      apiFetch('/categories'),
    ])
      .then(([detailRes, catRes]) => {
        if (!active) return;
        setComplaint(detailRes);
        setCategories(catRes.data || []);
        setErrorMessage('');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat detail tugas aduan.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [complaintId]);

  const handleReturnToOperator = async (reason) => {
    setActionError('');
    setIsSubmitting(true);

    try {
      await apiFetch(`/complaints/${complaintId}/return`, {
        method: 'POST',
        body: { reason },
      });
      setIsReturnDialogOpen(false);
      // Setelah dikembalikan, aduan bukan lagi milik SKPD ini, arahkan kembali ke daftar tugas
      router.push('/skpd/tugas');
    } catch (err) {
      setIsReturnDialogOpen(false);
      setActionError(formatApiErrorMessage(err, 'Gagal mengembalikan aduan ke operator.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryName =
    categories.find((c) => c.id === complaint?.categoryId)?.name ||
    (complaint ? `Kategori #${complaint.categoryId}` : '');

  const canReturn = complaint && ['didisposisi', 'diterima'].includes(complaint.status);

  return (
    <div className="flex-1 max-w-6xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/skpd/tugas"
          className="inline-flex items-center text-xs font-semibold text-gray-600 hover:text-emerald-700 transition"
        >
          &larr; Kembali ke Daftar Tugas SKPD
        </Link>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-gray-500">Memuat detail tugas...</p>
        </div>
      ) : errorMessage ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : complaint ? (
        <>
          {actionError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
              {actionError}
            </div>
          )}

          <ComplaintDetailView complaint={complaint} categoryName={categoryName}>
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Tindakan Petugas SKPD</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Jika aduan ini bukan kewenangan dinas Anda, kembalikan ke antrean operator beserta alasannya.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* TODO: Langkah 10 - Tambahkan tombol ubah status progres (diterima, diproses, selesai) dan unggah foto bukti */}
                {canReturn && (
                  <button
                    type="button"
                    onClick={() => setIsReturnDialogOpen(true)}
                    disabled={isSubmitting}
                    className="px-4 py-2 text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition disabled:opacity-50"
                  >
                    Kembalikan ke Operator
                  </button>
                )}
              </div>
            </div>
          </ComplaintDetailView>

          <ReasonDialog
            isOpen={isReturnDialogOpen}
            title="Kembalikan Aduan ke Operator"
            description={`Aduan ${complaint.ticketNo} akan dikembalikan ke antrean verifikasi operator dan timer SLA saat ini akan dihentikan.`}
            label="Alasan Pengembalian"
            placeholder="Jelaskan mengapa aduan bukan kewenangan SKPD Anda..."
            confirmText="Ya, Kembalikan"
            confirmVariant="warning"
            isSubmitting={isSubmitting}
            onCancel={() => setIsReturnDialogOpen(false)}
            onConfirm={handleReturnToOperator}
          />
        </>
      ) : null}
    </div>
  );
}
