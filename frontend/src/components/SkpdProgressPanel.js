'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage } from '@/lib/complaintHelpers';
import { Dialog, Button } from './ui';

const NEXT_STEP_BY_STATUS = {
  didisposisi: {
    targetStatus: 'diterima',
    buttonLabel: 'Terima Tugas',
    confirmTitle: 'Konfirmasi Penerimaan Tugas',
    confirmDesc: 'Aduan ini akan ditandai sebagai Diterima oleh dinas Anda.',
    buttonClasses: 'bg-indigo-700 hover:bg-indigo-800 text-white border-transparent',
    variant: 'primary',
  },
  diterima: {
    targetStatus: 'diproses',
    buttonLabel: 'Mulai Proses',
    confirmTitle: 'Konfirmasi Mulai Proses Penanganan',
    confirmDesc: 'Status aduan akan diperbarui menjadi Diproses di lapangan.',
    buttonClasses: 'bg-sky-700 hover:bg-sky-800 text-white border-transparent',
    variant: 'primary',
  },
  diproses: {
    targetStatus: 'selesai',
    buttonLabel: 'Tandai Selesai',
    confirmTitle: 'Konfirmasi Penyelesaian Aduan',
    confirmDesc: 'Aduan akan ditandai Selesai dan timer SLA akan dihentikan.',
    buttonClasses: '',
    variant: 'primary',
  },
};

export default function SkpdProgressPanel({
  complaint,
  hasEvidence,
  onUpdated,
  onOpenReturn,
  isBusyExternally = false,
}) {
  const [note, setNote] = useState('');
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const step = NEXT_STEP_BY_STATUS[complaint.status] || null;
  const canReturn = ['didisposisi', 'diterima'].includes(complaint.status);
  const missingEvidenceForComplete = step?.targetStatus === 'selesai' && !hasEvidence;

  if (!step && !canReturn) {
    return null;
  }

  const handleConfirmProgress = async () => {
    if (!step) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const payload = { status: step.targetStatus };
      if (note.trim()) {
        payload.note = note.trim();
      }

      await apiFetch(`/complaints/${complaint.id}/status`, {
        method: 'PATCH',
        body: payload,
      });

      setIsConfirmOpen(false);
      setNote('');
      setSuccessMessage(`Status aduan berhasil diperbarui menjadi '${step.targetStatus}'.`);

      if (onUpdated) {
        await onUpdated();
      }
    } catch (err) {
      setIsConfirmOpen(false);
      setErrorMessage(formatApiErrorMessage(err, 'Gagal memperbarui status progres aduan.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-sm font-bold text-gray-900">Progres Penanganan Petugas SKPD</h2>
        <p className="text-xs text-gray-600 mt-0.5">
          Perbarui progres tindak lanjut aduan secara berurutan atau kembalikan ke operator jika salah alamat.
        </p>
      </div>

      {errorMessage && (
        <div role="alert" aria-live="polite" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div role="status" aria-live="polite" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {successMessage}
        </div>
      )}

      {step && (
        <div>
          <label htmlFor="skpd-progress-note" className="block text-xs font-semibold text-gray-800 mb-1">
            Catatan Progres (Opsional)
          </label>
          <input
            id="skpd-progress-note"
            type="text"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isSubmitting || isBusyExternally}
            placeholder="Tambahkan keterangan progres pekerjaan di lapangan..."
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          {step && (
            <Button
              type="button"
              variant={step.variant}
              onClick={() => setIsConfirmOpen(true)}
              disabled={isSubmitting || isBusyExternally || missingEvidenceForComplete}
              isLoading={isSubmitting}
              loadingText="Memproses…"
              className={step.buttonClasses}
            >
              {step.buttonLabel}
            </Button>
          )}

          {missingEvidenceForComplete && (
            <p className="text-xs font-medium text-amber-900">
              Unggah minimal satu foto bukti terlebih dahulu
            </p>
          )}
        </div>

        {canReturn && (
          <Button
            type="button"
            variant="warningOutline"
            onClick={onOpenReturn}
            disabled={isSubmitting || isBusyExternally}
          >
            Kembalikan ke Operator
          </Button>
        )}
      </div>

      {/* Dialog Konfirmasi Progres */}
      <Dialog
        isOpen={Boolean(isConfirmOpen && step)}
        onClose={() => setIsConfirmOpen(false)}
        disableEscape={isSubmitting}
        title={step?.confirmTitle || 'Konfirmasi Progres'}
        description={step?.confirmDesc}
        size="md"
      >
        <div className="p-5 space-y-4">
          {note.trim() && (
            <p className="text-xs text-gray-800 bg-gray-50 border border-gray-200 rounded-lg p-3">
              Catatan: <span className="font-medium">{note.trim()}</span>
            </p>
          )}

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
              variant={step?.variant || 'primary'}
              onClick={handleConfirmProgress}
              isLoading={isSubmitting}
              loadingText="Memproses…"
              className={step?.buttonClasses || ''}
            >
              {`Ya, ${step?.buttonLabel || 'Lanjutkan'}`}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
