-- ==============================================================================
-- 007_triage_sla.sql
-- Tabel disposisi aduan ke SKPD (dispositions) dan pelacakan SLA 72 jam (sla_tracking)
-- ==============================================================================

-- 1. Tabel Disposisi (riwayat penerusan aduan dari operator ke SKPD)
CREATE TABLE IF NOT EXISTS dispositions (
  id BIGSERIAL PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  skpd_id INT NOT NULL REFERENCES skpd(id),
  operator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  disposed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  returned_at TIMESTAMPTZ,
  return_reason TEXT
);

-- Indeks untuk pencarian tugas aktif per SKPD dan riwayat disposisi per aduan
CREATE INDEX IF NOT EXISTS idx_dispositions_skpd_complaint
  ON dispositions (skpd_id, complaint_id);

-- 2. Tabel Pelacakan SLA (batas waktu penanganan 3x24 jam = 72 jam sejak disposisi)
CREATE TABLE IF NOT EXISTS sla_tracking (
  complaint_id UUID PRIMARY KEY REFERENCES complaints(id) ON DELETE CASCADE,
  due_at TIMESTAMPTZ NOT NULL,
  warned_at TIMESTAMPTZ,
  breached_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- 3. Indeks komposit antrean triase pada complaints (bila belum ada dari migrasi sebelumnya)
CREATE INDEX IF NOT EXISTS idx_complaints_status_created_at
  ON complaints (status, created_at ASC);
