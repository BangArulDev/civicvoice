'use client';

import { useState, useEffect, useRef } from 'react';
import PublicSummaryCards from '@/components/PublicSummaryCards';
import PublicFilterBar from '@/components/PublicFilterBar';
import HeatmapMapWrapper from '@/components/HeatmapMapWrapper';
import SlaCompliancePanel from '@/components/SlaCompliancePanel';
import PublicComplaintsList from '@/components/PublicComplaintsList';
import { apiFetch } from '@/lib/api';
import { formatApiErrorMessage } from '@/lib/complaintHelpers';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

const INITIAL_FILTERS = {
  categoryId: '',
  skpdId: '',
  status: '',
  from: '',
  to: '',
};

export default function TransparansiPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedFilters, setDebouncedFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);

  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState(null);
  const [heatmapCells, setHeatmapCells] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [complaintsTotal, setComplaintsTotal] = useState(0);

  const [isSummaryLoading, setIsSummaryLoading] = useState(true);
  const [isListLoading, setIsListLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const hasMountedDebounceRef = useRef(false);
  const overviewAbortRef = useRef(null);
  const listAbortRef = useRef(null);

  // 1. Muat daftar kategori publik sekali saat mount
  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/categories', { signal: controller.signal })
      .then((res) => setCategories(res.data || []))
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setCategories([]);
        }
      });
    return () => controller.abort();
  }, []);

  // 2. Debounce filter 400 ms agar perubahan cepat tidak memicu permintaan ganda
  useEffect(() => {
    if (!hasMountedDebounceRef.current) {
      hasMountedDebounceRef.current = true;
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setDebouncedFilters(filters);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [filters]);

  // 3. Muat summary & heatmap saat filter debounced berubah, batalkan request lama dengan AbortController
  useEffect(() => {
    if (debouncedFilters.from && debouncedFilters.to && debouncedFilters.from > debouncedFilters.to) {
      return undefined;
    }

    if (overviewAbortRef.current) {
      overviewAbortRef.current.abort();
    }
    const controller = new AbortController();
    overviewAbortRef.current = controller;

    const summaryParams = new URLSearchParams();
    if (debouncedFilters.from) summaryParams.set('from', debouncedFilters.from);
    if (debouncedFilters.to) summaryParams.set('to', debouncedFilters.to);

    const heatmapParams = new URLSearchParams();
    if (debouncedFilters.categoryId) heatmapParams.set('categoryId', debouncedFilters.categoryId);
    if (debouncedFilters.skpdId) heatmapParams.set('skpdId', debouncedFilters.skpdId);
    if (debouncedFilters.status) heatmapParams.set('status', debouncedFilters.status);
    if (debouncedFilters.from) heatmapParams.set('from', debouncedFilters.from);
    if (debouncedFilters.to) heatmapParams.set('to', debouncedFilters.to);

    const summaryUrl = summaryParams.toString()
      ? `/public/summary?${summaryParams.toString()}`
      : '/public/summary';
    const heatmapUrl = heatmapParams.toString()
      ? `/public/heatmap?${heatmapParams.toString()}`
      : '/public/heatmap';

    Promise.all([
      apiFetch(summaryUrl, { signal: controller.signal }),
      apiFetch(heatmapUrl, { signal: controller.signal }),
    ])
      .then(([summaryRes, heatmapRes]) => {
        if (controller.signal.aborted) return;
        setSummary(summaryRes);
        setHeatmapCells(heatmapRes.cells || []);
        setErrorMessage('');
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat ringkasan atau peta transparansi.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSummaryLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedFilters]);

  // 4. Muat daftar aduan selesai saat filter debounced atau halaman berubah
  useEffect(() => {
    if (debouncedFilters.from && debouncedFilters.to && debouncedFilters.from > debouncedFilters.to) {
      return undefined;
    }

    if (listAbortRef.current) {
      listAbortRef.current.abort();
    }
    const controller = new AbortController();
    listAbortRef.current = controller;

    const listParams = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (debouncedFilters.categoryId) listParams.set('categoryId', debouncedFilters.categoryId);
    if (debouncedFilters.skpdId) listParams.set('skpdId', debouncedFilters.skpdId);

    apiFetch(`/public/complaints?${listParams.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setComplaints(res.data || []);
        setComplaintsTotal(res.total || 0);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setErrorMessage(formatApiErrorMessage(err, 'Gagal memuat daftar aduan selesai.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsListLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedFilters, page, limit]);

  const handleFilterChange = (field, value) => {
    const nextFilters = { ...filters, [field]: value };
    setFilters(nextFilters);
    setPage(1);

    if (nextFilters.from && nextFilters.to && nextFilters.from > nextFilters.to) {
      setErrorMessage('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
      return;
    }

    setErrorMessage('');
    setIsSummaryLoading(true);
    setIsListLoading(true);
  };

  const handleReset = () => {
    setErrorMessage('');
    setIsSummaryLoading(true);
    setIsListLoading(true);
    setPage(1);
    setFilters(INITIAL_FILTERS);
    setDebouncedFilters(INITIAL_FILTERS);
  };

  const handlePageChange = (nextPage) => {
    setIsListLoading(true);
    setPage(nextPage);
  };

  const csvParams = new URLSearchParams();
  if (filters.categoryId) csvParams.set('categoryId', filters.categoryId);
  if (filters.skpdId) csvParams.set('skpdId', filters.skpdId);
  const exportCsvUrl = csvParams.toString()
    ? `${API_BASE_URL}/public/export.csv?${csvParams.toString()}`
    : `${API_BASE_URL}/public/export.csv`;

  const skpdOptions = summary?.slaCompliance || [];

  return (
    <div className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header & Tombol Ekspor CSV */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Dashboard Transparansi Publik
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Peta sebaran aduan, kepatuhan SLA instansi, dan bukti penyelesaian di Kabupaten Grobogan
          </p>
        </div>

        <a
          href={exportCsvUrl}
          download="civicvoice-data-publik.csv"
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg shadow-sm transition"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          <span>Unduh data (CSV)</span>
        </a>
      </div>

      {/* Kartu Ringkasan */}
      <PublicSummaryCards summary={summary} isLoading={isSummaryLoading} />

      {/* Bilah Filter */}
      <PublicFilterBar
        filters={filters}
        categories={categories}
        skpdOptions={skpdOptions}
        onFilterChange={handleFilterChange}
        onReset={handleReset}
      />

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Peta Heatmap & Kepatuhan SLA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Peta Panas Sebaran Aduan (Heatmap)
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Titik diagregasikan per sel grid ~500 meter untuk menjaga privasi pelapor.
              </p>
            </div>
            {isSummaryLoading && (
              <span className="text-[11px] font-medium text-emerald-700">Memperbarui peta...</span>
            )}
          </div>

          <HeatmapMapWrapper cells={heatmapCells} />

          {!isSummaryLoading && heatmapCells.length === 0 && (
            <p className="text-xs text-center text-gray-500 pt-1">
              Belum ada data untuk filter ini
            </p>
          )}
        </div>

        <div className="lg:col-span-1">
          <SlaCompliancePanel slaCompliance={skpdOptions} isLoading={isSummaryLoading} />
        </div>
      </div>

      {/* Daftar Aduan Selesai Terbaru */}
      <PublicComplaintsList
        complaints={complaints}
        page={page}
        limit={limit}
        total={complaintsTotal}
        isLoading={isListLoading}
        onPageChange={handlePageChange}
      />
    </div>
  );
}
