-- ==============================================================================
-- 009_public_indexes.sql
-- Indeks pendukung query dashboard transparansi publik, agregasi SLA, dan ekspor CSV
-- ==============================================================================

-- 1. Indeks komposit untuk filter status publik, kategori, dan pengurutan terbaru (heatmap, list, summary, csv)
CREATE INDEX IF NOT EXISTS idx_complaints_status_category_created
  ON complaints (status, category_id, created_at DESC);

-- 2. Indeks komposit untuk filter status publik dan SKPD tujuan (summary kepatuhan SLA, list filter SKPD)
CREATE INDEX IF NOT EXISTS idx_complaints_status_skpd_created
  ON complaints (status, skpd_id, created_at DESC);

-- 3. Indeks komposit dispositions (complaint_id, skpd_id) untuk lookup disposisi per aduan
CREATE INDEX IF NOT EXISTS idx_dispositions_complaint_skpd
  ON dispositions (complaint_id, skpd_id);
