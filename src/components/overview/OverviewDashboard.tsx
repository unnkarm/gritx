"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { useGrit } from "@/components/layout/GritContext";
import {
  Button,
  EmptyState,
  ProgressBar,
  Surface,
} from "@/components/ui/primitives";
import {
  addDaysToDateKey,
  formatDurationMinutes,
  getDateKeyInTimezone,
} from "@/lib/utils/dates";
import { formatFluidVolume } from "@/lib/utils/units";
import type { Habit, TimelineEvent } from "@/types/grit";

interface OverviewData {
  dateKey: string;
  greeting: string;
  formattedDate: string;
  timezone: string;
  unitSystem: "metric" | "imperial";
  goals: {
    calories_target: number | null;
    protein_g_target: number | null;
    water_ml_target: number | null;
    sleep_minutes_target: number | null;
    steps_target: number | null;
    exercise_minutes_target: number | null;
  };
  metrics: {
    sleepDurationMinutes: number | null;
    sleepQuality: number | null;
    caloriesConsumed: number | null;
    proteinConsumedG: number | null;
    carbsConsumedG: number | null;
    fatConsumedG: number | null;
    waterIntakeMl: number | null;
    steps: number | null;
    exerciseMinutes: number | null;
    moodLabel: string | null;
    moodIntensity: number | null;
    energyLevel: number | null;
    stressLevel: number | null;
    readiness: number | null;
  };
  habitsSummary: {
    completed: number;
    total: number;
    habits: Array<
      Habit & {
        stats: {
          completedToday: boolean;
          currentStreak: number;
        };
      }
    >;
  };
  timeline: TimelineEvent[];
}

export function OverviewDashboard({ initialData }: { initialData: OverviewData }) {
  const { setQuickAddOpen, preferences } = useGrit();
  const [data, setData] = useState<OverviewData>(initialData);
  const [selectedDate, setSelectedDate] = useState<string>(initialData.dateKey);
  const [loading, setLoading] = useState(false);

  const loadDate = useCallback(async (dateKey: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/overview?date=${encodeURIComponent(dateKey)}`);
      if (res.ok) {
        const json = (await res.json()) as OverviewData;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onUpdated = () => loadDate(selectedDate);
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [loadDate, selectedDate]);

  const changeDate = (delta: number) => {
    const next = addDaysToDateKey(selectedDate, delta);
    setSelectedDate(next);
    loadDate(next);
  };

  const toggleHabit = async (habitId: string, currentlyCompleted: boolean) => {
    await fetch("/api/habits/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        habit_id: habitId,
        completed_date: selectedDate,
        status: currentlyCompleted ? "clear" : "completed",
      }),
    });
    await loadDate(selectedDate);
  };

  const m = data.metrics;
  const g = data.goals;
  const todayKey = getDateKeyInTimezone(new Date(), preferences.timezone || "UTC");

  const metricCards = [
    {
      label: "Sleep Duration",
      value: formatDurationMinutes(m.sleepDurationMinutes),
      sub: g.sleep_minutes_target
        ? `Target ${formatDurationMinutes(g.sleep_minutes_target)}`
        : "No sleep logged",
      hasData: m.sleepDurationMinutes !== null,
      href: "/sleep",
    },
    {
      label: "Sleep Quality",
      value: m.sleepQuality !== null ? `${m.sleepQuality}/10` : "—",
      sub: m.sleepQuality !== null ? "Perceived quality" : "Tap to log sleep",
      hasData: m.sleepQuality !== null,
      href: "/sleep",
    },
    {
      label: "Calories",
      value: m.caloriesConsumed !== null ? `${m.caloriesConsumed}` : "—",
      sub: m.caloriesConsumed !== null ? "kcal consumed" : "No meals logged",
      hasData: m.caloriesConsumed !== null,
      href: "/nutrition",
    },
    {
      label: "Protein",
      value: m.proteinConsumedG !== null ? `${m.proteinConsumedG} g` : "—",
      sub: g.protein_g_target ? `Goal ${g.protein_g_target} g` : "Macro intake",
      hasData: m.proteinConsumedG !== null,
      href: "/nutrition",
    },
    {
      label: "Water Intake",
      value:
        m.waterIntakeMl !== null
          ? formatFluidVolume(m.waterIntakeMl, data.unitSystem)
          : "—",
      sub: g.water_ml_target
        ? `Goal ${formatFluidVolume(g.water_ml_target, data.unitSystem)}`
        : "Hydration",
      hasData: m.waterIntakeMl !== null,
      href: "/nutrition",
    },
    {
      label: "Steps",
      value: m.steps !== null ? m.steps.toLocaleString() : "—",
      sub: g.steps_target ? `Goal ${g.steps_target.toLocaleString()}` : "Daily movement",
      hasData: m.steps !== null,
      href: "/activity",
    },
    {
      label: "Exercise",
      value: m.exerciseMinutes !== null ? `${m.exerciseMinutes} min` : "—",
      sub: g.exercise_minutes_target
        ? `Goal ${g.exercise_minutes_target} min`
        : "Training duration",
      hasData: m.exerciseMinutes !== null,
      href: "/activity",
    },
    {
      label: "Mood",
      value: m.moodLabel ? m.moodLabel.charAt(0).toUpperCase() + m.moodLabel.slice(1) : "—",
      sub: m.moodIntensity !== null ? `Intensity ${m.moodIntensity}/10` : "No check-in",
      hasData: m.moodLabel !== null,
      href: "/mind",
    },
    {
      label: "Energy",
      value: m.energyLevel !== null ? `${m.energyLevel}/10` : "—",
      sub: m.energyLevel !== null ? "Self-reported" : "Tap to record",
      hasData: m.energyLevel !== null,
      href: "/mind",
    },
    {
      label: "Stress",
      value: m.stressLevel !== null ? `${m.stressLevel}/10` : "—",
      sub: m.stressLevel !== null ? "Self-reported" : "Tap to record",
      hasData: m.stressLevel !== null,
      href: "/mind",
    },
  ];

  const loggedSignalsCount = [
    m.sleepDurationMinutes,
    m.caloriesConsumed,
    m.waterIntakeMl,
    m.exerciseMinutes,
    m.moodLabel,
  ].filter((v) => v !== null).length;

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]">
        <div className="space-y-2">
          <div className="flex items-center gap-3 font-mono-ui text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
            <span>GRIT</span>
            <span>·</span>
            <span>{data.formattedDate}</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-light tracking-tight text-[var(--text-1)]">
            {data.greeting}
          </h1>
          <p className="font-serif-editorial text-sm text-[var(--text-2)]">
            Your health, one day at a time.{" "}
            <span className="font-mono-ui text-xs text-[var(--text-muted)]">
              ({loggedSignalsCount}/5 core domains logged
              {data.habitsSummary.total > 0
                ? ` · ${data.habitsSummary.completed}/${data.habitsSummary.total} habits`
                : ""}
              )
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-[var(--border)] rounded-[4px] bg-[var(--surface-1)]">
            <button
              type="button"
              onClick={() => changeDate(-1)}
              aria-label="Previous day"
              className="h-9 px-2.5 text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              aria-label="Select date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  loadDate(e.target.value);
                }
              }}
              className="h-9 bg-transparent px-2 font-mono-ui text-xs text-[var(--text-1)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => changeDate(1)}
              disabled={selectedDate >= todayKey}
              aria-label="Next day"
              className="h-9 px-2.5 text-[var(--text-2)] hover:text-[var(--text-1)] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <Button variant="primary" onClick={() => setQuickAddOpen(true, "meal")}>
            <Plus className="w-3.5 h-3.5" />
            Quick Add
          </Button>
        </div>
      </header>

      {/* Quick Actions Bar */}
      <section aria-label="Quick actions" className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setQuickAddOpen(true, "meal")}>
          + Meal
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "water")}>
          + Water
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "mood")}>
          + Mood
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "sleep")}>
          + Sleep
        </Button>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "activity")}>
          + Exercise
        </Button>
        <Link href="/habits">
          <Button size="sm" type="button">
            + Habit
          </Button>
        </Link>
        <Link href="/mind">
          <Button size="sm" type="button">
            + Journal
          </Button>
        </Link>
        <Button size="sm" onClick={() => setQuickAddOpen(true, "nl")}>
          AI Natural Log
        </Button>
      </section>

      {/* 10 Daily Metrics Grid */}
      <section aria-label="Daily metrics" className={loading ? "opacity-60 transition-opacity" : ""}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {metricCards.map((card) => (
            <Link key={card.label} href={card.href} className="group block">
              <Surface className="p-4 h-full transition-colors group-hover:border-[var(--border-strong)] group-hover:bg-[var(--surface-2)]">
                <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  {card.label}
                </div>
                <div className="font-mono-ui text-2xl font-medium text-[var(--text-1)] mt-2 tabular-nums">
                  {card.value}
                </div>
                <div className="text-[11px] text-[var(--text-2)] mt-1 truncate">
                  {card.hasData ? card.sub : card.sub}
                </div>
              </Surface>
            </Link>
          ))}
        </div>
      </section>

      {/* Chronological Timeline & Daily Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Timeline */}
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="font-display text-xl font-light">Daily Timeline</h2>
              <p className="text-xs text-[var(--text-2)]">
                Chronological events logged for {selectedDate}
              </p>
            </div>
            <span className="font-mono-ui text-[11px] text-[var(--text-muted)]">
              {data.timeline.length} events
            </span>
          </div>

          {data.timeline.length === 0 ? (
            <EmptyState
              title="Nothing logged yet for this day"
              description="Use Quick Add above to record sleep, meals, hydration, workouts, or mood check-ins. GRIT never fabricates entries."
              action={
                <Button variant="primary" size="sm" onClick={() => setQuickAddOpen(true, "meal")}>
                  Log First Entry
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.timeline.map((ev) => (
                <Link
                  key={ev.id}
                  href={ev.href}
                  className="flex items-start gap-4 py-3 hover:bg-[var(--surface-2)]/50 px-2 -mx-2 rounded-[4px] transition-colors"
                >
                  <span className="font-mono-ui text-xs text-[var(--text-muted)] w-12 shrink-0 pt-0.5">
                    {ev.time}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-1)]">{ev.title}</span>
                      <span className="font-mono-ui text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] border border-[var(--border)] px-1.5 py-0.2">
                        {ev.module}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-2)] mt-0.5 truncate">{ev.detail}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Surface>

        {/* Daily Summary */}
        <div className="lg:col-span-5 space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-xl font-light">Daily Summary</h2>
              <Link
                href="/settings"
                className="font-mono-ui text-[11px] text-[var(--text-2)] hover:text-[var(--text-1)] underline"
              >
                Edit goals
              </Link>
            </div>

            <div className="space-y-3">
              <ProgressBar
                label="Nutrition (Calories)"
                value={m.caloriesConsumed ?? 0}
                max={g.calories_target}
                valueText={
                  g.calories_target
                    ? `${m.caloriesConsumed ?? 0} / ${g.calories_target} kcal`
                    : `${m.caloriesConsumed ?? 0} kcal (no goal set)`
                }
              />
              <ProgressBar
                label="Protein"
                value={m.proteinConsumedG ?? 0}
                max={g.protein_g_target}
                valueText={
                  g.protein_g_target
                    ? `${m.proteinConsumedG ?? 0} / ${g.protein_g_target} g`
                    : `${m.proteinConsumedG ?? 0} g`
                }
              />
              <ProgressBar
                label="Hydration"
                value={m.waterIntakeMl ?? 0}
                max={g.water_ml_target}
                valueText={
                  g.water_ml_target
                    ? `${formatFluidVolume(m.waterIntakeMl ?? 0, data.unitSystem)} / ${formatFluidVolume(
                        g.water_ml_target,
                        data.unitSystem
                      )}`
                    : formatFluidVolume(m.waterIntakeMl ?? 0, data.unitSystem)
                }
              />
              <ProgressBar
                label="Sleep"
                value={m.sleepDurationMinutes ?? 0}
                max={g.sleep_minutes_target}
                valueText={
                  g.sleep_minutes_target
                    ? `${formatDurationMinutes(m.sleepDurationMinutes)} / ${formatDurationMinutes(
                        g.sleep_minutes_target
                      )}`
                    : formatDurationMinutes(m.sleepDurationMinutes)
                }
              />
              <ProgressBar
                label="Exercise"
                value={m.exerciseMinutes ?? 0}
                max={g.exercise_minutes_target}
                valueText={
                  g.exercise_minutes_target
                    ? `${m.exerciseMinutes ?? 0} / ${g.exercise_minutes_target} min`
                    : `${m.exerciseMinutes ?? 0} min`
                }
              />
            </div>
          </Surface>

          {/* Today's Habits */}
          <Surface className="p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-xl font-light">Daily Habits</h2>
              <Link
                href="/habits"
                className="font-mono-ui text-[11px] text-[var(--text-2)] hover:text-[var(--text-1)]"
              >
                {data.habitsSummary.completed}/{data.habitsSummary.total} done
              </Link>
            </div>

            {data.habitsSummary.habits.length === 0 ? (
              <EmptyState
                title="No habits configured"
                description="Create custom daily or weekly habits to track consistency."
                action={
                  <Link href="/habits">
                    <Button size="sm">Manage Habits</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-1.5">
                {data.habitsSummary.habits.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHabit(h.id, h.stats.completedToday)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-[var(--border)] rounded-[4px] hover:bg-[var(--surface-2)] text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-4 h-4 flex items-center justify-center border rounded-[2px] ${
                          h.stats.completedToday
                            ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border-strong)]"
                        }`}
                      >
                        {h.stats.completedToday ? <Check className="w-3 h-3" /> : null}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          h.stats.completedToday
                            ? "text-[var(--text-2)] line-through"
                            : "text-[var(--text-1)]"
                        }`}
                      >
                        {h.name}
                      </span>
                    </div>
                    <span className="font-mono-ui text-[10px] text-[var(--text-muted)] shrink-0">
                      {h.stats.currentStreak}d streak
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Surface>
        </div>
      </div>
    </div>
  );
}
