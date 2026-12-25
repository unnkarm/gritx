import { describe, expect, it } from "vitest";
import {
  buildWeeklySnapshot,
  computeCrossMetricCorrelations,
  computeHabitMetrics,
  computeMovingAverage,
  computePearsonCorrelation,
  type AllTrackingData,
} from "../src/lib/analytics/engine";
import type { Habit, HabitCompletion } from "../src/types/grit";

describe("Pearson correlation & sample-size guards", () => {
  it("refuses to compute correlations when fewer than 5 paired samples exist", () => {
    expect(computePearsonCorrelation([1, 2, 3, 4], [2, 4, 6, 8])).toBeNull();
  });

  it("computes exact positive and negative Pearson correlations", () => {
    const pos = computePearsonCorrelation([5, 6, 7, 8, 9], [5, 6, 7, 8, 9]);
    expect(pos?.r).toBe(1);
    expect(pos?.sampleSize).toBe(5);

    const neg = computePearsonCorrelation([1, 2, 3, 4, 5], [10, 8, 6, 4, 2]);
    expect(neg?.r).toBe(-1);
  });

  it("returns null when variance is zero", () => {
    expect(computePearsonCorrelation([7, 7, 7, 7, 7], [1, 2, 3, 4, 5])).toBeNull();
  });
});

describe("moving averages & habit streaks", () => {
  it("calculates rolling moving average while ignoring nulls", () => {
    const res = computeMovingAverage(
      [
        { date: "2026-12-01", value: 6 },
        { date: "2026-12-02", value: 8 },
        { date: "2026-12-03", value: null },
        { date: "2026-12-04", value: 7 },
      ],
      3
    );
    expect(res[0].movingAvg).toBe(6);
    expect(res[1].movingAvg).toBe(7);
    expect(res[3].movingAvg).toBe(7.5);
  });

  it("calculates current streak, longest streak, and completion rates accurately", () => {
    const habit: Habit = {
      id: "h1",
      user_id: "u1",
      name: "Read",
      description: null,
      category: "mind",
      frequency: "daily",
      target_per_period: 1,
      target_days: [0, 1, 2, 3, 4, 5, 6],
      reminder_time: null,
      reminder_enabled: false,
      archived: false,
      sort_order: 0,
      is_demo: false,
      created_at: "",
      updated_at: "",
    };

    const mkComp = (d: string): HabitCompletion => ({
      id: d,
      user_id: "u1",
      habit_id: "h1",
      completed_date: d,
      completed_count: 1,
      status: "completed",
      notes: null,
      is_demo: false,
      created_at: "",
      updated_at: "",
    });

    const completions = [
      mkComp("2026-12-10"),
      mkComp("2026-12-11"),
      mkComp("2026-12-12"),
      mkComp("2026-12-13"),
      mkComp("2026-12-15"),
      mkComp("2026-12-16"),
    ];

    const stats = computeHabitMetrics(habit, completions, "2026-12-16");
    expect(stats.completedToday).toBe(true);
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(4);
    expect(stats.completedLast7Days).toBe(6);
  });
});

describe("cross-metric correlations & weekly snapshot", () => {
  it("reports insufficient samples cleanly when tracking data is sparse", () => {
    const emptyData: AllTrackingData = {
      sleep: [],
      meals: [],
      water: [],
      activities: [],
      moods: [],
      energy: [],
      stress: [],
      journal: [],
      bodyMetrics: [],
      recovery: [],
      habits: [],
      habitCompletions: [],
    };
    const out = computeCrossMetricCorrelations(emptyData, "2026-12-01", "2026-12-16");
    expect(out.insights).toHaveLength(0);
    expect(out.insufficientPairs.length).toBeGreaterThan(0);

    const snap = buildWeeklySnapshot(emptyData, "2026-12-10", "2026-12-16");
    expect(snap.sleep.daysLogged).toBe(0);
    expect(snap.sleep.avgDurationMinutes).toBeNull();
    expect(snap.nutrition.avgCalories).toBeNull();
  });
});
