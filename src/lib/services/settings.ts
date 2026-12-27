import { findOne, toNullableNum, upsertOne } from "@/lib/db/repo";
import type { DailyGoals, Profile, UserPreferences } from "@/types/grit";

export interface UserSettingsBundle {
  profile: Profile;
  preferences: UserPreferences;
  goals: DailyGoals;
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    display_name: String(row.display_name ?? "GRIT User"),
    email: row.email ? String(row.email) : null,
    date_of_birth: row.date_of_birth ? String(row.date_of_birth) : null,
    height_cm: toNullableNum(row.height_cm),
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapPreferences(row: Record<string, unknown>): UserPreferences {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    unit_system: (row.unit_system as UserPreferences["unit_system"]) ?? "metric",
    timezone: String(row.timezone ?? "UTC"),
    regional_format: (row.regional_format as UserPreferences["regional_format"]) ?? "en-GB",
    week_start: (row.week_start as UserPreferences["week_start"]) ?? "monday",
    assistant_language: String(row.assistant_language ?? "en-IN"),
    primary_focus: (row.primary_focus as UserPreferences["primary_focus"]) ?? "consistency",
    coaching_style: (row.coaching_style as UserPreferences["coaching_style"]) ?? "supportive",
    onboarding_completed: Boolean(row.onboarding_completed ?? false),
    theme: (row.theme as UserPreferences["theme"]) ?? "dark",
    ai_enabled: Boolean(row.ai_enabled ?? true),
    ai_share_journal: Boolean(row.ai_share_journal ?? false),
    ai_share_body_metrics: Boolean(row.ai_share_body_metrics ?? true),
    habit_reminders_enabled: Boolean(row.habit_reminders_enabled ?? true),
    default_reminder_time: row.default_reminder_time ? String(row.default_reminder_time) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapGoals(row: Record<string, unknown>): DailyGoals {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    calories_target: toNullableNum(row.calories_target),
    protein_g_target: toNullableNum(row.protein_g_target),
    carbs_g_target: toNullableNum(row.carbs_g_target),
    fat_g_target: toNullableNum(row.fat_g_target),
    fibre_g_target: toNullableNum(row.fibre_g_target),
    water_ml_target: toNullableNum(row.water_ml_target),
    sleep_minutes_target: toNullableNum(row.sleep_minutes_target),
    steps_target: toNullableNum(row.steps_target),
    exercise_minutes_target: toNullableNum(row.exercise_minutes_target),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function getUserSettings(userId: string): Promise<UserSettingsBundle> {
  const [p, pref, goals] = await Promise.all([
    findOne<Record<string, unknown>>("profiles", userId),
    findOne<Record<string, unknown>>("user_preferences", userId),
    findOne<Record<string, unknown>>("daily_goals", userId),
  ]);

  const now = new Date().toISOString();
  return {
    profile: p
      ? mapProfile(p)
      : mapProfile({ id: userId, user_id: userId, display_name: "GRIT User", created_at: now, updated_at: now }),
    preferences: pref
      ? mapPreferences(pref)
      : mapPreferences({ id: userId, user_id: userId, created_at: now, updated_at: now }),
    goals: goals
      ? mapGoals(goals)
      : mapGoals({ id: userId, user_id: userId, created_at: now, updated_at: now }),
  };
}

export async function updateUserSettings(
  userId: string,
  payload: {
    profile?: Partial<Pick<Profile, "display_name" | "date_of_birth" | "height_cm" | "notes">>;
    preferences?: Partial<
      Pick<
        UserPreferences,
        | "unit_system"
        | "timezone"
        | "regional_format"
        | "week_start"
        | "assistant_language"
        | "primary_focus"
        | "coaching_style"
        | "onboarding_completed"
        | "theme"
        | "ai_enabled"
        | "ai_share_journal"
        | "ai_share_body_metrics"
        | "habit_reminders_enabled"
        | "default_reminder_time"
      >
    >;
    goals?: Partial<
      Pick<
        DailyGoals,
        | "calories_target"
        | "protein_g_target"
        | "carbs_g_target"
        | "fat_g_target"
        | "fibre_g_target"
        | "water_ml_target"
        | "sleep_minutes_target"
        | "steps_target"
        | "exercise_minutes_target"
      >
    >;
  }
): Promise<UserSettingsBundle> {
  if (payload.profile && Object.keys(payload.profile).length > 0) {
    await upsertOne("profiles", userId, payload.profile, ["user_id"]);
  }
  if (payload.preferences && Object.keys(payload.preferences).length > 0) {
    await upsertOne("user_preferences", userId, payload.preferences, ["user_id"]);
  }
  if (payload.goals && Object.keys(payload.goals).length > 0) {
    await upsertOne("daily_goals", userId, payload.goals, ["user_id"]);
  }
  return getUserSettings(userId);
}
