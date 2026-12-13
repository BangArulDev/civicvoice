'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import ComplaintDetailView from '@/components/ComplaintDetailView';
import ReasonDialog from '@/components/ReasonDialog';
import SlaPanel from '@/components/SlaPanel';
import SkpdProgressPanel from '@/components/SkpdProgressPanel';
import EvidenceSection from '@/components/EvidenceSection';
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
  const [slaRefreshKey, setSlaRefreshKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReturnDialogOpen, setIsReturnDialogOpen] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const reloadDetail = useCallback(async () => {
    if (!complaintId) return;
    try {
      const [detailRes, catRes] = await Promise.all([
        apiFetch(`/complaints/${complaintId}`),
        apiFetch('/categories'),
      ]);
      setComplaint(detailRes);
      setCategories(catRes.data || []);
      setErrorMessage('');
      setSlaRefreshKey((prev) => prev + 1);
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat detail tugas aduan.'));
    } finally {
      setIsLoading(false);
    }
  }, [complaintId]);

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

  const evidenceList = complaint?.evidence || [];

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
            <SlaPanel complaintId={complaint.id} refreshKey={slaRefreshKey} />

            <SkpdProgressPanel
              complaint={complaint}
              hasEvidence={evidenceList.length > 0}
              onUpdated={reloadDetail}
              onOpenReturn={() => setIsReturnDialogOpen(true)}
              isBusyExternally={isSubmitting}
            />

            <EvidenceSection
              complaintId={complaint.id}
              evidence={evidenceList}
              status={complaint.status}
              canUpload={true}
              onUploaded={reloadDetail}
            />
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
