-- GRIT Personal Biology OS — Open Health Vault, Biomarkers, N-of-1 Trials & Scoped MCP Tokens
-- Compatible with Supabase PostgreSQL 15+ and standalone PostgreSQL / PGlite

-- 20. biomarkers (lab panels & clinical markers)
CREATE TABLE IF NOT EXISTS biomarkers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  measured_date DATE NOT NULL,
  marker_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('metabolic', 'cardiac', 'lipid', 'hormone', 'vitamin', 'inflammation', 'blood', 'renal', 'liver', 'general')),
  value NUMERIC(12, 4) NOT NULL,
  unit TEXT NOT NULL DEFAULT '',
  ref_low NUMERIC(12, 4),
  ref_high NUMERIC(12, 4),
  flag TEXT CHECK (flag IS NULL OR flag IN ('low', 'normal', 'high')),
  lab_name TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'json_import', 'csv_import', 'lab_pdf', 'sample')),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_biomarkers_user_date ON biomarkers (user_id, measured_date DESC);

-- 21. n_of_1_trials (structured personal causal trials)
CREATE TABLE IF NOT EXISTS n_of_1_trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  protocol_key TEXT NOT NULL,
  title TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  intervention_label TEXT NOT NULL,
  outcome_metric TEXT NOT NULL CHECK (outcome_metric IN (
    'sleep_quality',
    'sleep_latency_minutes',
    'sleep_duration_minutes',
    'morning_freshness',
    'energy_level',
    'stress_level',
    'mood_intensity',
    'readiness',
    'hrv',
    'resting_heart_rate'
  )),
  outcome_unit TEXT NOT NULL DEFAULT 'pts',
  higher_is_better BOOLEAN NOT NULL DEFAULT TRUE,
  lag_days SMALLINT NOT NULL DEFAULT 0 CHECK (lag_days >= 0 AND lag_days <= 3),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  start_date DATE NOT NULL,
  end_date DATE,
  target_days SMALLINT NOT NULL DEFAULT 14 CHECK (target_days >= 5 AND target_days <= 90),
  prior_mean NUMERIC(10, 4) NOT NULL DEFAULT 0,
  prior_sd NUMERIC(10, 4) NOT NULL DEFAULT 1 CHECK (prior_sd > 0),
  min_samples SMALLINT NOT NULL DEFAULT 6 CHECK (min_samples >= 4 AND min_samples <= 60),
  confounder_tags TEXT[] NOT NULL DEFAULT '{}',
  native_language_code TEXT NOT NULL DEFAULT 'en-IN',
  verdict TEXT NOT NULL DEFAULT 'collecting' CHECK (verdict IN ('collecting', 'verified_helps', 'no_clear_effect', 'hurts')),
  verdict_summary_en TEXT,
  verdict_summary_native TEXT,
  posterior_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_n_of_1_trials_user_status ON n_of_1_trials (user_id, status, updated_at DESC);

-- 22. trial_checkins (daily ON/OFF adherence + confounder logs)
CREATE TABLE IF NOT EXISTS trial_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  trial_id UUID NOT NULL REFERENCES n_of_1_trials(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  adhered BOOLEAN NOT NULL DEFAULT TRUE,
  confounders TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'voice', 'imported')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (trial_id, checkin_date)
);
CREATE INDEX IF NOT EXISTS idx_trial_checkins_trial_date ON trial_checkins (trial_id, checkin_date DESC);
CREATE INDEX IF NOT EXISTS idx_trial_checkins_user_date ON trial_checkins (user_id, checkin_date DESC);

-- 23. mcp_tokens (scoped, read-only, revocable Vault access tokens)
CREATE TABLE IF NOT EXISTS mcp_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  label TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT '{ledger:read,trials:read,summary:read,brief:read}',
  allow_journal BOOLEAN NOT NULL DEFAULT FALSE,
  allow_body_metrics BOOLEAN NOT NULL DEFAULT FALSE,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mcp_tokens_user ON mcp_tokens (user_id, created_at DESC);
