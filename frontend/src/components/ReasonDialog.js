'use client';

import { useState, useRef } from 'react';
import { Dialog, Button } from './ui';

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
  const textareaRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setLocalError(`${label} wajib diisi dan tidak boleh kosong.`);
      if (textareaRef.current) textareaRef.current.focus();
      return;
    }
    setLocalError('');
    onConfirm(trimmed);
  };

  return (
    <Dialog
      isOpen
      onClose={onCancel}
      disableEscape={isSubmitting}
      title={title}
      description={description}
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        <div>
          <label htmlFor="reason-dialog-input" className="block text-xs font-semibold text-gray-800 mb-1">
            {label} <span className="text-red-700">*</span>
          </label>
          <textarea
            ref={textareaRef}
            id="reason-dialog-input"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={placeholder}
            disabled={isSubmitting}
            aria-invalid={Boolean(localError)}
            aria-describedby={localError ? 'reason-dialog-error' : 'reason-dialog-hint'}
            className="w-full px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          <div className="flex justify-between items-center mt-1 gap-2">
            {localError ? (
              <span id="reason-dialog-error" role="alert" className="text-xs text-red-700 font-medium">
                {localError}
              </span>
            ) : (
              <span id="reason-dialog-hint" className="text-xs text-gray-600">
                Wajib diisi (maks. 500 karakter)
              </span>
            )}
            <span className="text-xs text-gray-600">{reason.length}/500</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <Button type="button" variant="subtle" onClick={onCancel} disabled={isSubmitting}>
            Batal
          </Button>
          <Button
            type="submit"
            variant={confirmVariant === 'warning' ? 'warning' : 'danger'}
            isLoading={isSubmitting}
            loadingText="Memproses…"
          >
            {confirmText}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
