import { deleteWhere, findMany } from "@/lib/db/repo";
import { getUserSettings } from "./settings";
import { isSupabaseConfigured } from "@/lib/db/config";
import { getPgExecutor } from "@/lib/db/pg-client";
import { createSupabaseAdminClient } from "@/lib/db/supabase-server";

const USER_TABLES = [
  "sleep_records",
  "meals",
  "food_items",
  "food_database",
  "water_logs",
  "activity_records",
  "mood_logs",
  "energy_logs",
  "stress_logs",
  "journal_entries",
  "body_metrics",
  "recovery_logs",
  "biomarkers",
  "trial_checkins",
  "n_of_1_trials",
  "mcp_tokens",
  "habits",
  "habit_completions",
  "ai_insights",
  "weekly_reports",
  "daily_goals",
  "user_preferences",
  "profiles",
] as const;

export async function exportAllUserData(userId: string) {
  const settings = await getUserSettings(userId);
  const [
    sleep_records,
    meals,
    food_items,
    custom_foods,
    water_logs,
    activity_records,
    mood_logs,
    energy_logs,
    stress_logs,
    journal_entries,
    body_metrics,
    recovery_logs,
    biomarkers,
    n_of_1_trials,
    trial_checkins,
    habits,
    habit_completions,
    ai_insights,
    weekly_reports,
  ] = await Promise.all([
    findMany("sleep_records", userId),
    findMany("meals", userId),
    findMany("food_items", userId),
    findMany("food_database", userId),
    findMany("water_logs", userId),
    findMany("activity_records", userId),
    findMany("mood_logs", userId),
    findMany("energy_logs", userId),
    findMany("stress_logs", userId),
    findMany("journal_entries", userId),
    findMany("body_metrics", userId),
    findMany("recovery_logs", userId),
    findMany("biomarkers", userId),
    findMany("n_of_1_trials", userId),
    findMany("trial_checkins", userId),
    findMany("habits", userId),
    findMany("habit_completions", userId),
    findMany("ai_insights", userId),
    findMany("weekly_reports", userId),
  ]);

  return {
    schemaVersion: "grit-open-vault/1.0",
    exportedAt: new Date().toISOString(),
    application: "GRIT Personal Biology OS",
    ...settings,
    sleep_records,
    meals,
    food_items,
    custom_foods,
    water_logs,
    activity_records,
    mood_logs,
    energy_logs,
    stress_logs,
    journal_entries,
    body_metrics,
    recovery_logs,
    biomarkers,
    n_of_1_trials,
    trial_checkins,
    habits,
    habit_completions,
    ai_insights,
    weekly_reports,
  };
}

export async function clearDemoDataForUser(userId: string) {
  const demoTables = [
    "sleep_records",
    "meals",
    "water_logs",
    "activity_records",
    "mood_logs",
    "energy_logs",
    "stress_logs",
    "journal_entries",
    "body_metrics",
    "recovery_logs",
    "biomarkers",
    "trial_checkins",
    "n_of_1_trials",
    "habit_completions",
    "habits",
  ];
  let deleted = 0;
  for (const t of demoTables) {
    deleted += await deleteWhere(t, userId, { is_demo: true });
  }
  return deleted;
}

export async function deleteAllUserAccountData(userId: string) {
  for (const t of USER_TABLES) {
    await deleteWhere(t, userId, {});
  }
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.auth.admin.deleteUser(userId).catch(() => undefined);
    }
  } else {
    const exec = await getPgExecutor();
    await exec.query("DELETE FROM local_accounts WHERE id = $1", [userId]);
  }
}
