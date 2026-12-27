import { listSleepRecords } from "./sleep";
import { listMeals, listWaterLogs } from "./nutrition";
import { listActivities } from "./activity";
import { listMindData } from "./mind";
import { listRecoveryData } from "./recovery";
import { listHabitsWithStats } from "./habits";
import { getUserSettings } from "./settings";
import {
  buildWeeklySnapshot,
  computeCrossMetricCorrelations,
  type AllTrackingData,
} from "@/lib/analytics/engine";
import { findMany, upsertOne } from "@/lib/db/repo";
import {
  addDaysToDateKey,
  getDateKeyInTimezone,
  getWeekStartDateKey,
} from "@/lib/utils/dates";
import type { WeeklyReportRecord, WeeklyReportSnapshot } from "@/types/grit";

export async function loadAllTrackingData(
  userId: string,
  startDate: string,
  endDate: string
): Promise<AllTrackingData> {
  const [sleep, meals, water, activities, mind, recovery, habitsData] = await Promise.all([
    listSleepRecords(userId, { startDate, endDate }),
    listMeals(userId, { startDate, endDate }),
    listWaterLogs(userId, { startDate, endDate }),
    listActivities(userId, { startDate, endDate }),
    listMindData(userId, { startDate, endDate }),
    listRecoveryData(userId, { startDate, endDate }),
    listHabitsWithStats(userId, endDate, { startDate, endDate }),
  ]);

  return {
    sleep,
    meals,
    water,
    activities,
    moods: mind.moods,
    energy: mind.energy,
    stress: mind.stress,
    journal: mind.journal,
    bodyMetrics: recovery.bodyMetrics,
    recovery: recovery.recoveryLogs,
    habits: habitsData.habits,
    habitCompletions: habitsData.completions,
  };
}

export async function getInsightsOverview(userId: string, periodDays = 30) {
  const settings = await getUserSettings(userId);
  const tz = settings.preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);
  const startKey = addDaysToDateKey(todayKey, -(periodDays - 1));

  const [currentData, savedReports] = await Promise.all([
    loadAllTrackingData(userId, startKey, todayKey),
    findMany<Record<string, unknown>>("weekly_reports", userId, {
      orderBy: [{ column: "week_start", ascending: false }],
      limit: 12,
    }),
  ]);

  const { insights, insufficientPairs, scatterSeries } = computeCrossMetricCorrelations(
    currentData,
    startKey,
    todayKey
  );

  const weekStart = getWeekStartDateKey(todayKey, settings.preferences.week_start);
  const prevWeekStart = addDaysToDateKey(weekStart, -7);
  const prevWeekEnd = addDaysToDateKey(weekStart, -1);
  const currentWeekSnapshot = buildWeeklySnapshot(currentData, weekStart, todayKey);
  const prevWeekSource =
    prevWeekStart >= startKey
      ? currentData
      : await loadAllTrackingData(userId, prevWeekStart, prevWeekEnd);
  const previousWeekSnapshot = buildWeeklySnapshot(prevWeekSource, prevWeekStart, prevWeekEnd);

  const reports: WeeklyReportRecord[] = savedReports.map((r) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    week_start: String(r.week_start),
    week_end: String(r.week_end),
    stats_snapshot: r.stats_snapshot as WeeklyReportSnapshot,
    narrative_report: (r.narrative_report as WeeklyReportRecord["narrative_report"]) ?? {},
    ai_generated: Boolean(r.ai_generated ?? false),
    model_used: r.model_used ? String(r.model_used) : null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));

  return {
    periodStart: startKey,
    periodEnd: todayKey,
    periodDays,
    insights,
    insufficientPairs,
    scatterSeries,
    currentWeekSnapshot,
    previousWeekSnapshot,
    savedReports: reports,
  };
}

export async function saveWeeklyReport(
  userId: string,
  weekStart: string,
  weekEnd: string,
  snapshot: WeeklyReportSnapshot,
  narrative: WeeklyReportRecord["narrative_report"],
  aiGenerated: boolean,
  modelUsed: string | null
): Promise<WeeklyReportRecord> {
  const row = await upsertOne<Record<string, unknown>>(
    "weekly_reports",
    userId,
    {
      week_start: weekStart,
      week_end: weekEnd,
      stats_snapshot: snapshot,
      narrative_report: narrative,
      ai_generated: aiGenerated,
      model_used: modelUsed,
    },
    ["user_id", "week_start"]
  );

  return {
    id: String(row.id),
    user_id: String(row.user_id),
    week_start: String(row.week_start),
    week_end: String(row.week_end),
    stats_snapshot: row.stats_snapshot as WeeklyReportSnapshot,
    narrative_report: row.narrative_report as WeeklyReportRecord["narrative_report"],
    ai_generated: Boolean(row.ai_generated),
    model_used: row.model_used ? String(row.model_used) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}
