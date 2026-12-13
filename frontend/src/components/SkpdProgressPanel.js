'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage } from '@/lib/complaintHelpers';

const NEXT_STEP_BY_STATUS = {
  didisposisi: {
    targetStatus: 'diterima',
    buttonLabel: 'Terima Tugas',
    confirmTitle: 'Konfirmasi Penerimaan Tugas',
    confirmDesc: 'Aduan ini akan ditandai sebagai Diterima oleh dinas Anda.',
    buttonClasses: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  },
  diterima: {
    targetStatus: 'diproses',
    buttonLabel: 'Mulai Proses',
    confirmTitle: 'Konfirmasi Mulai Proses Penanganan',
    confirmDesc: 'Status aduan akan diperbarui menjadi Diproses di lapangan.',
    buttonClasses: 'bg-sky-600 hover:bg-sky-700 text-white',
  },
  diproses: {
    targetStatus: 'selesai',
    buttonLabel: 'Tandai Selesai',
    confirmTitle: 'Konfirmasi Penyelesaian Aduan',
    confirmDesc: 'Aduan akan ditandai Selesai dan timer SLA akan dihentikan.',
    buttonClasses: 'bg-emerald-600 hover:bg-emerald-700 text-white',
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
        <p className="text-xs text-gray-500 mt-0.5">
          Perbarui progres tindak lanjut aduan secara berurutan atau kembalikan ke operator jika salah alamat.
        </p>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {successMessage}
        </div>
      )}

      {step && (
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Catatan Progres (Opsional)
          </label>
          <input
            type="text"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isSubmitting || isBusyExternally}
            placeholder="Tambahkan keterangan progres pekerjaan di lapangan..."
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          {step && (
            <button
              type="button"
              onClick={() => setIsConfirmOpen(true)}
              disabled={isSubmitting || isBusyExternally || missingEvidenceForComplete}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed ${step.buttonClasses}`}
            >
              {isSubmitting ? 'Memproses...' : step.buttonLabel}
            </button>
          )}

          {missingEvidenceForComplete && (
            <p className="text-xs font-medium text-amber-700">
              Unggah minimal satu foto bukti terlebih dahulu
            </p>
          )}
        </div>

        {canReturn && (
          <button
            type="button"
            onClick={onOpenReturn}
            disabled={isSubmitting || isBusyExternally}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition disabled:opacity-50"
          >
            Kembalikan ke Operator
          </button>
        )}
      </div>

      {/* Dialog Konfirmasi Progres */}
      {isConfirmOpen && step && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-gray-900">{step.confirmTitle}</h3>
              <p className="text-xs text-gray-600 mt-1">{step.confirmDesc}</p>
              {note.trim() && (
                <p className="text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-2.5 mt-3">
                  Catatan: <span className="font-medium">{note.trim()}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(false)}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmProgress}
                disabled={isSubmitting}
                className={`px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition disabled:opacity-50 ${step.buttonClasses}`}
              >
                {isSubmitting ? 'Menyimpan...' : `Ya, ${step.buttonLabel}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
