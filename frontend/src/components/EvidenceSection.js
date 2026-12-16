'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import {
  resolveMediaUrl,
  formatDateTimeId,
  formatApiErrorMessage,
} from '@/lib/complaintHelpers';
import { Dialog, Button } from './ui';

export default function EvidenceSection({
  complaintId,
  evidence = [],
  status,
  canUpload = false,
  complaintTitle = 'aduan',
  onUploaded,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [note, setNote] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const fileInputRef = useRef(null);
  const errorBoxRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    setUploadError('');
    setUploadSuccess('');
    const file = e.target.files?.[0] || null;

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setSelectedFile(null);
      setPreviewUrl('');
      return;
    }

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setUploadError('Format berkas tidak valid. Gunakan foto JPEG atau PNG.');
      setSelectedFile(null);
      setPreviewUrl('');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Ukuran foto bukti maksimal 5 MB.');
      setSelectedFile(null);
      setPreviewUrl('');
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    setUploadSuccess('');

    if (!selectedFile) {
      setUploadError('Pilih satu foto bukti penyelesaian terlebih dahulu.');
      if (fileInputRef.current) fileInputRef.current.focus();
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('photo', selectedFile);
      if (note.trim()) {
        formData.append('note', note.trim());
      }

      await apiFetch(`/complaints/${complaintId}/evidence`, {
        method: 'POST',
        body: formData,
      });

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl('');
      setNote('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadSuccess('Foto bukti penyelesaian berhasil diunggah.');

      if (onUploaded) {
        await onUploaded();
      }
    } catch (err) {
      setUploadError(formatApiErrorMessage(err, 'Gagal mengunggah foto bukti penyelesaian.'));
      window.requestAnimationFrame(() => {
        if (errorBoxRef.current) errorBoxRef.current.focus();
      });
    } finally {
      setIsUploading(false);
    }
  };

  const uploadAllowedStatus = ['diterima', 'diproses'].includes(status);
  const maxReached = evidence.length >= 5;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
          Bukti Penyelesaian ({evidence.length}/5)
        </h2>
      </div>

      {/* Galeri Bukti yang Sudah Ada */}
      {evidence.length === 0 ? (
        <div className="p-5 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-center text-xs text-gray-600">
          Belum ada foto bukti penyelesaian yang diunggah.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {evidence.map((item, idx) => {
            const fullUrl = resolveMediaUrl(item.photoUrl);
            const thumbUrl = resolveMediaUrl(item.thumbUrl || item.photoUrl);
            return (
              <div
                key={item.id || idx}
                className="rounded-lg border border-gray-200 overflow-hidden bg-gray-50 flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setLightboxUrl(fullUrl)}
                  aria-label={`Perbesar foto bukti penyelesaian ${complaintTitle} (${idx + 1})`}
                  className="aspect-[4/3] w-full bg-gray-100 overflow-hidden"
                >
                  <img
                    src={thumbUrl}
                    alt={`Foto bukti aduan ${complaintTitle} - penyelesaian ${idx + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition duration-200"
                    loading="lazy"
                  />
                </button>
                <div className="p-3 space-y-1 text-xs">
                  {item.note && <p className="text-gray-900 font-medium">{item.note}</p>}
                  <p className="text-xs text-gray-600">{formatDateTimeId(item.createdAt)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Form Unggah Bukti (Hanya SKPD saat status diterima / diproses) */}
      {canUpload && uploadAllowedStatus && (
        <form onSubmit={handleSubmit} noValidate className="pt-4 border-t border-gray-100 space-y-4">
          <div>
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Unggah Foto Bukti Penyelesaian
            </h3>
            <p className="text-xs text-gray-600 mt-0.5">
              Satu foto JPEG atau PNG per unggahan (maksimal 5 MB, batas 5 foto per aduan).
            </p>
          </div>

          {uploadError && (
            <div
              ref={errorBoxRef}
              tabIndex={-1}
              role="alert"
              aria-live="polite"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              {uploadError}
            </div>
          )}

          {uploadSuccess && (
            <div role="status" aria-live="polite" className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {uploadSuccess}
            </div>
          )}

          {maxReached ? (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-300 p-3 rounded-lg">
              Batas maksimal 5 foto bukti penyelesaian untuk aduan ini telah tercapai.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-3">
                <div>
                  <label htmlFor="evidence-photo-input" className="block text-xs font-semibold text-gray-800 mb-1">
                    Pilih Foto Bukti <span className="text-red-700">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="evidence-photo-input"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handleFileChange}
                    disabled={isUploading}
                    aria-invalid={Boolean(uploadError && !selectedFile)}
                    className="block w-full min-h-[44px] text-xs text-gray-800 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-100 file:text-emerald-900 hover:file:bg-emerald-200"
                  />
                </div>

                <div>
                  <label htmlFor="evidence-note-input" className="block text-xs font-semibold text-gray-800 mb-1">
                    Catatan Bukti (Opsional)
                  </label>
                  <input
                    id="evidence-note-input"
                    type="text"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={isUploading}
                    placeholder="Contoh: Lubang sudah ditambal aspal hotmix"
                    className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={isUploading || !selectedFile}
                  isLoading={isUploading}
                  loadingText="Memproses…"
                >
                  Unggah Bukti
                </Button>
              </div>

              {previewUrl && (
                <div className="rounded-lg border border-gray-200 overflow-hidden bg-gray-100 max-w-xs">
                  <img
                    src={previewUrl}
                    alt="Pratinjau foto bukti penyelesaian yang akan diunggah"
                    className="w-full h-40 object-cover"
                  />
                  <p className="text-xs text-gray-700 px-2.5 py-1.5 bg-white border-t border-gray-100 truncate">
                    {selectedFile?.name}
                  </p>
                </div>
              )}
            </div>
          )}
        </form>
      )}

      {/* Lightbox Pratinjau Bukti */}
      <Dialog
        isOpen={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title="Pratinjau Foto Bukti Penyelesaian"
        size="xl"
      >
        <div className="bg-gray-900 flex items-center justify-center max-h-[75vh] p-2">
          {lightboxUrl && (
            <img
              src={lightboxUrl}
              alt={`Foto bukti aduan ${complaintTitle} - penyelesaian`}
              className="max-h-[70vh] w-auto object-contain"
            />
          )}
        </div>
        <div className="px-4 py-3 border-t border-gray-200 flex justify-end bg-white">
          <Button type="button" variant="secondary" size="sm" onClick={() => setLightboxUrl(null)}>
            Tutup Pratinjau
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
