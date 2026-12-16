'use client';

import { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import RequireRole from '@/components/RequireRole';
import { apiFetch, translateIssue } from '@/lib/api';
import { Button, buttonClasses } from '@/components/ui';

// Muat pembungkus peta secara dinamis hanya di sisi klien setelah komponen formulir tampil
const MapWrapper = dynamic(() => import('@/components/MapWrapper'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-72 sm:h-80 md:h-96 min-h-[288px] rounded-lg bg-gray-100 border border-gray-200 flex flex-col items-center justify-center text-gray-700 px-4 text-center">
      <div
        aria-hidden="true"
        className="w-8 h-8 border-3 border-emerald-700 border-t-transparent rounded-full animate-spin mb-2"
      />
      <span className="text-xs font-medium">Menyiapkan area peta interaktif...</span>
    </div>
  ),
});

export default function BuatAduanPage() {
  return (
    <RequireRole allowedRoles={['warga']}>
      <BuatAduanForm />
    </RequireRole>
  );
}

function BuatAduanForm() {
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [categories, setCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);

  const [location, setLocation] = useState({
    lat: -7.0881,
    lng: 110.9167,
    accuracyM: null,
    source: 'manual',
  });
  const [latText, setLatText] = useState('-7.0881');
  const [lngText, setLngText] = useState('110.9167');

  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [shouldLoadMap, setShouldLoadMap] = useState(false);

  const [photos, setPhotos] = useState([]);
  const photosRef = useRef([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successResult, setSuccessResult] = useState(null);

  const titleRef = useRef(null);
  const categoryRef = useRef(null);
  const descRef = useRef(null);
  const latRef = useRef(null);
  const lngRef = useRef(null);
  const photoInputRef = useRef(null);
  const errorBoxRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/categories', { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setCategories(res.data || []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingCategories(false);
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      photosRef.current.forEach((item) => {
        if (item?.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
    };
  }, []);

  const syncLocationState = (nextLoc) => {
    setLocation(nextLoc);
    setLatText(String(nextLoc.lat));
    setLngText(String(nextLoc.lng));
  };

  const handleGetCurrentLocation = () => {
    setLocationError('');
    setShouldLoadMap(true);
    if (!navigator.geolocation) {
      setLocationError('Perangkat atau browser Anda tidak mendukung fitur geolokasi.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude, accuracy } = pos.coords;
        syncLocationState({
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
          accuracyM: Math.round(accuracy * 10) / 10,
          source: 'auto',
        });
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'Izin akses lokasi ditolak oleh browser. Anda dapat mengklik peta atau mengisi koordinat secara manual.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setLocationError('Informasi lokasi tidak tersedia. Silakan pilih lokasi di peta atau isi koordinat.');
        } else if (err.code === err.TIMEOUT) {
          setLocationError('Waktu permintaan lokasi habis. Coba lagi di tempat terbuka atau tentukan manual.');
        } else {
          setLocationError('Gagal mendeteksi lokasi otomatis. Silakan tentukan manual di peta.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleMapLocationChange = ({ lat, lng }) => {
    syncLocationState({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      accuracyM: null,
      source: 'manual',
    });
  };

  const handleCoordinateInput = (axis, rawValue) => {
    setShouldLoadMap(true);
    if (axis === 'lat') {
      setLatText(rawValue);
      const parsed = parseFloat(rawValue);
      if (Number.isFinite(parsed) && parsed >= -90 && parsed <= 90) {
        setLocation((prev) => ({
          ...prev,
          lat: parsed,
          accuracyM: null,
          source: 'manual',
        }));
      }
    } else {
      setLngText(rawValue);
      const parsed = parseFloat(rawValue);
      if (Number.isFinite(parsed) && parsed >= -180 && parsed <= 180) {
        setLocation((prev) => ({
          ...prev,
          lng: parsed,
          accuracyM: null,
          source: 'manual',
        }));
      }
    }
  };

  const handlePhotoSelect = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (!selectedFiles.length) return;

    if (photos.length + selectedFiles.length > 5) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: 'Maksimal 5 berkas foto yang diperbolehkan.',
      }));
      return;
    }

    const newPhotos = selectedFiles.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.photos;
      return next;
    });
    setPhotos((prev) => [...prev, ...newPhotos]);
    e.target.value = '';
  };

  const handleRemovePhoto = (index) => {
    setPhotos((prev) => {
      const removed = prev[index];
      if (removed && removed.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const focusFirstError = (errors) => {
    window.requestAnimationFrame(() => {
      if (errors.title && titleRef.current) titleRef.current.focus();
      else if (errors.categoryId && categoryRef.current) categoryRef.current.focus();
      else if (errors.description && descRef.current) descRef.current.focus();
      else if (errors.lat && latRef.current) latRef.current.focus();
      else if (errors.lng && lngRef.current) lngRef.current.focus();
      else if (errors.location && latRef.current) latRef.current.focus();
      else if (errors.photos && photoInputRef.current) photoInputRef.current.focus();
      else if (errorBoxRef.current) errorBoxRef.current.focus();
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setFieldErrors({});

    const parsedLat = parseFloat(latText);
    const parsedLng = parseFloat(lngText);

    const errors = {};
    if (!title.trim()) errors.title = 'Judul aduan wajib diisi.';
    if (!categoryId) errors.categoryId = 'Kategori aduan wajib dipilih.';
    if (!description.trim()) errors.description = 'Kronologi kejadian wajib diisi.';
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      errors.lat = 'Nilai Latitude harus angka antara -90 hingga 90.';
    }
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      errors.lng = 'Nilai Longitude harus angka antara -180 hingga 180.';
    }
    if (photos.length === 0) errors.photos = 'Wajib menyertakan minimal 1 foto bukti aduan.';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError('Mohon periksa kembali isian formulir yang ditandai merah.');
      focusFirstError(errors);
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('categoryId', categoryId);
      formData.append('description', description.trim());
      formData.append('lat', parsedLat);
      formData.append('lng', parsedLng);
      formData.append('locationSource', location.source);
      formData.append('isAnonymous', isAnonymous ? 'true' : 'false');

      if (location.source === 'auto' && location.accuracyM !== null) {
        formData.append('accuracyM', location.accuracyM);
      }

      photos.forEach((item) => {
        formData.append('photos', item.file);
      });

      const res = await apiFetch('/complaints', {
        method: 'POST',
        body: formData,
      });

      setSuccessResult(res);
    } catch (err) {
      const errorsMap = {};
      if (err.details && Array.isArray(err.details) && err.details.length > 0) {
        err.details.forEach((d) => {
          const translated = translateIssue(d.issue, d.message);
          if (d.field) {
            errorsMap[d.field] = translated;
          }
          if (d.field === 'location' || d.field === 'accuracyM') {
            setLocationError(translated);
          }
        });
        setFieldErrors(errorsMap);
      }
      setSubmitError(err.message || 'Gagal mengirimkan aduan. Silakan periksa kembali formulir.');
      focusFirstError(errorsMap);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successResult) {
    return (
      <div className="flex-1 max-w-xl mx-auto w-full p-4 sm:p-6 my-8">
        <div
          role="status"
          aria-live="polite"
          className="bg-white rounded-xl shadow-sm border border-emerald-200 p-6 sm:p-8 text-center"
        >
          <div
            aria-hidden="true"
            className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto text-3xl font-black mb-4"
          >
            ✓
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Aduan Berhasil Terkirim!</h1>
          <p className="text-sm text-gray-700 mb-6">
            Laporan Anda telah tercatat ke dalam sistem CivicVoice dan masuk antrean verifikasi operator.
          </p>

          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 mb-6 inline-block w-full text-left sm:text-center">
            <span className="block text-xs uppercase tracking-wider font-semibold text-gray-600 mb-1">
              Nomor Tiket Anda
            </span>
            <span className="text-xl sm:text-2xl font-mono font-bold text-emerald-800 tracking-wider">
              {successResult.ticketNo}
            </span>
            <p className="text-xs text-gray-600 mt-1">
              Simpan nomor tiket ini untuk memantau status tindak lanjut aduan Anda.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href={`/lacak?tiket=${successResult.ticketNo}`}
              className={buttonClasses({ variant: 'primary', size: 'md' })}
            >
              Lacak Aduan Ini
            </Link>
            <Button
              type="button"
              variant="subtle"
              onClick={() => {
                setSuccessResult(null);
                setTitle('');
                setDescription('');
                setPhotos([]);
                setFieldErrors({});
              }}
            >
              Buat Aduan Lainnya
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-3xl mx-auto w-full p-4 sm:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          Formulir Pengaduan Publik
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Lengkapi data aduan dengan titik koordinat presisi dan foto bukti kejadian di Kabupaten Grobogan.
        </p>
      </div>

      {submitError && (
        <div
          ref={errorBoxRef}
          tabIndex={-1}
          role="alert"
          aria-live="polite"
          className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-3 focus:outline-none focus:ring-2 focus:ring-red-600"
        >
          <span aria-hidden="true" className="font-bold text-red-700 text-base leading-none">
            !
          </span>
          <div>
            <p className="font-semibold">Pengiriman Aduan Gagal</p>
            <p className="text-xs mt-0.5">{submitError}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-6 bg-white p-5 sm:p-7 rounded-xl border border-gray-200 shadow-sm">
        {/* Judul Aduan */}
        <div>
          <label
            htmlFor="complaint-title"
            className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
          >
            Judul Aduan <span className="text-red-700">*</span>
          </label>
          <input
            ref={titleRef}
            id="complaint-title"
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'complaint-title-err' : undefined}
            placeholder="Contoh: Aspal Amblas di Jalan Danyang - Kuwu"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          {fieldErrors.title && (
            <p id="complaint-title-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.title}
            </p>
          )}
        </div>

        {/* Kategori Aduan */}
        <div>
          <label
            htmlFor="complaint-category"
            className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
          >
            Kategori Permasalahan <span className="text-red-700">*</span>
          </label>
          <select
            ref={categoryRef}
            id="complaint-category"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            disabled={isLoadingCategories}
            aria-invalid={Boolean(fieldErrors.categoryId)}
            aria-describedby={fieldErrors.categoryId ? 'complaint-category-err' : undefined}
            className="w-full min-h-[44px] px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 bg-white"
          >
            <option value="">-- Pilih Kategori Permasalahan --</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {fieldErrors.categoryId && (
            <p id="complaint-category-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.categoryId}
            </p>
          )}
        </div>

        {/* Kronologi / Deskripsi */}
        <div>
          <label
            htmlFor="complaint-description"
            className="block text-xs font-semibold text-gray-800 uppercase tracking-wider mb-1"
          >
            Deskripsi / Kronologi Kejadian <span className="text-red-700">*</span>
          </label>
          <textarea
            ref={descRef}
            id="complaint-description"
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'complaint-description-err' : undefined}
            placeholder="Jelaskan detail masalah, perkiraan panjang kerusakan jalan, atau waktu kejadian secara runtut..."
            className="w-full px-3 py-2 text-sm text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          {fieldErrors.description && (
            <p id="complaint-description-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.description}
            </p>
          )}
        </div>

        {/* Peta Lokasi & Input Koordinat Keyboard */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <span className="block text-xs font-semibold text-gray-800 uppercase tracking-wider">
                Titik Lokasi Geotagging <span className="text-red-700">*</span>
              </span>
              <p className="text-xs text-gray-600">
                Klik peta, geser marker, atau ketik koordinat Latitude/Longitude di bawah sebagai alternatif keyboard.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleGetCurrentLocation}
              isLoading={isLocating}
              loadingText="Memproses…"
              className="border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            >
              <span aria-hidden="true">📍</span>
              <span>Ambil Lokasi Saya</span>
            </Button>
          </div>

          {locationError && (
            <div role="alert" aria-live="polite" className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900">
              {locationError}
            </div>
          )}

          {/* Input Koordinat Tersinkron dengan Marker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200">
            <div>
              <label htmlFor="complaint-lat" className="block text-xs font-semibold text-gray-800 mb-1">
                Latitude (Garis Lintang) <span className="text-red-700">*</span>
              </label>
              <input
                ref={latRef}
                id="complaint-lat"
                type="number"
                step="0.000001"
                value={latText}
                onChange={(e) => handleCoordinateInput('lat', e.target.value)}
                aria-invalid={Boolean(fieldErrors.lat || fieldErrors.location)}
                aria-describedby={fieldErrors.lat ? 'complaint-lat-err' : 'complaint-coord-hint'}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              {fieldErrors.lat && (
                <p id="complaint-lat-err" className="text-xs text-red-700 mt-1">
                  {fieldErrors.lat}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="complaint-lng" className="block text-xs font-semibold text-gray-800 mb-1">
                Longitude (Garis Bujur) <span className="text-red-700">*</span>
              </label>
              <input
                ref={lngRef}
                id="complaint-lng"
                type="number"
                step="0.000001"
                value={lngText}
                onChange={(e) => handleCoordinateInput('lng', e.target.value)}
                aria-invalid={Boolean(fieldErrors.lng || fieldErrors.location)}
                aria-describedby={fieldErrors.lng ? 'complaint-lng-err' : 'complaint-coord-hint'}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              {fieldErrors.lng && (
                <p id="complaint-lng-err" className="text-xs text-red-700 mt-1">
                  {fieldErrors.lng}
                </p>
              )}
            </div>

            <p id="complaint-coord-hint" className="sm:col-span-2 text-xs text-gray-600">
              Pemilihan lokasi juga dapat dilakukan langsung lewat pengisian koordinat di atas untuk kemudahan navigasi keyboard.
            </p>
          </div>

          <MapWrapper
            forceLoad={shouldLoadMap}
            position={[location.lat, location.lng]}
            onLocationChange={handleMapLocationChange}
          />

          <div className="flex flex-wrap items-center justify-between text-xs text-gray-600 px-1 pt-1 gap-2">
            <span>
              Koordinat aktif: <span className="font-mono text-gray-900">{location.lat}, {location.lng}</span>
            </span>
            <span>
              Metode:{' '}
              <span className="font-semibold text-gray-900 uppercase">
                {location.source === 'auto' ? 'GPS Otomatis' : 'Manual Pin / Koordinat'}
              </span>
              {location.accuracyM !== null && (
                <span className="text-emerald-800 ml-1 font-mono">(&plusmn;{location.accuracyM} m)</span>
              )}
            </span>
          </div>
          {fieldErrors.location && (
            <p className="text-xs text-red-700 mt-1">{fieldErrors.location}</p>
          )}
          {fieldErrors.accuracyM && (
            <p className="text-xs text-red-700 mt-1">{fieldErrors.accuracyM}</p>
          )}
        </div>

        {/* Unggah Foto Bukti */}
        <div className="space-y-2">
          <label
            htmlFor="complaint-photos"
            className="block text-xs font-semibold text-gray-800 uppercase tracking-wider"
          >
            Foto Bukti Kejadian (1 s.d. 5 Foto) <span className="text-red-700">*</span>
          </label>
          <p id="complaint-photos-hint" className="text-xs text-gray-600">
            Unggah foto berformat JPEG atau PNG (maksimal 5 MB per foto). Foto akan otomatis dikompresi dan dibersihkan dari metadata EXIF.
          </p>

          {photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-2">
              {photos.map((item, idx) => (
                <div key={idx} className="relative group rounded-lg overflow-hidden border border-gray-200 aspect-square bg-gray-100">
                  <img
                    src={item.previewUrl}
                    alt={`Foto bukti aduan ${title.trim() || 'baru'} (${idx + 1})`}
                    width={160}
                    height={160}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    aria-label={`Hapus foto bukti ${idx + 1}`}
                    className="absolute top-1 right-1 bg-red-700 hover:bg-red-800 text-white rounded-full min-w-[44px] min-h-[44px] sm:min-w-[28px] sm:min-h-[28px] w-7 h-7 flex items-center justify-center text-xs font-bold shadow-md transition"
                    title="Hapus foto"
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                  <span className="absolute bottom-1 left-1 bg-black/75 text-white text-[11px] px-1.5 py-0.5 rounded">
                    Foto {idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}

          {photos.length < 5 && (
            <div className="mt-2">
              <input
                ref={photoInputRef}
                id="complaint-photos"
                type="file"
                multiple
                accept="image/jpeg,image/png"
                onChange={handlePhotoSelect}
                aria-invalid={Boolean(fieldErrors.photos)}
                aria-describedby={
                  fieldErrors.photos ? 'complaint-photos-err complaint-photos-hint' : 'complaint-photos-hint'
                }
                className="block w-full min-h-[44px] p-2 border-2 border-dashed border-gray-300 hover:border-emerald-700 rounded-lg bg-gray-50 text-xs text-gray-800 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-700 file:text-white hover:file:bg-emerald-800 cursor-pointer"
              />
              <p className="text-xs text-gray-600 mt-1">
                Tersisa {5 - photos.length} slot foto lagi.
              </p>
            </div>
          )}
          {fieldErrors.photos && (
            <p id="complaint-photos-err" className="text-xs text-red-700 mt-1">
              {fieldErrors.photos}
            </p>
          )}
        </div>

        {/* Opsi Kirim Anonim */}
        <div className="pt-2 border-t border-gray-100">
          <label htmlFor="complaint-anonymous" className="flex items-start gap-3 cursor-pointer">
            <input
              id="complaint-anonymous"
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="mt-1 w-5 h-5 text-emerald-700 border-gray-400 rounded focus:ring-emerald-700"
            />
            <div>
              <span className="text-sm font-semibold text-gray-900">
                Kirim sebagai pelapor anonim
              </span>
              <p className="text-xs text-gray-600">
                Nama dan email Anda tidak akan pernah muncul pada data publik. Identitas Anda dienkripsi secara aman (AES-256-GCM) untuk kebutuhan audit internal.
              </p>
            </div>
          </label>
        </div>

        {/* Tombol Kirim */}
        <div className="pt-4 border-t border-gray-200">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            loadingText="Memproses…"
          >
            Kirimkan Aduan Sekarang
          </Button>
        </div>
      </form>
    </div>
  );
}
