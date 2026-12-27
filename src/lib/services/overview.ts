import { getUserSettings } from "./settings";
import { listSleepRecords } from "./sleep";
import { listMeals, listWaterLogs } from "./nutrition";
import { listActivities } from "./activity";
import { listMindData } from "./mind";
import { listRecoveryData } from "./recovery";
import { listHabitsWithStats } from "./habits";
import {
  formatEditorialDate,
  formatNumber,
  getDateKeyInTimezone,
  getTimeBasedGreeting,
  getTimeInTimezone,
} from "@/lib/utils/dates";
import type { TimelineEvent } from "@/types/grit";

export async function getOverviewSnapshot(userId: string, requestedDate?: string) {
  const settings = await getUserSettings(userId);
  const tz = settings.preferences.timezone || "UTC";
  const now = new Date();
  const dateKey = requestedDate || getDateKeyInTimezone(now, tz);

  const [sleep, meals, water, activities, mind, recovery, habitsData] = await Promise.all([
    listSleepRecords(userId, { startDate: dateKey, endDate: dateKey }),
    listMeals(userId, { startDate: dateKey, endDate: dateKey }),
    listWaterLogs(userId, { startDate: dateKey, endDate: dateKey }),
    listActivities(userId, { startDate: dateKey, endDate: dateKey }),
    listMindData(userId, { startDate: dateKey, endDate: dateKey }),
    listRecoveryData(userId, { startDate: dateKey, endDate: dateKey }),
    listHabitsWithStats(userId, dateKey),
  ]);

  const totalCalories = meals.reduce(
    (sum, m) => sum + m.items.reduce((s, i) => s + i.calories, 0),
    0
  );
  const totalProtein = meals.reduce(
    (sum, m) => sum + m.items.reduce((s, i) => s + i.protein_g, 0),
    0
  );
  const totalCarbs = meals.reduce(
    (sum, m) => sum + m.items.reduce((s, i) => s + i.carbs_g, 0),
    0
  );
  const totalFat = meals.reduce(
    (sum, m) => sum + m.items.reduce((s, i) => s + i.fat_g, 0),
    0
  );
  const totalWaterMl = water.reduce((sum, w) => sum + w.amount_ml, 0);
  const totalSteps = activities.reduce((sum, a) => sum + (a.steps ?? 0), 0);
  const totalExerciseMinutes = activities.reduce((sum, a) => sum + a.duration_minutes, 0);

  const latestSleep = sleep[0] ?? null;
  const latestMood = mind.moods[0] ?? null;
  const latestEnergy = mind.energy[0] ?? null;
  const latestStress = mind.stress[0] ?? null;
  const latestRecovery = recovery.recoveryLogs[0] ?? null;

  // Build chronological daily timeline
  const timeline: TimelineEvent[] = [];

  for (const s of sleep) {
    timeline.push({
      id: `wake-${s.id}`,
      time: getTimeInTimezone(s.wake_time, tz, settings.preferences.regional_format),
      timestamp: s.wake_time,
      module: "sleep",
      title: "Wake-up",
      detail: `${Math.floor(s.duration_minutes / 60)}h ${s.duration_minutes % 60}m sleep${
        s.sleep_quality ? ` · Quality ${s.sleep_quality}/10` : ""
      }`,
      href: "/sleep",
    });
  }

  for (const m of meals) {
    const cals = Math.round(m.items.reduce((acc, i) => acc + i.calories, 0));
    const prot = Math.round(m.items.reduce((acc, i) => acc + i.protein_g, 0));
    const label = m.category.charAt(0).toUpperCase() + m.category.slice(1);
    timeline.push({
      id: `meal-${m.id}`,
      time: getTimeInTimezone(m.logged_at, tz, settings.preferences.regional_format),
      timestamp: m.logged_at,
      module: "nutrition",
      title: m.title ? `${label}: ${m.title}` : label,
      detail: `${m.items.map((i) => i.name).join(", ")} · ${formatNumber(cals, settings.preferences.regional_format)} kcal · ${formatNumber(prot, settings.preferences.regional_format)}g protein`,
      estimated: m.is_estimate || m.items.some((item) => item.is_estimate),
      href: "/nutrition",
    });
  }

  for (const w of water) {
    timeline.push({
      id: `water-${w.id}`,
      time: getTimeInTimezone(w.logged_at, tz, settings.preferences.regional_format),
      timestamp: w.logged_at,
      module: "water",
      title: w.beverage_type === "water" ? "Water intake" : `${w.beverage_type} logged`,
      detail: `${Math.round(w.amount_ml)} ml${w.caffeine_mg > 0 ? ` · ${w.caffeine_mg} mg caffeine` : ""}`,
      href: "/nutrition",
    });
  }

  for (const a of activities) {
    const typeLabel = a.activity_type.replace("_", " ");
    timeline.push({
      id: `act-${a.id}`,
      time: getTimeInTimezone(a.start_time, tz, settings.preferences.regional_format),
      timestamp: a.start_time,
      module: "activity",
      title: a.title || typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1),
      detail: `${a.duration_minutes} min${a.distance_km ? ` · ${formatNumber(a.distance_km, settings.preferences.regional_format)} km` : ""}${
        a.steps ? ` · ${formatNumber(a.steps, settings.preferences.regional_format)} steps` : ""
      }`,
      href: "/activity",
    });
  }

  for (const mo of mind.moods) {
    timeline.push({
      id: `mood-${mo.id}`,
      time: getTimeInTimezone(mo.logged_at, tz, settings.preferences.regional_format),
      timestamp: mo.logged_at,
      module: "mind",
      title: `Mood check-in: ${mo.custom_label || mo.mood_label}`,
      detail: `Intensity ${mo.intensity}/10${mo.notes ? ` · ${mo.notes}` : ""}`,
      href: "/mind",
    });
  }

  for (const r of recovery.recoveryLogs) {
    timeline.push({
      id: `rec-${r.id}`,
      time: getTimeInTimezone(r.recorded_at, tz, settings.preferences.regional_format),
      timestamp: r.recorded_at,
      module: "recovery",
      title: "Recovery check-in",
      detail: `Readiness ${r.readiness ?? "—"}/10 · Recovery ${r.perceived_recovery ?? "—"}/10`,
      href: "/recovery",
    });
  }

  timeline.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const completedHabits = habitsData.habits.filter((h) => h.stats.completedToday).length;
  const totalHabits = habitsData.habits.length;

  return {
    dateKey,
    greeting: getTimeBasedGreeting(now, tz),
    formattedDate: formatEditorialDate(dateKey, tz, settings.preferences.regional_format),
    timezone: tz,
    unitSystem: settings.preferences.unit_system,
    goals: settings.goals,
    metrics: {
      sleepDurationMinutes: latestSleep ? latestSleep.duration_minutes : null,
      sleepQuality: latestSleep ? latestSleep.sleep_quality : null,
      caloriesConsumed: meals.length > 0 ? Math.round(totalCalories) : null,
      proteinConsumedG: meals.length > 0 ? Number(totalProtein.toFixed(1)) : null,
      carbsConsumedG: meals.length > 0 ? Number(totalCarbs.toFixed(1)) : null,
      fatConsumedG: meals.length > 0 ? Number(totalFat.toFixed(1)) : null,
      waterIntakeMl: water.length > 0 ? Math.round(totalWaterMl) : null,
      steps: activities.some((a) => a.steps !== null) ? totalSteps : null,
      exerciseMinutes: activities.length > 0 ? totalExerciseMinutes : null,
      moodLabel: latestMood ? latestMood.custom_label || latestMood.mood_label : null,
      moodIntensity: latestMood ? latestMood.intensity : null,
      energyLevel: latestEnergy ? latestEnergy.level : null,
      stressLevel: latestStress ? latestStress.level : null,
      readiness: latestRecovery ? latestRecovery.readiness : null,
    },
    habitsSummary: {
      completed: completedHabits,
      total: totalHabits,
      habits: habitsData.habits,
    },
    timeline,
  };
}
