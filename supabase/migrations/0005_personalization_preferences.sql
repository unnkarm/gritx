ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS regional_format TEXT NOT NULL DEFAULT 'en-GB',
  ADD COLUMN IF NOT EXISTS week_start TEXT NOT NULL DEFAULT 'monday'
    CHECK (week_start IN ('sunday', 'monday')),
  ADD COLUMN IF NOT EXISTS assistant_language TEXT NOT NULL DEFAULT 'en-IN',
  ADD COLUMN IF NOT EXISTS primary_focus TEXT NOT NULL DEFAULT 'consistency'
    CHECK (primary_focus IN ('consistency', 'sleep', 'nutrition', 'movement', 'mindfulness', 'habits')),
  ADD COLUMN IF NOT EXISTS coaching_style TEXT NOT NULL DEFAULT 'supportive'
    CHECK (coaching_style IN ('supportive', 'direct', 'data_led')),
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE user_preferences
  ALTER COLUMN onboarding_completed SET DEFAULT FALSE;
