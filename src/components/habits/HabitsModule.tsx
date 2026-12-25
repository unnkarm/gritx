"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  Select,
  SectionHeading,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { useGrit } from "@/components/layout/GritContext";
import { addDaysToDateKey, enumerateDateKeys, getDateKeyInTimezone } from "@/lib/utils/dates";
import type { Habit, HabitCompletion } from "@/types/grit";

interface EnrichedHabit extends Habit {
  stats: {
    completedToday: boolean;
    currentStreak: number;
    longestStreak: number;
    weeklyRatePercent: number;
    monthlyRatePercent: number;
    completedLast7Days: number;
    completedLast30Days: number;
    missedLast30Days: number;
  };
  completions: HabitCompletion[];
}

const FITNESS_HABIT_TEMPLATES = [
  {
    name: "Gym / Strength session",
    description: "Show up for at least 30 minutes of resistance or cardio training.",
    category: "fitness",
  },
  {
    name: "8,000+ daily steps",
    description: "Keep baseline movement high on both gym and rest days.",
    category: "fitness",
  },
  {
    name: "2.5 L hydration",
    description: "Consistent water intake across morning, workout, and evening.",
    category: "nutrition",
  },
  {
    name: "Hit daily protein target",
    description: "Prioritize protein at each main meal for recovery.",
    category: "nutrition",
  },
  {
    name: "7h+ sleep window",
    description: "Protect recovery so training stays sustainable.",
    category: "recovery",
  },
] as const;

export function HabitsModule({
  initialHabits,
  referenceDate,
}: {
  initialHabits: EnrichedHabit[];
  referenceDate: string;
}) {
  const { preferences } = useGrit();
  const tz = preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz) || referenceDate;

  const [habits, setHabits] = useState<EnrichedHabit[]>(initialHabits);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedHabit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedHabit | null>(null);
  const [busy, setBusy] = useState(false);

  // Habit form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general");
  const [frequency, setFrequency] = useState<"daily" | "weekly" | "custom">("daily");
  const [targetPerPeriod, setTargetPerPeriod] = useState("1");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("20:00");

  const refresh = useCallback(async (dateOverride?: string) => {
    const dt = dateOverride ?? selectedDate;
    const res = await fetch(`/api/habits?date=${encodeURIComponent(dt)}`);
    if (res.ok) {
      const json = await res.json();
      setHabits(json.habits);
    }
  }, [selectedDate]);

  useEffect(() => {
    const onUpdated = () => refresh();
    window.addEventListener("grit:data-updated", onUpdated);
    return () => window.removeEventListener("grit:data-updated", onUpdated);
  }, [refresh]);

  const openNew = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setCategory("general");
    setFrequency("daily");
    setTargetPerPeriod("1");
    setReminderEnabled(false);
    setReminderTime("20:00");
    setModalOpen(true);
  };

  const openEdit = (h: EnrichedHabit) => {
    setEditing(h);
    setName(h.name);
    setDescription(h.description ?? "");
    setCategory(h.category);
    setFrequency(h.frequency);
    setTargetPerPeriod(String(h.target_per_period));
    setReminderEnabled(h.reminder_enabled);
    setReminderTime(h.reminder_time ?? "20:00");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        category: category.trim() || "general",
        frequency,
        target_per_period: Number(targetPerPeriod) || 1,
        reminder_enabled: reminderEnabled,
        reminder_time: reminderEnabled ? reminderTime : null,
      };
      await fetch(editing ? `/api/habits/${editing.id}` : "/api/habits", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setModalOpen(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDate = async (habitId: string, dateKey: string, isDone: boolean) => {
    await fetch("/api/habits/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        habit_id: habitId,
        completed_date: dateKey,
        status: isDone ? "clear" : "completed",
      }),
    });
    await refresh();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await fetch(`/api/habits/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleAddTemplate = async (tpl: (typeof FITNESS_HABIT_TEMPLATES)[number]) => {
    setBusy(true);
    try {
      await fetch("/api/habits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tpl.name,
          description: tpl.description,
          category: tpl.category,
          frequency: "daily",
          target_per_period: 1,
          reminder_enabled: false,
          reminder_time: null,
        }),
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const availableTemplates = useMemo(() => {
    const existing = new Set(habits.map((h) => h.name.trim().toLowerCase()));
    return FITNESS_HABIT_TEMPLATES.filter((t) => !existing.has(t.name.toLowerCase()));
  }, [habits]);

  const last30Dates = useMemo(
    () => enumerateDateKeys(addDaysToDateKey(selectedDate, -29), selectedDate),
    [selectedDate]
  );

  const last7Dates = useMemo(() => last30Dates.slice(-7), [last30Dates]);

  const completedCountSelectedDay = useMemo(
    () => habits.filter((h) => h.stats.completedToday).length,
    [habits]
  );

  const avgWeeklyRate = useMemo(() => {
    if (habits.length === 0) return null;
    return Math.round(
      habits.reduce((s, h) => s + h.stats.weeklyRatePercent, 0) / habits.length
    );
  }, [habits]);

  const avgMonthlyRate = useMemo(() => {
    if (habits.length === 0) return null;
    return Math.round(
      habits.reduce((s, h) => s + h.stats.monthlyRatePercent, 0) / habits.length
    );
  }, [habits]);

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Habits"
        subtitle="Consistency over perfection. Track daily routines, streaks, and 30-day calendar patterns without guilt."
        action={
          <>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  refresh(e.target.value);
                }
              }}
              className="h-9 px-3 rounded-[4px] bg-[var(--surface-1)] border border-[var(--border)] font-mono-ui text-xs text-[var(--text-1)]"
            />
            <Button variant="primary" onClick={openNew}>
              <Plus className="w-3.5 h-3.5" />
              New Habit
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Selected Day ({selectedDate.slice(5)})
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {habits.length > 0 ? `${completedCountSelectedDay}/${habits.length}` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Weekly Completion Rate
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {avgWeeklyRate !== null ? `${avgWeeklyRate}%` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            30-Day Consistency
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {avgMonthlyRate !== null ? `${avgMonthlyRate}%` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Active Habits
          </div>
          <div className="font-mono-ui text-2xl mt-2">{habits.length}</div>
        </Surface>
      </div>

      {availableTemplates.length > 0 ? (
        <Surface className="p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Suggested Habits
              </div>
              <p className="text-xs text-[var(--text-2)]">
                Quick-start fitness &amp; recovery routines — check them off by tap or voice.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableTemplates.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                disabled={busy}
                onClick={() => void handleAddTemplate(tpl)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] border border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--text-1)] hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3 h-3" />
                {tpl.name}
              </button>
            ))}
          </div>
        </Surface>
      ) : null}

      {/* Habit List + 7-day matrix + 30-day heatmap */}
      {habits.length === 0 ? (
        <EmptyState
          title="No habits added yet"
          description="Add custom habits such as Morning sunlight, Read 20 pages, Exercise, Drink enough water, or Meditate."
          action={
            <Button variant="primary" size="sm" onClick={openNew}>
              Create First Habit
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {habits.map((habit) => {
            const doneSet = new Set(
              habit.completions
                .filter((c) => c.status === "completed")
                .map((c) => c.completed_date)
            );
            return (
              <Surface key={habit.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleDate(habit.id, selectedDate, doneSet.has(selectedDate))
                      }
                      aria-label={`Toggle ${habit.name} for ${selectedDate}`}
                      className={`mt-0.5 w-6 h-6 flex items-center justify-center border rounded-[4px] cursor-pointer transition-colors ${
                        doneSet.has(selectedDate)
                          ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[var(--border-strong)] hover:border-[var(--text-1)]"
                      }`}
                    >
                      {doneSet.has(selectedDate) ? <Check className="w-4 h-4" /> : null}
                    </button>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-medium text-[var(--text-1)]">{habit.name}</h3>
                        <Badge>{habit.category}</Badge>
                        <Badge>{habit.frequency}</Badge>
                        {habit.reminder_enabled && habit.reminder_time ? (
                          <Badge>Reminder {habit.reminder_time}</Badge>
                        ) : null}
                      </div>
                      {habit.description ? (
                        <p className="text-xs text-[var(--text-2)]">{habit.description}</p>
                      ) : null}
                      <div className="font-mono-ui text-[11px] text-[var(--text-muted)]">
                        Streak: {habit.stats.currentStreak}d (best {habit.stats.longestStreak}d) ·
                        7D: {habit.stats.weeklyRatePercent}% · 30D: {habit.stats.monthlyRatePercent}%
                        ({habit.stats.completedLast30Days}/30 days logged)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="hidden sm:flex items-center gap-1 mr-2">
                      {last7Dates.map((dk) => {
                        const done = doneSet.has(dk);
                        return (
                          <button
                            key={dk}
                            type="button"
                            title={dk}
                            onClick={() => handleToggleDate(habit.id, dk, done)}
                            className={`w-6 h-6 border rounded-[2px] font-mono-ui text-[9px] cursor-pointer ${
                              done
                                ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                                : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            {dk.slice(8)}
                          </button>
                        );
                      })}
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => openEdit(habit)}>
                      <Pencil className="w-3 h-3" />
                      Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(habit)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* 30-day calendar consistency strip */}
                <div className="pt-2 border-t border-[var(--border)]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                      30-Day Calendar History
                    </span>
                    <span className="font-mono-ui text-[10px] text-[var(--text-muted)]">
                      {habit.stats.missedLast30Days} unlogged days
                    </span>
                  </div>
                  <div className="grid grid-cols-15 sm:grid-cols-30 gap-1">
                    {last30Dates.map((dk) => {
                      const done = doneSet.has(dk);
                      return (
                        <button
                          key={dk}
                          type="button"
                          title={`${dk}: ${done ? "Completed" : "Not logged"}`}
                          onClick={() => handleToggleDate(habit.id, dk, done)}
                          className={`h-4 rounded-[2px] border cursor-pointer ${
                            done
                              ? "bg-[var(--accent)] border-[var(--accent)]"
                              : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--border-strong)]"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Habit" : "Create Habit"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel>Habit Name</FieldLabel>
            <Input
              required
              placeholder="e.g. Meditate 10 minutes"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel>Description (optional)</FieldLabel>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="general">General</option>
                <option value="sleep">Sleep</option>
                <option value="nutrition">Nutrition</option>
                <option value="activity">Activity</option>
                <option value="mind">Mind</option>
                <option value="recovery">Recovery</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Frequency</FieldLabel>
              <Select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as typeof frequency)}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="custom">Custom</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Target per period</FieldLabel>
              <Input
                type="number"
                min={1}
                value={targetPerPeriod}
                onChange={(e) => setTargetPerPeriod(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Reminder Time</FieldLabel>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                <Input
                  type="time"
                  disabled={!reminderEnabled}
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving..." : editing ? "Update Habit" : "Create Habit"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete habit"
        message={`Delete "${deleteTarget?.name}" and its completion history?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={busy}
      />
    </div>
  );
}
