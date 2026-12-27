-- GRIT Row-Level Security Policies for Biology Ledger, Biomarkers, N-of-1 Trials & MCP Tokens

ALTER TABLE biomarkers ENABLE ROW LEVEL SECURITY;
ALTER TABLE n_of_1_trials ENABLE ROW LEVEL SECURITY;
ALTER TABLE trial_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_tokens ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'biomarkers',
    'n_of_1_trials',
    'trial_checkins',
    'mcp_tokens'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own %I" ON %I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Users manage own %I" ON %I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;
