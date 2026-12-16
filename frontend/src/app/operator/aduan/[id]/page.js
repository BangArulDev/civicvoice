'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import ComplaintDetailView from '@/components/ComplaintDetailView';
import ReasonDialog from '@/components/ReasonDialog';
import SlaPanel from '@/components/SlaPanel';
import EvidenceSection from '@/components/EvidenceSection';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage, formatDateTimeId } from '@/lib/complaintHelpers';

export default function OperatorComplaintDetailPage() {
  return (
    <RequireRole allowedRoles={['operator', 'admin']}>
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <OperatorComplaintDetailContent />
      </Suspense>
    </RequireRole>
  );
}

function OperatorComplaintDetailContent() {
  const params = useParams();
  const complaintId = params?.id;

  const [complaint, setComplaint] = useState(null);
  const [categories, setCategories] = useState([]);
  const [skpdList, setSkpdList] = useState([]);

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('1');
  const [selectedSkpdId, setSelectedSkpdId] = useState('');
  const [dispositionNote, setDispositionNote] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [slaRefreshKey, setSlaRefreshKey] = useState(0);

  const [errorMessage, setErrorMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [dispositionDueAt, setDispositionDueAt] = useState('');

  const applyDetailResponse = useCallback((detailRes, catRes, skpdRes) => {
    setComplaint(detailRes);
    setCategories(catRes.data || []);
    setSkpdList(skpdRes.data || []);

    setSelectedCategoryId(String(detailRes.categoryId || ''));
    setSelectedPriority(String(detailRes.priority || 1));

    // Pilih otomatis SKPD usulan bila ada saat aduan berstatus 'diverifikasi'
    if (detailRes.suggestedSkpdId) {
      setSelectedSkpdId(String(detailRes.suggestedSkpdId));
    } else {
      setSelectedSkpdId('');
    }
    setErrorMessage('');
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!complaintId) return;
    try {
      const [detailRes, catRes, skpdRes] = await Promise.all([
        apiFetch(`/complaints/${complaintId}`),
        apiFetch('/categories'),
        apiFetch('/skpd'),
      ]);
      applyDetailResponse(detailRes, catRes, skpdRes);
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat detail aduan.'));
    } finally {
      setIsLoading(false);
    }
  }, [complaintId, applyDetailResponse]);

  useEffect(() => {
    if (!complaintId) return undefined;
    let active = true;

    Promise.all([
      apiFetch(`/complaints/${complaintId}`),
      apiFetch('/categories'),
      apiFetch('/skpd'),
    ])
      .then(([detailRes, catRes, skpdRes]) => {
        if (active) applyDetailResponse(detailRes, catRes, skpdRes);
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat detail aduan.'));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [complaintId, applyDetailResponse]);

  const handleVerify = async () => {
    setActionError('');
    setSuccessMessage('');
    setDispositionDueAt('');
    setIsSubmitting(true);

    try {
      await apiFetch(`/triage/${complaintId}/verify`, {
        method: 'PATCH',
        body: {
          action: 'verify',
          categoryId: Number(selectedCategoryId),
          priority: Number(selectedPriority),
        },
      });
      setSuccessMessage('Aduan berhasil diverifikasi dan siap didisposisikan ke SKPD.');
      await fetchDetail();
    } catch (err) {
      setActionError(formatApiErrorMessage(err, 'Gagal memverifikasi aduan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (reason) => {
    setActionError('');
    setSuccessMessage('');
    setDispositionDueAt('');
    setIsSubmitting(true);

    try {
      await apiFetch(`/triage/${complaintId}/verify`, {
        method: 'PATCH',
        body: {
          action: 'reject',
          reason,
        },
      });
      setIsRejectDialogOpen(false);
      setSuccessMessage('Aduan telah ditolak dengan alasan yang tercatat.');
      await fetchDetail();
    } catch (err) {
      setIsRejectDialogOpen(false);
      setActionError(formatApiErrorMessage(err, 'Gagal menolak aduan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDisposition = async (e) => {
    e.preventDefault();
    setActionError('');
    setSuccessMessage('');
    setDispositionDueAt('');

    if (!selectedSkpdId) {
      setActionError('Silakan pilih SKPD tujuan disposisi terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        skpdId: Number(selectedSkpdId),
      };
      if (dispositionNote.trim()) {
        payload.note = dispositionNote.trim();
      }

      const res = await apiFetch(`/complaints/${complaintId}/disposition`, {
        method: 'POST',
        body: payload,
      });

      setDispositionNote('');
      setDispositionDueAt(res.dueAt || '');
      setSuccessMessage('Aduan berhasil didisposisikan ke SKPD tujuan.');
      setSlaRefreshKey((prev) => prev + 1);
      await fetchDetail();
    } catch (err) {
      setActionError(formatApiErrorMessage(err, 'Gagal mendisposisikan aduan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryName =
    categories.find((c) => c.id === complaint?.categoryId)?.name ||
    (complaint ? `Kategori #${complaint.categoryId}` : '');

  return (
    <div className="flex-1 max-w-6xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/operator/antrean"
          className="inline-flex items-center text-xs font-semibold text-gray-600 hover:text-emerald-700 transition"
        >
          &larr; Kembali ke Antrean Operator
        </Link>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs sm:text-sm text-gray-500">Memuat detail aduan...</p>
        </div>
      ) : errorMessage ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : complaint ? (
        <>
          {successMessage && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-800 space-y-1">
              <p className="font-semibold">{successMessage}</p>
              {dispositionDueAt && (
                <p>
                  Tenggat SLA (72 jam):{' '}
                  <span className="font-bold">{formatDateTimeId(dispositionDueAt)}</span>
                </p>
              )}
            </div>
          )}

          {actionError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
              {actionError}
            </div>
          )}

          <ComplaintDetailView complaint={complaint} categoryName={categoryName}>
            <SlaPanel complaintId={complaint.id} refreshKey={slaRefreshKey} />

            {complaint.evidence && complaint.evidence.length > 0 && (
              <EvidenceSection
                complaintId={complaint.id}
                evidence={complaint.evidence}
                status={complaint.status}
                canUpload={false}
              />
            )}

            {/* Panel Aksi Status 'baru' */}
            {complaint.status === 'baru' && (
              <div className="bg-white rounded-xl border border-blue-200 shadow-sm p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Panel Verifikasi Aduan Baru
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Periksa kategori dan prioritas sebelum memverifikasi, atau tolak aduan dengan alasan yang jelas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="verify-category-select" className="block text-xs font-semibold text-gray-800 mb-1">
                      Kategori Aduan
                    </label>
                    <select
                      id="verify-category-select"
                      value={selectedCategoryId}
                      onChange={(e) => setSelectedCategoryId(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="verify-priority-select" className="block text-xs font-semibold text-gray-800 mb-1">
                      Tingkat Prioritas
                    </label>
                    <select
                      id="verify-priority-select"
                      value={selectedPriority}
                      onChange={(e) => setSelectedPriority(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    >
                      <option value="1">1 - Rendah</option>
                      <option value="2">2 - Sedang</option>
                      <option value="3">3 - Tinggi</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleVerify}
                    disabled={isSubmitting}
                    className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition disabled:opacity-50"
                  >
                    {isSubmitting ? 'Memproses…' : 'Verifikasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRejectDialogOpen(true)}
                    disabled={isSubmitting}
                    className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs sm:text-sm font-semibold text-red-800 bg-red-50 hover:bg-red-100 border border-red-300 rounded-lg transition disabled:opacity-50"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            )}

            {/* Panel Aksi Status 'diverifikasi' */}
            {complaint.status === 'diverifikasi' && (
              <form
                onSubmit={handleDisposition}
                className="bg-white rounded-xl border border-amber-300 shadow-sm p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Disposisi Aduan ke SKPD
                  </h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    Pilih dinas tujuan untuk menindaklanjuti aduan ini. Timer SLA 72 jam dimulai saat disposisi dikirim.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="disposition-skpd-select" className="block text-xs font-semibold text-gray-800 mb-1">
                      SKPD Tujuan <span className="text-red-700">*</span>
                    </label>
                    <select
                      id="disposition-skpd-select"
                      value={selectedSkpdId}
                      onChange={(e) => setSelectedSkpdId(e.target.value)}
                      disabled={isSubmitting}
                      required
                      className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    >
                      <option value="">-- Pilih SKPD Tujuan --</option>
                      {skpdList.map((skpd) => (
                        <option key={skpd.id} value={skpd.id}>
                          {skpd.name}
                          {complaint.suggestedSkpdId === skpd.id ? ' (Usulan Sistem)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="disposition-note-input" className="block text-xs font-semibold text-gray-800 mb-1">
                      Catatan Disposisi (Opsional)
                    </label>
                    <input
                      id="disposition-note-input"
                      type="text"
                      maxLength={500}
                      value={dispositionNote}
                      onChange={(e) => setDispositionNote(e.target.value)}
                      placeholder="Instruksi singkat untuk petugas SKPD..."
                      disabled={isSubmitting}
                      className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm transition disabled:opacity-50"
                  >
                    {isSubmitting ? 'Memproses…' : 'Disposisikan'}
                  </button>
                </div>
              </form>
            )}
          </ComplaintDetailView>

          <ReasonDialog
            isOpen={isRejectDialogOpen}
            title="Tolak Aduan"
            description={`Anda akan menolak aduan ${complaint.ticketNo}. Alasan penolakan akan terlihat oleh pelapor pada riwayat status.`}
            label="Alasan Penolakan"
            placeholder="Jelaskan alasan penolakan aduan ini..."
            confirmText="Ya, Tolak Aduan"
            confirmVariant="danger"
            isSubmitting={isSubmitting}
            onCancel={() => setIsRejectDialogOpen(false)}
            onConfirm={handleReject}
          />
        </>
      ) : null}
    </div>
  );
}
