import { addDaysToDateKey, enumerateDateKeys } from "@/lib/utils/dates";
import type {
  ActivityRecord,
  BodyMetric,
  CorrelationInsight,
  EnergyLog,
  Habit,
  HabitCompletion,
  JournalEntry,
  Meal,
  MoodLog,
  RecoveryLog,
  SleepRecord,
  StressLog,
  WaterLog,
  WeeklyReportSnapshot,
} from "@/types/grit";

export interface PairedPoint {
  date: string;
  x: number;
  y: number;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function stdDev(values: number[]): number | null {
  if (values.length < 2) return null;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function computeMovingAverage(
  points: Array<{ date: string; value: number | null }>,
  windowSize = 7
): Array<{ date: string; value: number | null; movingAvg: number | null }> {
  return points.map((pt, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = points
      .slice(start, idx + 1)
      .map((p) => p.value)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const avg = slice.length > 0 ? Number((slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(2)) : null;
    return { date: pt.date, value: pt.value, movingAvg: avg };
  });
}

export function computePearsonCorrelation(
  xs: number[],
  ys: number[],
  minSamples = 5
): { r: number; sampleSize: number; confidence: "high" | "medium" | "low" } | null {
  if (xs.length !== ys.length || xs.length < minSamples) return null;
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return null;

  const r = Number((num / denom).toFixed(3));
  const absR = Math.abs(r);
  const confidence: "high" | "medium" | "low" =
    n >= 14 && absR >= 0.45 ? "high" : n >= 7 && absR >= 0.3 ? "medium" : "low";

  return { r, sampleSize: n, confidence };
}

export function computeHabitMetrics(
  habit: Habit,
  completions: HabitCompletion[],
  referenceDateKey: string
) {
  const completedDates = new Set(
    completions.filter((c) => c.status === "completed").map((c) => c.completed_date)
  );

  // Current streak ending on referenceDateKey or yesterday (if today isn't logged yet)
  let currentStreak = 0;
  let cursor = completedDates.has(referenceDateKey)
    ? referenceDateKey
    : addDaysToDateKey(referenceDateKey, -1);

  while (completedDates.has(cursor) && currentStreak < 3650) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Longest streak across recorded completions
  const sortedDates = Array.from(completedDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const dt of sortedDates) {
    if (prev && addDaysToDateKey(prev, 1) === dt) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = dt;
  }

  const last7Keys = enumerateDateKeys(addDaysToDateKey(referenceDateKey, -6), referenceDateKey);
  const last30Keys = enumerateDateKeys(addDaysToDateKey(referenceDateKey, -29), referenceDateKey);

  const completed7 = last7Keys.filter((d) => completedDates.has(d)).length;
  const completed30 = last30Keys.filter((d) => completedDates.has(d)).length;

  return {
    completedToday: completedDates.has(referenceDateKey),
    currentStreak,
    longestStreak,
    weeklyRatePercent: Math.round((completed7 / 7) * 100),
    monthlyRatePercent: Math.round((completed30 / 30) * 100),
    completedLast7Days: completed7,
    completedLast30Days: completed30,
    missedLast30Days: Math.max(0, 30 - completed30),
  };
}

export interface AllTrackingData {
  sleep: SleepRecord[];
  meals: Meal[];
  water: WaterLog[];
  activities: ActivityRecord[];
  moods: MoodLog[];
  energy: EnergyLog[];
  stress: StressLog[];
  journal: JournalEntry[];
  bodyMetrics: BodyMetric[];
  recovery: RecoveryLog[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
}

export function computeCrossMetricCorrelations(
  data: AllTrackingData,
  periodStart: string,
  periodEnd: string
): {
  insights: CorrelationInsight[];
  insufficientPairs: Array<{ pair: string; availableSamples: number; requiredSamples: number }>;
  scatterSeries: Record<string, PairedPoint[]>;
} {
  const MIN_SAMPLES = 5;
  const dateKeys = enumerateDateKeys(periodStart, periodEnd);

  // Build daily maps
  const sleepHoursByDate = new Map<string, number>();
  const sleepQualityByDate = new Map<string, number>();
  for (const s of data.sleep) {
    sleepHoursByDate.set(s.record_date, Number((s.duration_minutes / 60).toFixed(2)));
    if (s.sleep_quality !== null) sleepQualityByDate.set(s.record_date, s.sleep_quality);
  }

  const moodByDate = new Map<string, number[]>();
  for (const m of data.moods) {
    const arr = moodByDate.get(m.log_date) ?? [];
    arr.push(m.intensity);
    moodByDate.set(m.log_date, arr);
  }

  const energyByDate = new Map<string, number[]>();
  for (const e of data.energy) {
    const arr = energyByDate.get(e.log_date) ?? [];
    arr.push(e.level);
    energyByDate.set(e.log_date, arr);
  }

  const stressByDate = new Map<string, number[]>();
  for (const st of data.stress) {
    const arr = stressByDate.get(st.log_date) ?? [];
    arr.push(st.level);
    stressByDate.set(st.log_date, arr);
  }

  const activityMinsByDate = new Map<string, number>();
  for (const a of data.activities) {
    activityMinsByDate.set(
      a.activity_date,
      (activityMinsByDate.get(a.activity_date) ?? 0) + a.duration_minutes
    );
  }

  const waterMlByDate = new Map<string, number>();
  const caffeineByDate = new Map<string, number>();
  for (const w of data.water) {
    waterMlByDate.set(w.log_date, (waterMlByDate.get(w.log_date) ?? 0) + w.amount_ml);
    caffeineByDate.set(w.log_date, (caffeineByDate.get(w.log_date) ?? 0) + w.caffeine_mg);
  }
  for (const m of data.meals) {
    const caff = m.items.reduce((acc, i) => acc + (i.caffeine_mg ?? 0), 0);
    if (caff > 0) {
      caffeineByDate.set(m.meal_date, (caffeineByDate.get(m.meal_date) ?? 0) + caff);
    }
  }

  const recoveryByDate = new Map<string, number[]>();
  for (const r of data.recovery) {
    if (r.perceived_recovery !== null) {
      const arr = recoveryByDate.get(r.log_date) ?? [];
      arr.push(r.perceived_recovery);
      recoveryByDate.set(r.log_date, arr);
    }
  }

  const habitRateByDate = new Map<string, number>();
  const activeHabitCount = data.habits.filter((h) => !h.archived).length;
  if (activeHabitCount > 0) {
    const completedByDate = new Map<string, number>();
    for (const c of data.habitCompletions) {
      if (c.status === "completed") {
        completedByDate.set(c.completed_date, (completedByDate.get(c.completed_date) ?? 0) + 1);
      }
    }
    for (const d of dateKeys) {
      const done = completedByDate.get(d) ?? 0;
      if (done > 0) {
        habitRateByDate.set(d, Math.min(100, Math.round((done / activeHabitCount) * 100)));
      }
    }
  }

  const candidates: Array<{
    id: string;
    metricA: string;
    metricB: string;
    title: string;
    getPair: (date: string) => { x: number; y: number } | null;
    describe: (r: number, n: number) => string;
  }> = [
    {
      id: "sleep-duration-vs-mood",
      metricA: "Sleep duration (h)",
      metricB: "Mood intensity (1-10)",
      title: "Sleep duration & mood intensity",
      getPair: (d) => {
        const s = sleepHoursByDate.get(d);
        const m = mean(moodByDate.get(d) ?? []);
        return s !== undefined && m !== null ? { x: s, y: Number(m.toFixed(2)) } : null;
      },
      describe: (r, n) =>
        `Across ${n} paired days, longer sleep duration shows a ${
          Math.abs(r) < 0.2 ? "negligible" : r > 0 ? "positive" : "negative"
        } association (r = ${r}) with daily mood intensity. Correlation does not imply causation.`,
    },
    {
      id: "sleep-quality-vs-energy",
      metricA: "Sleep quality (1-10)",
      metricB: "Energy level (1-10)",
      title: "Sleep quality & daily energy",
      getPair: (d) => {
        const sq = sleepQualityByDate.get(d);
        const e = mean(energyByDate.get(d) ?? []);
        return sq !== undefined && e !== null ? { x: sq, y: Number(e.toFixed(2)) } : null;
      },
      describe: (r, n) =>
        `Across ${n} paired days, perceived sleep quality correlates at r = ${r} with self-reported energy. Observed co-variation only.`,
    },
    {
      id: "exercise-vs-recovery",
      metricA: "Activity duration (min)",
      metricB: "Perceived recovery (1-10)",
      title: "Exercise duration & perceived recovery",
      getPair: (d) => {
        const a = activityMinsByDate.get(d);
        const rec = mean(recoveryByDate.get(d) ?? []);
        return a !== undefined && rec !== null ? { x: a, y: Number(rec.toFixed(2)) } : null;
      },
      describe: (r, n) =>
        `Across ${n} paired days, daily exercise duration shows r = ${r} against perceived recovery scores.`,
    },
    {
      id: "hydration-vs-activity",
      metricA: "Water intake (ml)",
      metricB: "Activity duration (min)",
      title: "Hydration & physical activity",
      getPair: (d) => {
        const w = waterMlByDate.get(d);
        const a = activityMinsByDate.get(d);
        return w !== undefined && a !== undefined ? { x: w, y: a } : null;
      },
      describe: (r, n) =>
        `Across ${n} days with both hydration and workout records, fluid intake and activity duration show r = ${r}.`,
    },
    {
      id: "stress-vs-sleep-quality",
      metricA: "Stress level (1-10)",
      metricB: "Next-day sleep quality (1-10)",
      title: "Daytime stress & sleep quality",
      getPair: (d) => {
        const st = mean(stressByDate.get(d) ?? []);
        const nextSleep = sleepQualityByDate.get(addDaysToDateKey(d, 1));
        return st !== null && nextSleep !== undefined ? { x: Number(st.toFixed(2)), y: nextSleep } : null;
      },
      describe: (r, n) =>
        `Across ${n} day-to-night pairs, daytime stress shows r = ${r} with the following morning's reported sleep quality.`,
    },
    {
      id: "caffeine-vs-sleep-duration",
      metricA: "Caffeine intake (mg)",
      metricB: "Next-day sleep duration (h)",
      title: "Caffeine intake & sleep duration",
      getPair: (d) => {
        const caff = caffeineByDate.get(d);
        const nextSleep = sleepHoursByDate.get(addDaysToDateKey(d, 1));
        return caff !== undefined && nextSleep !== undefined ? { x: caff, y: nextSleep } : null;
      },
      describe: (r, n) =>
        `Across ${n} paired days, total logged caffeine intake relates at r = ${r} to subsequent sleep duration.`,
    },
    {
      id: "habits-vs-wellbeing",
      metricA: "Habit completion (%)",
      metricB: "Wellbeing composite (1-10)",
      title: "Habit consistency & perceived wellbeing",
      getPair: (d) => {
        const hr = habitRateByDate.get(d);
        const m = mean(moodByDate.get(d) ?? []);
        const e = mean(energyByDate.get(d) ?? []);
        const comps = [m, e].filter((v): v is number => v !== null);
        const wb = mean(comps);
        return hr !== undefined && wb !== null ? { x: hr, y: Number(wb.toFixed(2)) } : null;
      },
      describe: (r, n) =>
        `Across ${n} days, habit completion rate and average mood/energy score correlate at r = ${r}.`,
    },
  ];

  const insights: CorrelationInsight[] = [];
  const insufficientPairs: Array<{ pair: string; availableSamples: number; requiredSamples: number }> = [];
  const scatterSeries: Record<string, PairedPoint[]> = {};

  for (const c of candidates) {
    const pts: PairedPoint[] = [];
    for (const d of dateKeys) {
      const pair = c.getPair(d);
      if (pair) pts.push({ date: d, x: pair.x, y: pair.y });
    }

    if (pts.length < MIN_SAMPLES) {
      insufficientPairs.push({
        pair: c.title,
        availableSamples: pts.length,
        requiredSamples: MIN_SAMPLES,
      });
      continue;
    }

    const res = computePearsonCorrelation(
      pts.map((p) => p.x),
      pts.map((p) => p.y),
      MIN_SAMPLES
    );
    if (!res) {
      insufficientPairs.push({
        pair: c.title,
        availableSamples: pts.length,
        requiredSamples: MIN_SAMPLES,
      });
      continue;
    }

    scatterSeries[c.id] = pts;
    insights.push({
      id: c.id,
      metricA: c.metricA,
      metricB: c.metricB,
      title: c.title,
      summary: c.describe(res.r, res.sampleSize),
      r: res.r,
      sampleSize: res.sampleSize,
      periodStart,
      periodEnd,
      confidence: res.confidence,
      direction: Math.abs(res.r) < 0.2 ? "neutral" : res.r > 0 ? "positive" : "negative",
    });
  }

  return { insights, insufficientPairs, scatterSeries };
}

export function buildWeeklySnapshot(
  data: AllTrackingData,
  weekStart: string,
  weekEnd: string
): WeeklyReportSnapshot {
  const inRange = (d: string) => d >= weekStart && d <= weekEnd;

  const sleep = data.sleep.filter((s) => inRange(s.record_date));
  const meals = data.meals.filter((m) => inRange(m.meal_date));
  const water = data.water.filter((w) => inRange(w.log_date));
  const activities = data.activities.filter((a) => inRange(a.activity_date));
  const moods = data.moods.filter((m) => inRange(m.log_date));
  const energy = data.energy.filter((e) => inRange(e.log_date));
  const stress = data.stress.filter((s) => inRange(s.log_date));
  const journal = data.journal.filter((j) => inRange(j.entry_date));
  const recovery = data.recovery.filter((r) => inRange(r.log_date));
  const weights = data.bodyMetrics
    .filter((b) => b.metric_type === "weight" && inRange(b.metric_date))
    .sort((a, b) => b.metric_date.localeCompare(a.metric_date));

  // Nutrition daily averages (only across days where nutrition was actually logged)
  const dailyNutrition = new Map<
    string,
    { calories: number; protein: number; carbs: number; fat: number; fibre: number; caffeine: number }
  >();
  for (const meal of meals) {
    const cur = dailyNutrition.get(meal.meal_date) ?? {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      caffeine: 0,
    };
    for (const item of meal.items) {
      cur.calories += item.calories;
      cur.protein += item.protein_g;
      cur.carbs += item.carbs_g;
      cur.fat += item.fat_g;
      cur.fibre += item.fibre_g ?? 0;
      cur.caffeine += item.caffeine_mg ?? 0;
    }
    dailyNutrition.set(meal.meal_date, cur);
  }

  const dailyWater = new Map<string, number>();
  const dailyWaterCaffeine = new Map<string, number>();
  for (const w of water) {
    dailyWater.set(w.log_date, (dailyWater.get(w.log_date) ?? 0) + w.amount_ml);
    dailyWaterCaffeine.set(w.log_date, (dailyWaterCaffeine.get(w.log_date) ?? 0) + w.caffeine_mg);
  }

  const nutritionDays = Array.from(dailyNutrition.values());
  const waterDays = Array.from(dailyWater.values());
  const caffeineAllDates = new Set([...dailyNutrition.keys(), ...dailyWaterCaffeine.keys()]);
  const caffeineTotals = Array.from(caffeineAllDates).map(
    (d) => (dailyNutrition.get(d)?.caffeine ?? 0) + (dailyWaterCaffeine.get(d) ?? 0)
  );

  // Mood top label
  const moodCounts = new Map<string, number>();
  for (const m of moods) {
    moodCounts.set(m.mood_label, (moodCounts.get(m.mood_label) ?? 0) + 1);
  }
  const topMood = Array.from(moodCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // Habits consistency
  const activeHabits = data.habits.filter((h) => !h.archived);
  const weekCompletions = data.habitCompletions.filter(
    (c) => inRange(c.completed_date) && c.status === "completed"
  );
  const totalPossible = activeHabits.length * 7;
  const completionRatePercent =
    totalPossible > 0 ? Math.min(100, Math.round((weekCompletions.length / totalPossible) * 100)) : null;

  const habitCounts = new Map<string, number>();
  for (const c of weekCompletions) {
    habitCounts.set(c.habit_id, (habitCounts.get(c.habit_id) ?? 0) + 1);
  }
  const topHabitId = Array.from(habitCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
  const mostConsistentHabit = activeHabits.find((h) => h.id === topHabitId)?.name ?? null;

  const { insights } = computeCrossMetricCorrelations(data, addDaysToDateKey(weekEnd, -29), weekEnd);

  return {
    weekStart,
    weekEnd,
    sleep: {
      daysLogged: sleep.length,
      avgDurationMinutes:
        sleep.length > 0 ? Math.round(mean(sleep.map((s) => s.duration_minutes)) ?? 0) : null,
      avgQuality: (() => {
        const qs = sleep.map((s) => s.sleep_quality).filter((q): q is number => q !== null);
        const avg = mean(qs);
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      consistencyMinutesStdDev: (() => {
        const sd = stdDev(sleep.map((s) => s.duration_minutes));
        return sd !== null ? Math.round(sd) : null;
      })(),
    },
    nutrition: {
      daysLogged: nutritionDays.length,
      avgCalories:
        nutritionDays.length > 0
          ? Math.round(mean(nutritionDays.map((n) => n.calories)) ?? 0)
          : null,
      avgProteinG:
        nutritionDays.length > 0
          ? Number((mean(nutritionDays.map((n) => n.protein)) ?? 0).toFixed(1))
          : null,
      avgCarbsG:
        nutritionDays.length > 0
          ? Number((mean(nutritionDays.map((n) => n.carbs)) ?? 0).toFixed(1))
          : null,
      avgFatG:
        nutritionDays.length > 0
          ? Number((mean(nutritionDays.map((n) => n.fat)) ?? 0).toFixed(1))
          : null,
      avgFibreG:
        nutritionDays.length > 0
          ? Number((mean(nutritionDays.map((n) => n.fibre)) ?? 0).toFixed(1))
          : null,
      avgWaterMl: waterDays.length > 0 ? Math.round(mean(waterDays) ?? 0) : null,
      avgCaffeineMg: caffeineTotals.length > 0 ? Math.round(mean(caffeineTotals) ?? 0) : null,
    },
    activity: {
      workoutsCount: activities.filter((a) => a.duration_minutes > 0).length,
      totalDurationMinutes: activities.reduce((s, a) => s + a.duration_minutes, 0),
      totalDistanceKm: Number(
        activities.reduce((s, a) => s + (a.distance_km ?? 0), 0).toFixed(2)
      ),
      totalSteps: activities.reduce((s, a) => s + (a.steps ?? 0), 0),
    },
    mind: {
      moodCheckIns: moods.length,
      avgMoodIntensity: (() => {
        const avg = mean(moods.map((m) => m.intensity));
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      topMood,
      avgEnergy: (() => {
        const avg = mean(energy.map((e) => e.level));
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      avgStress: (() => {
        const avg = mean(stress.map((s) => s.level));
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      journalEntriesCount: journal.length,
    },
    habits: {
      activeHabitsCount: activeHabits.length,
      completionRatePercent,
      mostConsistentHabit,
    },
    recovery: {
      logsCount: recovery.length,
      avgReadiness: (() => {
        const vals = recovery.map((r) => r.readiness).filter((v): v is number => v !== null);
        const avg = mean(vals);
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      avgRecovery: (() => {
        const vals = recovery
          .map((r) => r.perceived_recovery)
          .filter((v): v is number => v !== null);
        const avg = mean(vals);
        return avg !== null ? Number(avg.toFixed(1)) : null;
      })(),
      latestWeightKg: weights[0] ? weights[0].value : null,
    },
    correlations: insights,
  };
}
