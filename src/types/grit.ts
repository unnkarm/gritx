export type UnitSystem = "metric" | "imperial";
export type ThemeMode = "dark" | "light" | "system";

export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  email: string | null;
  date_of_birth: string | null;
  height_cm: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  unit_system: UnitSystem;
  timezone: string;
  theme: ThemeMode;
  ai_enabled: boolean;
  ai_share_journal: boolean;
  ai_share_body_metrics: boolean;
  habit_reminders_enabled: boolean;
  default_reminder_time: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyGoals {
  id: string;
  user_id: string;
  calories_target: number | null;
  protein_g_target: number | null;
  carbs_g_target: number | null;
  fat_g_target: number | null;
  fibre_g_target: number | null;
  water_ml_target: number | null;
  sleep_minutes_target: number | null;
  steps_target: number | null;
  exercise_minutes_target: number | null;
  created_at: string;
  updated_at: string;
}

export interface SleepRecord {
  id: string;
  user_id: string;
  record_date: string;
  bedtime: string;
  wake_time: string;
  duration_minutes: number;
  sleep_latency_minutes: number | null;
  awakenings_count: number;
  sleep_quality: number | null;
  morning_freshness: number | null;
  disturbances: string[];
  notes: string | null;
  source: "manual" | "ai_nl" | "imported";
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export type MealCategory = "breakfast" | "lunch" | "dinner" | "snacks" | "other";

export interface FoodItem {
  id: string;
  user_id: string;
  meal_id: string;
  food_database_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  serving_size: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  caffeine_mg: number | null;
  micronutrients: Record<string, number>;
  is_estimate: boolean;
  confidence: "high" | "medium" | "low" | null;
  created_at: string;
  updated_at: string;
}

export interface Meal {
  id: string;
  user_id: string;
  meal_date: string;
  logged_at: string;
  category: MealCategory;
  title: string | null;
  notes: string | null;
  source: "manual" | "search" | "ai_photo" | "ai_nl";
  is_estimate: boolean;
  is_demo: boolean;
  items: FoodItem[];
  created_at: string;
  updated_at: string;
}

export interface FoodDatabaseItem {
  id: string;
  user_id: string | null;
  name: string;
  brand: string | null;
  serving_size: string;
  serving_quantity: number;
  serving_unit: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  caffeine_mg: number | null;
  micronutrients: Record<string, number>;
  is_favourite: boolean;
  use_count: number;
  last_used_at: string | null;
}

export interface WaterLog {
  id: string;
  user_id: string;
  log_date: string;
  logged_at: string;
  amount_ml: number;
  beverage_type: "water" | "tea" | "coffee" | "electrolytes" | "other";
  caffeine_mg: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export type ActivityType =
  | "walking"
  | "running"
  | "cycling"
  | "gym"
  | "strength_training"
  | "yoga"
  | "swimming"
  | "sports"
  | "other";

export type ActivityIntensity = "low" | "moderate" | "vigorous" | "max";

export interface ActivityRecord {
  id: string;
  user_id: string;
  activity_date: string;
  start_time: string;
  activity_type: ActivityType;
  title: string | null;
  duration_minutes: number;
  distance_km: number | null;
  steps: number | null;
  calories_burned: number | null;
  intensity: ActivityIntensity;
  source: "manual" | "apple_health" | "health_connect" | "ai_nl";
  external_id: string | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export type MoodLabel =
  | "happy"
  | "calm"
  | "neutral"
  | "anxious"
  | "stressed"
  | "sad"
  | "frustrated"
  | "motivated"
  | "tired"
  | "other";

export interface MoodLog {
  id: string;
  user_id: string;
  log_date: string;
  logged_at: string;
  mood_label: MoodLabel;
  custom_label: string | null;
  intensity: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface EnergyLog {
  id: string;
  user_id: string;
  log_date: string;
  logged_at: string;
  level: number;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface StressLog {
  id: string;
  user_id: string;
  log_date: string;
  logged_at: string;
  level: number;
  explanation: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  entry_date: string;
  logged_at: string;
  title: string | null;
  content: string;
  mood_label: string | null;
  tags: string[];
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export type BodyMetricType =
  | "weight"
  | "resting_heart_rate"
  | "heart_rate"
  | "hrv"
  | "spo2"
  | "blood_pressure"
  | "waist"
  | "chest"
  | "body_fat"
  | "other";

export interface BodyMetric {
  id: string;
  user_id: string;
  metric_date: string;
  recorded_at: string;
  metric_type: BodyMetricType;
  value: number;
  secondary_value: number | null;
  unit: string;
  source: "manual" | "imported";
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RecoveryLog {
  id: string;
  user_id: string;
  log_date: string;
  recorded_at: string;
  perceived_recovery: number | null;
  muscle_soreness: number | null;
  fatigue: number | null;
  readiness: number | null;
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: string;
  frequency: "daily" | "weekly" | "custom";
  target_per_period: number;
  target_days: number[];
  reminder_time: string | null;
  reminder_enabled: boolean;
  archived: boolean;
  sort_order: number;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitCompletion {
  id: string;
  user_id: string;
  habit_id: string;
  completed_date: string;
  completed_count: number;
  status: "completed" | "skipped";
  notes: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CorrelationInsight {
  id: string;
  metricA: string;
  metricB: string;
  title: string;
  summary: string;
  r: number;
  sampleSize: number;
  periodStart: string;
  periodEnd: string;
  confidence: "high" | "medium" | "low";
  direction: "positive" | "negative" | "neutral";
}

export interface WeeklyReportSnapshot {
  weekStart: string;
  weekEnd: string;
  sleep: {
    daysLogged: number;
    avgDurationMinutes: number | null;
    avgQuality: number | null;
    consistencyMinutesStdDev: number | null;
  };
  nutrition: {
    daysLogged: number;
    avgCalories: number | null;
    avgProteinG: number | null;
    avgCarbsG: number | null;
    avgFatG: number | null;
    avgFibreG: number | null;
    avgWaterMl: number | null;
    avgCaffeineMg: number | null;
  };
  activity: {
    workoutsCount: number;
    totalDurationMinutes: number;
    totalDistanceKm: number;
    totalSteps: number;
  };
  mind: {
    moodCheckIns: number;
    avgMoodIntensity: number | null;
    topMood: string | null;
    avgEnergy: number | null;
    avgStress: number | null;
    journalEntriesCount: number;
  };
  habits: {
    activeHabitsCount: number;
    completionRatePercent: number | null;
    mostConsistentHabit: string | null;
  };
  recovery: {
    logsCount: number;
    avgReadiness: number | null;
    avgRecovery: number | null;
    latestWeightKg: number | null;
  };
  correlations: CorrelationInsight[];
}

export interface WeeklyReportRecord {
  id: string;
  user_id: string;
  week_start: string;
  week_end: string;
  stats_snapshot: WeeklyReportSnapshot;
  narrative_report: {
    overview?: string;
    sleepSummary?: string;
    nutritionSummary?: string;
    activitySummary?: string;
    mindSummary?: string;
    habitSummary?: string;
    notableTrends?: string[];
    potentialCorrelations?: string[];
    attentionAreas?: string[];
  };
  ai_generated: boolean;
  model_used: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineEvent {
  id: string;
  time: string;
  timestamp: string;
  module: "sleep" | "nutrition" | "water" | "activity" | "mind" | "recovery" | "habits";
  title: string;
  detail: string;
  href: string;
}
