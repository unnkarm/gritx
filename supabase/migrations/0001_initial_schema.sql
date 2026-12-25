-- GRIT Personal Body & Mind OS — Initial PostgreSQL Schema
-- Compatible with Supabase PostgreSQL 15+ and standalone PostgreSQL / PGlite

-- Local authentication fallback table (used only when Supabase Auth is not configured)
CREATE TABLE IF NOT EXISTS local_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1. profiles
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'GRIT User',
  email TEXT,
  date_of_birth DATE,
  height_cm NUMERIC(6, 2) CHECK (height_cm IS NULL OR height_cm > 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. user_preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  unit_system TEXT NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
  ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ai_share_journal BOOLEAN NOT NULL DEFAULT FALSE,
  ai_share_body_metrics BOOLEAN NOT NULL DEFAULT TRUE,
  habit_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_reminder_time TEXT DEFAULT '20:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. daily_goals
CREATE TABLE IF NOT EXISTS daily_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  calories_target NUMERIC(10, 2) CHECK (calories_target IS NULL OR calories_target >= 0),
  protein_g_target NUMERIC(10, 2) CHECK (protein_g_target IS NULL OR protein_g_target >= 0),
  carbs_g_target NUMERIC(10, 2) CHECK (carbs_g_target IS NULL OR carbs_g_target >= 0),
  fat_g_target NUMERIC(10, 2) CHECK (fat_g_target IS NULL OR fat_g_target >= 0),
  fibre_g_target NUMERIC(10, 2) CHECK (fibre_g_target IS NULL OR fibre_g_target >= 0),
  water_ml_target NUMERIC(10, 2) CHECK (water_ml_target IS NULL OR water_ml_target >= 0),
  sleep_minutes_target INTEGER CHECK (sleep_minutes_target IS NULL OR sleep_minutes_target >= 0),
  steps_target INTEGER CHECK (steps_target IS NULL OR steps_target >= 0),
  exercise_minutes_target INTEGER CHECK (exercise_minutes_target IS NULL OR exercise_minutes_target >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. sleep_records
CREATE TABLE IF NOT EXISTS sleep_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  record_date DATE NOT NULL,
  bedtime TIMESTAMPTZ NOT NULL,
  wake_time TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0 AND duration_minutes <= 1440),
  sleep_latency_minutes INTEGER CHECK (sleep_latency_minutes IS NULL OR (sleep_latency_minutes >= 0 AND sleep_latency_minutes <= 600)),
  awakenings_count INTEGER NOT NULL DEFAULT 0 CHECK (awakenings_count >= 0 AND awakenings_count <= 100),
  sleep_quality SMALLINT CHECK (sleep_quality IS NULL OR (sleep_quality >= 1 AND sleep_quality <= 10)),
  morning_freshness SMALLINT CHECK (morning_freshness IS NULL OR (morning_freshness >= 1 AND morning_freshness <= 10)),
  disturbances TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_nl', 'imported')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (wake_time >= bedtime)
);
CREATE INDEX IF NOT EXISTS idx_sleep_records_user_date ON sleep_records (user_id, record_date DESC);

-- 5. food_database
CREATE TABLE IF NOT EXISTS food_database (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  name TEXT NOT NULL,
  brand TEXT,
  serving_size TEXT NOT NULL DEFAULT '100 g',
  serving_quantity NUMERIC(10, 2) NOT NULL DEFAULT 100 CHECK (serving_quantity > 0),
  serving_unit TEXT NOT NULL DEFAULT 'g',
  calories NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (calories >= 0),
  protein_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
  carbs_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
  fat_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
  fibre_g NUMERIC(10, 2) CHECK (fibre_g IS NULL OR fibre_g >= 0),
  sugar_g NUMERIC(10, 2) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  sodium_mg NUMERIC(10, 2) CHECK (sodium_mg IS NULL OR sodium_mg >= 0),
  caffeine_mg NUMERIC(10, 2) CHECK (caffeine_mg IS NULL OR caffeine_mg >= 0),
  micronutrients JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_favourite BOOLEAN NOT NULL DEFAULT FALSE,
  use_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_food_database_user_name ON food_database (user_id, name);

-- 6. meals
CREATE TABLE IF NOT EXISTS meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  meal_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner', 'snacks', 'other')),
  title TEXT,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'search', 'ai_photo', 'ai_nl')),
  is_estimate BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meals (user_id, meal_date DESC, logged_at DESC);

-- 7. food_items
CREATE TABLE IF NOT EXISTS food_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  food_database_id UUID REFERENCES food_database(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'serving',
  serving_size TEXT,
  calories NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (calories >= 0),
  protein_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
  carbs_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
  fat_g NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
  fibre_g NUMERIC(10, 2) CHECK (fibre_g IS NULL OR fibre_g >= 0),
  sugar_g NUMERIC(10, 2) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  sodium_mg NUMERIC(10, 2) CHECK (sodium_mg IS NULL OR sodium_mg >= 0),
  caffeine_mg NUMERIC(10, 2) CHECK (caffeine_mg IS NULL OR caffeine_mg >= 0),
  micronutrients JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_estimate BOOLEAN NOT NULL DEFAULT FALSE,
  confidence TEXT CHECK (confidence IS NULL OR confidence IN ('high', 'medium', 'low')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_food_items_meal ON food_items (meal_id);
CREATE INDEX IF NOT EXISTS idx_food_items_user ON food_items (user_id);

-- 8. water_logs
CREATE TABLE IF NOT EXISTS water_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  log_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  amount_ml NUMERIC(10, 2) NOT NULL CHECK (amount_ml > 0 AND amount_ml <= 10000),
  beverage_type TEXT NOT NULL DEFAULT 'water' CHECK (beverage_type IN ('water', 'tea', 'coffee', 'electrolytes', 'other')),
  caffeine_mg NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (caffeine_mg >= 0),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_water_logs_user_date ON water_logs (user_id, log_date DESC, logged_at DESC);

-- 9. activity_records
CREATE TABLE IF NOT EXISTS activity_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  activity_date DATE NOT NULL,
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  activity_type TEXT NOT NULL CHECK (activity_type IN ('walking', 'running', 'cycling', 'gym', 'strength_training', 'yoga', 'swimming', 'sports', 'other')),
  title TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (duration_minutes >= 0 AND duration_minutes <= 1440),
  distance_km NUMERIC(10, 3) CHECK (distance_km IS NULL OR distance_km >= 0),
  steps INTEGER CHECK (steps IS NULL OR steps >= 0),
  calories_burned NUMERIC(10, 2) CHECK (calories_burned IS NULL OR calories_burned >= 0),
  intensity TEXT NOT NULL DEFAULT 'moderate' CHECK (intensity IN ('low', 'moderate', 'vigorous', 'max')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'apple_health', 'health_connect', 'ai_nl')),
  external_id TEXT,
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_records_user_date ON activity_records (user_id, activity_date DESC, start_time DESC);

-- 10. mood_logs
CREATE TABLE IF NOT EXISTS mood_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  log_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  mood_label TEXT NOT NULL CHECK (mood_label IN ('happy', 'calm', 'neutral', 'anxious', 'stressed', 'sad', 'frustrated', 'motivated', 'tired', 'other')),
  custom_label TEXT,
  intensity SMALLINT NOT NULL CHECK (intensity >= 1 AND intensity <= 10),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mood_logs_user_date ON mood_logs (user_id, log_date DESC, logged_at DESC);

-- 11. energy_logs
CREATE TABLE IF NOT EXISTS energy_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  log_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  level SMALLINT NOT NULL CHECK (level >= 1 AND level <= 10),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_energy_logs_user_date ON energy_logs (user_id, log_date DESC, logged_at DESC);

-- 12. stress_logs
CREATE TABLE IF NOT EXISTS stress_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  log_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  level SMALLINT NOT NULL CHECK (level >= 1 AND level <= 10),
  explanation TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stress_logs_user_date ON stress_logs (user_id, log_date DESC, logged_at DESC);

-- 13. journal_entries
CREATE TABLE IF NOT EXISTS journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  entry_date DATE NOT NULL,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  title TEXT,
  content TEXT NOT NULL,
  mood_label TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_journal_entries_user_date ON journal_entries (user_id, entry_date DESC, logged_at DESC);

-- 14. body_metrics
CREATE TABLE IF NOT EXISTS body_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  metric_date DATE NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metric_type TEXT NOT NULL CHECK (metric_type IN ('weight', 'resting_heart_rate', 'heart_rate', 'hrv', 'spo2', 'blood_pressure', 'waist', 'chest', 'body_fat', 'other')),
  value NUMERIC(10, 2) NOT NULL,
  secondary_value NUMERIC(10, 2),
  unit TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'imported')),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_body_metrics_user_date ON body_metrics (user_id, metric_date DESC, recorded_at DESC);

-- 15. recovery_logs
CREATE TABLE IF NOT EXISTS recovery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  log_date DATE NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  perceived_recovery SMALLINT CHECK (perceived_recovery IS NULL OR (perceived_recovery >= 1 AND perceived_recovery <= 10)),
  muscle_soreness SMALLINT CHECK (muscle_soreness IS NULL OR (muscle_soreness >= 1 AND muscle_soreness <= 10)),
  fatigue SMALLINT CHECK (fatigue IS NULL OR (fatigue >= 1 AND fatigue <= 10)),
  readiness SMALLINT CHECK (readiness IS NULL OR (readiness >= 1 AND readiness <= 10)),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_recovery_logs_user_date ON recovery_logs (user_id, log_date DESC);

-- 16. habits
CREATE TABLE IF NOT EXISTS habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'custom')),
  target_per_period INTEGER NOT NULL DEFAULT 1 CHECK (target_per_period >= 1),
  target_days SMALLINT[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  reminder_time TEXT,
  reminder_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits (user_id, archived, sort_order);

-- 17. habit_completions
CREATE TABLE IF NOT EXISTS habit_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL,
  completed_count INTEGER NOT NULL DEFAULT 1 CHECK (completed_count >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'skipped')),
  notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (habit_id, completed_date)
);
CREATE INDEX IF NOT EXISTS idx_habit_completions_user_date ON habit_completions (user_id, completed_date DESC);

-- 18. ai_insights
CREATE TABLE IF NOT EXISTS ai_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  insight_type TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  metric_a TEXT,
  metric_b TEXT,
  correlation_r NUMERIC(6, 4),
  sample_size INTEGER NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL DEFAULT 'low' CHECK (confidence IN ('high', 'medium', 'low')),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  dismissed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_insights_user ON ai_insights (user_id, generated_at DESC);

-- 19. weekly_reports
CREATE TABLE IF NOT EXISTS weekly_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  stats_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  narrative_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  model_used TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, week_start)
);
CREATE INDEX IF NOT EXISTS idx_weekly_reports_user ON weekly_reports (user_id, week_start DESC);
