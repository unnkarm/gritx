-- GRIT Row-Level Security Policies for Supabase PostgreSQL
-- Enables strict private isolation: every user can access only their own records.

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE sleep_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_database ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE mood_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE energy_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE stress_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE body_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE recovery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE weekly_reports ENABLE ROW LEVEL SECURITY;

-- Standard owner-only policies
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'user_preferences',
    'daily_goals',
    'sleep_records',
    'meals',
    'food_items',
    'water_logs',
    'activity_records',
    'mood_logs',
    'energy_logs',
    'stress_logs',
    'journal_entries',
    'body_metrics',
    'recovery_logs',
    'habits',
    'habit_completions',
    'ai_insights',
    'weekly_reports'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own %I" ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Users manage own %I" ON %I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;

-- food_database allows reading shared baseline foods (user_id IS NULL) or own custom foods,
-- and writing only own custom foods.
DROP POLICY IF EXISTS "Read shared or own food_database" ON food_database;
CREATE POLICY "Read shared or own food_database"
  ON food_database FOR SELECT
  USING (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Manage own food_database" ON food_database;
CREATE POLICY "Manage own food_database"
  ON food_database FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
