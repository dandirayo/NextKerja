-- NextKerja Full VPS Database Schema (PostgreSQL 16)

CREATE TABLE IF NOT EXISTS nk_state (
  state_key   TEXT PRIMARY KEY,
  payload     JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nk_cv_files (
  file_key         TEXT PRIMARY KEY,
  candidate_id     TEXT,
  file_name        TEXT NOT NULL,
  mime_type        TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_size        INTEGER NOT NULL DEFAULT 0,
  storage_provider TEXT NOT NULL DEFAULT 'local', -- 'gdrive' | 'local'
  gdrive_file_id   TEXT,
  local_path       TEXT,
  uploaded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nk_cv_candidate ON nk_cv_files (candidate_id);
CREATE INDEX IF NOT EXISTS idx_nk_state_updated ON nk_state (updated_at DESC);

CREATE TABLE IF NOT EXISTS nk_sessions (
  token_hash  TEXT PRIMARY KEY,
  username    TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'superadmin',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_nk_sessions_expires ON nk_sessions (expires_at);
