-- ==============================================================================
-- 010_admin_audit_indexes.sql
-- Kolom details JSONB pada audit_logs serta indeks untuk filter admin dan audit log
-- ==============================================================================

-- 1. Tambah kolom details JSONB untuk menyimpan ringkasan perubahan (mis. user.updated)
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS details JSONB;

-- 2. Indeks audit_logs untuk filter action, user_id, rentang waktu, dan urutan terbaru
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created_at
  ON audit_logs (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created_at
  ON audit_logs (user_id, created_at DESC);

-- 3. Indeks users dan refresh_tokens untuk daftar pengguna, pencarian, dan pencabutan sesi
CREATE INDEX IF NOT EXISTS idx_users_role_active
  ON users (role_id, is_active);

CREATE INDEX IF NOT EXISTS idx_users_created_at
  ON users (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_active
  ON refresh_tokens (user_id)
  WHERE revoked_at IS NULL;
