'use client';

import { useState } from 'react';

export default function ReasonDialog({ isOpen, ...props }) {
  if (!isOpen) return null;
  return <ReasonDialogInner {...props} />;
}

function ReasonDialogInner({
  title,
  description,
  label = 'Alasan',
  placeholder = 'Tuliskan alasan secara jelas...',
  confirmText = 'Konfirmasi',
  confirmVariant = 'danger',
  isSubmitting = false,
  onCancel,
  onConfirm,
}) {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError(`${label} wajib diisi dan tidak boleh kosong.`);
      return;
    }
    setLocalError('');
    onConfirm(trimmed);
  };

  const confirmClasses =
    confirmVariant === 'warning'
      ? 'bg-amber-600 hover:bg-amber-700 text-white'
      : 'bg-red-600 hover:bg-red-700 text-white';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xl max-w-md w-full p-5 sm:p-6">
        <h3 className="text-base font-bold text-gray-900">{title}</h3>
        {description && <p className="text-xs text-gray-600 mt-1">{description}</p>}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {label} <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={placeholder}
              disabled={isSubmitting}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex justify-between items-center mt-1">
              {localError ? (
                <span className="text-xs text-red-600">{localError}</span>
              ) : (
                <span className="text-[11px] text-gray-400">Wajib diisi (maks. 500 karakter)</span>
              )}
              <span className="text-[11px] text-gray-400">{reason.length}/500</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition disabled:opacity-50 ${confirmClasses}`}
            >
              {isSubmitting ? 'Memproses...' : confirmText}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
