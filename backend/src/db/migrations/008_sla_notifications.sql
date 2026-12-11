-- ==============================================================================
-- 008_sla_notifications.sql
-- Tabel bukti penyelesaian aduan (resolution_evidence) dan notifikasi (notifications)
-- ==============================================================================

-- 1. Tabel Bukti Penyelesaian Aduan oleh Petugas SKPD
CREATE TABLE IF NOT EXISTS resolution_evidence (
  id BIGSERIAL PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  photo_url TEXT NOT NULL,
  thumb_url TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resolution_evidence_complaint_id
  ON resolution_evidence (complaint_id);

-- 2. Tabel Notifikasi Dalam Aplikasi
CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  complaint_id UUID REFERENCES complaints(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_notifications_type CHECK (
    type IN ('status_changed', 'assigned', 'returned', 'sla_warning', 'sla_breached')
  )
);

-- Indeks untuk daftar notifikasi pengguna dan hitung unreadCount yang cepat
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON notifications (user_id, read_at, created_at DESC);

-- Indeks parsial untuk pencarian SLA aktif yang belum selesai oleh penjadwal cron
CREATE INDEX IF NOT EXISTS idx_sla_tracking_due_uncompleted
  ON sla_tracking (due_at)
  WHERE completed_at IS NULL;
