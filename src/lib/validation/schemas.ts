import { z } from "zod";
import { SUPPORTED_SARVAM_LANG_CODES } from "@/lib/ai/sarvam-languages";
import { isValidLocale, isValidTimezone } from "@/lib/utils/dates";

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");
export const isoTimestampSchema = z.string().datetime({ offset: true }).or(z.string().min(10));

export const sleepCreateSchema = z.object({
  record_date: dateKeySchema,
  bedtime: isoTimestampSchema,
  wake_time: isoTimestampSchema,
  sleep_latency_minutes: z.number().int().min(0).max(600).nullable().optional(),
  awakenings_count: z.number().int().min(0).max(100).default(0),
  sleep_quality: z.number().int().min(1).max(10).nullable().optional(),
  morning_freshness: z.number().int().min(1).max(10).nullable().optional(),
  disturbances: z.array(z.string().max(60)).max(15).default([]),
  notes: z.string().max(2000).nullable().optional(),
  source: z.enum(["manual", "ai_nl", "imported"]).default("manual"),
});

export const sleepUpdateSchema = sleepCreateSchema.partial();

export const foodItemInputSchema = z.object({
  food_database_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "Food name is required").max(200),
  quantity: z.number().positive().max(10000),
  unit: z.string().trim().min(1).max(40).default("serving"),
  serving_size: z.string().max(100).nullable().optional(),
  calories: z.number().min(0).max(20000),
  protein_g: z.number().min(0).max(2000).default(0),
  carbs_g: z.number().min(0).max(2000).default(0),
  fat_g: z.number().min(0).max(2000).default(0),
  fibre_g: z.number().min(0).max(1000).nullable().optional(),
  sugar_g: z.number().min(0).max(1000).nullable().optional(),
  sodium_mg: z.number().min(0).max(50000).nullable().optional(),
  caffeine_mg: z.number().min(0).max(5000).nullable().optional(),
  micronutrients: z.record(z.string(), z.number()).default({}),
  is_estimate: z.boolean().default(false),
  confidence: z.enum(["high", "medium", "low"]).nullable().optional(),
});

export const mealCreateSchema = z.object({
  meal_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  category: z.enum(["breakfast", "lunch", "dinner", "snacks", "other"]),
  title: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  source: z.enum(["manual", "search", "ai_photo", "ai_nl"]).default("manual"),
  is_estimate: z.boolean().default(false),
  items: z.array(foodItemInputSchema).min(1, "At least one food item is required"),
});

export const mealUpdateSchema = z.object({
  meal_date: dateKeySchema.optional(),
  logged_at: isoTimestampSchema.optional(),
  category: z.enum(["breakfast", "lunch", "dinner", "snacks", "other"]).optional(),
  title: z.string().max(200).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  is_estimate: z.boolean().optional(),
  items: z.array(foodItemInputSchema).min(1).optional(),
});

export const customFoodCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: z.string().max(120).nullable().optional(),
  serving_size: z.string().trim().min(1).max(100).default("100 g"),
  serving_quantity: z.number().positive().default(100),
  serving_unit: z.string().trim().min(1).max(40).default("g"),
  calories: z.number().min(0).max(20000),
  protein_g: z.number().min(0).max(2000).default(0),
  carbs_g: z.number().min(0).max(2000).default(0),
  fat_g: z.number().min(0).max(2000).default(0),
  fibre_g: z.number().min(0).max(1000).nullable().optional(),
  sugar_g: z.number().min(0).max(1000).nullable().optional(),
  sodium_mg: z.number().min(0).max(50000).nullable().optional(),
  caffeine_mg: z.number().min(0).max(5000).nullable().optional(),
  is_favourite: z.boolean().default(false),
});

export const waterCreateSchema = z.object({
  log_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  amount_ml: z.number().positive().max(10000),
  beverage_type: z.enum(["water", "tea", "coffee", "electrolytes", "other"]).default("water"),
  caffeine_mg: z.number().min(0).max(2000).default(0),
  notes: z.string().max(500).nullable().optional(),
});

export const activityCreateSchema = z.object({
  activity_date: dateKeySchema,
  start_time: isoTimestampSchema.optional(),
  activity_type: z.enum([
    "walking",
    "running",
    "cycling",
    "gym",
    "strength_training",
    "yoga",
    "swimming",
    "sports",
    "other",
  ]),
  title: z.string().max(200).nullable().optional(),
  duration_minutes: z.number().int().min(0).max(1440),
  distance_km: z.number().min(0).max(1000).nullable().optional(),
  steps: z.number().int().min(0).max(200000).nullable().optional(),
  calories_burned: z.number().min(0).max(20000).nullable().optional(),
  intensity: z.enum(["low", "moderate", "vigorous", "max"]).default("moderate"),
  source: z.enum(["manual", "apple_health", "health_connect", "ai_nl"]).default("manual"),
  notes: z.string().max(2000).nullable().optional(),
});

export const activityUpdateSchema = activityCreateSchema.partial();

export const moodCreateSchema = z.object({
  log_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  mood_label: z.enum([
    "happy",
    "calm",
    "neutral",
    "anxious",
    "stressed",
    "sad",
    "frustrated",
    "motivated",
    "tired",
    "other",
  ]),
  custom_label: z.string().max(60).nullable().optional(),
  intensity: z.number().int().min(1).max(10),
  notes: z.string().max(2000).nullable().optional(),
});

export const energyCreateSchema = z.object({
  log_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  level: z.number().int().min(1).max(10),
  notes: z.string().max(1000).nullable().optional(),
});

export const stressCreateSchema = z.object({
  log_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  level: z.number().int().min(1).max(10),
  explanation: z.string().max(2000).nullable().optional(),
});

export const journalCreateSchema = z.object({
  entry_date: dateKeySchema,
  logged_at: isoTimestampSchema.optional(),
  title: z.string().max(200).nullable().optional(),
  content: z.string().trim().min(1, "Journal content cannot be empty").max(20000),
  mood_label: z.string().max(60).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export const journalUpdateSchema = journalCreateSchema.partial();

export const bodyMetricCreateSchema = z.object({
  metric_date: dateKeySchema,
  recorded_at: isoTimestampSchema.optional(),
  metric_type: z.enum([
    "weight",
    "resting_heart_rate",
    "heart_rate",
    "hrv",
    "spo2",
    "blood_pressure",
    "waist",
    "chest",
    "body_fat",
    "other",
  ]),
  value: z.number().finite(),
  secondary_value: z.number().finite().nullable().optional(),
  unit: z.string().trim().min(1).max(24),
  source: z.enum(["manual", "imported"]).default("manual"),
  notes: z.string().max(1000).nullable().optional(),
});

export const recoveryCreateSchema = z.object({
  log_date: dateKeySchema,
  recorded_at: isoTimestampSchema.optional(),
  perceived_recovery: z.number().int().min(1).max(10).nullable().optional(),
  muscle_soreness: z.number().int().min(1).max(10).nullable().optional(),
  fatigue: z.number().int().min(1).max(10).nullable().optional(),
  readiness: z.number().int().min(1).max(10).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const habitCreateSchema = z.object({
  name: z.string().trim().min(1, "Habit name is required").max(120),
  description: z.string().max(500).nullable().optional(),
  category: z.string().trim().min(1).max(60).default("general"),
  frequency: z.enum(["daily", "weekly", "custom"]).default("daily"),
  target_per_period: z.number().int().min(1).max(30).default(1),
  target_days: z.array(z.number().int().min(0).max(6)).min(1).max(7).default([0, 1, 2, 3, 4, 5, 6]),
  reminder_time: z.string().max(10).nullable().optional(),
  reminder_enabled: z.boolean().default(false),
});

export const habitUpdateSchema = habitCreateSchema.partial().extend({
  archived: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});

export const habitToggleSchema = z.object({
  habit_id: z.string().uuid(),
  completed_date: dateKeySchema,
  status: z.enum(["completed", "skipped", "clear"]).default("completed"),
  notes: z.string().max(500).nullable().optional(),
});

export const settingsUpdateSchema = z.object({
  profile: z
    .object({
      display_name: z.string().trim().min(1).max(120).optional(),
      date_of_birth: dateKeySchema.nullable().optional(),
      height_cm: z.number().positive().max(300).nullable().optional(),
      notes: z.string().max(2000).nullable().optional(),
    })
    .optional(),
  preferences: z
    .object({
      unit_system: z.enum(["metric", "imperial"]).optional(),
      timezone: z
        .string()
        .min(1)
        .max(100)
        .refine(isValidTimezone, "Enter a valid IANA time zone")
        .optional(),
      regional_format: z
        .string()
        .min(2)
        .max(35)
        .refine(isValidLocale, "Enter a supported regional locale")
        .optional(),
      week_start: z.enum(["sunday", "monday"]).optional(),
      assistant_language: z
        .string()
        .max(20)
        .refine((code) => SUPPORTED_SARVAM_LANG_CODES.has(code), "Unsupported assistant language")
        .optional(),
      primary_focus: z.enum(["consistency", "sleep", "nutrition", "movement", "mindfulness", "habits"]).optional(),
      coaching_style: z.enum(["supportive", "direct", "data_led"]).optional(),
      onboarding_completed: z.boolean().optional(),
      theme: z.enum(["dark", "light", "system"]).optional(),
      ai_enabled: z.boolean().optional(),
      ai_share_journal: z.boolean().optional(),
      ai_share_body_metrics: z.boolean().optional(),
      habit_reminders_enabled: z.boolean().optional(),
      default_reminder_time: z.string().max(10).nullable().optional(),
    })
    .optional(),
  goals: z
    .object({
      calories_target: z.number().min(0).max(20000).nullable().optional(),
      protein_g_target: z.number().min(0).max(1000).nullable().optional(),
      carbs_g_target: z.number().min(0).max(2000).nullable().optional(),
      fat_g_target: z.number().min(0).max(1000).nullable().optional(),
      fibre_g_target: z.number().min(0).max(500).nullable().optional(),
      water_ml_target: z.number().min(0).max(20000).nullable().optional(),
      sleep_minutes_target: z.number().int().min(0).max(1440).nullable().optional(),
      steps_target: z.number().int().min(0).max(200000).nullable().optional(),
      exercise_minutes_target: z.number().int().min(0).max(1440).nullable().optional(),
    })
    .optional(),
});

export const trialOutcomeMetricEnum = z.enum([
  "sleep_quality",
  "sleep_latency_minutes",
  "sleep_duration_minutes",
  "morning_freshness",
  "energy_level",
  "stress_level",
  "mood_intensity",
  "readiness",
  "hrv",
  "resting_heart_rate",
]);

export const biomarkerCategoryEnum = z.enum([
  "metabolic",
  "cardiac",
  "lipid",
  "hormone",
  "vitamin",
  "inflammation",
  "blood",
  "renal",
  "liver",
  "general",
]);

export const biomarkerCreateSchema = z.object({
  measured_date: dateKeySchema,
  marker_name: z.string().trim().min(1).max(120),
  category: biomarkerCategoryEnum.default("general"),
  value: z.number().finite(),
  unit: z.string().trim().max(40).default(""),
  ref_low: z.number().finite().nullable().optional(),
  ref_high: z.number().finite().nullable().optional(),
  lab_name: z.string().trim().max(120).nullable().optional(),
  source: z.enum(["manual", "json_import", "csv_import", "lab_pdf", "sample"]).default("manual"),
  notes: z.string().max(1000).nullable().optional(),
});

export const trialCreateSchema = z.object({
  protocol_key: z.string().trim().min(1).max(80).default("custom"),
  title: z.string().trim().min(2).max(140),
  hypothesis: z.string().trim().min(4).max(400),
  intervention_label: z.string().trim().min(2).max(120),
  outcome_metric: trialOutcomeMetricEnum,
  outcome_unit: z.string().trim().max(24).default("pts"),
  higher_is_better: z.boolean().default(true),
  lag_days: z.number().int().min(0).max(3).default(0),
  start_date: dateKeySchema,
  target_days: z.number().int().min(5).max(90).default(14),
  prior_mean: z.number().finite().min(-500).max(500).default(0),
  prior_sd: z.number().finite().positive().max(500).default(1),
  min_samples: z.number().int().min(4).max(60).default(6),
  confounder_tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  native_language_code: z.string().trim().max(12).default("en-IN"),
});

export const trialCheckinSchema = z.object({
  checkin_date: dateKeySchema,
  adhered: z.boolean(),
  confounders: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  notes: z.string().max(600).nullable().optional(),
  source: z.enum(["manual", "voice", "imported"]).default("manual"),
});

export const mcpTokenCreateSchema = z.object({
  label: z.string().trim().min(1).max(80),
  allow_journal: z.boolean().default(false),
  allow_body_metrics: z.boolean().default(false),
  scopes: z
    .array(z.enum(["ledger:read", "trials:read", "summary:read", "brief:read"]))
    .min(1)
    .default(["ledger:read", "trials:read", "summary:read", "brief:read"]),
});

export const vaultImportSchema = z.object({
  source: z.enum([
    "apple_health",
    "garmin",
    "oura",
    "whoop",
    "health_connect",
    "grit_open_json",
    "lab_biomarkers",
    "sample_pack",
  ]),
  format: z.enum(["csv", "json"]).default("json"),
  content: z.string().max(500_000).default(""),
});
