import {
  deleteById,
  deleteWhere,
  findMany,
  insertOne,
  toNum,
  updateById,
  upsertOne,
} from "@/lib/db/repo";
import { computeHabitMetrics } from "@/lib/analytics/engine";
import type { Habit, HabitCompletion } from "@/types/grit";

function mapHabit(row: Record<string, unknown>): Habit {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    category: String(row.category ?? "general"),
    frequency: (row.frequency as Habit["frequency"]) ?? "daily",
    target_per_period: toNum(row.target_per_period, 1),
    target_days: Array.isArray(row.target_days)
      ? row.target_days.map((d) => Number(d))
      : [0, 1, 2, 3, 4, 5, 6],
    reminder_time: row.reminder_time ? String(row.reminder_time) : null,
    reminder_enabled: Boolean(row.reminder_enabled ?? false),
    archived: Boolean(row.archived ?? false),
    sort_order: toNum(row.sort_order),
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapCompletion(row: Record<string, unknown>): HabitCompletion {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    habit_id: String(row.habit_id),
    completed_date: String(row.completed_date),
    completed_count: toNum(row.completed_count, 1),
    status: (row.status as HabitCompletion["status"]) ?? "completed",
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listHabitsWithStats(
  userId: string,
  referenceDateKey: string,
  opts: { startDate?: string; endDate?: string; includeArchived?: boolean } = {}
) {
  const [habitRows, completionRows] = await Promise.all([
    findMany<Record<string, unknown>>("habits", userId, {
      eq: opts.includeArchived ? undefined : { archived: false },
      orderBy: [
        { column: "sort_order", ascending: true },
        { column: "created_at", ascending: true },
      ],
    }),
    findMany<Record<string, unknown>>("habit_completions", userId, {
      gte: opts.startDate ? { completed_date: opts.startDate } : undefined,
      lte: opts.endDate ? { completed_date: opts.endDate } : undefined,
      orderBy: [{ column: "completed_date", ascending: false }],
    }),
  ]);

  const habits = habitRows.map(mapHabit);
  const completions = completionRows.map(mapCompletion);

  const enriched = habits.map((habit) => {
    const habitCompletions = completions.filter((c) => c.habit_id === habit.id);
    const stats = computeHabitMetrics(habit, habitCompletions, referenceDateKey);
    return {
      ...habit,
      stats,
      completions: habitCompletions,
    };
  });

  return { habits: enriched, completions };
}

export async function createHabit(
  userId: string,
  input: {
    name: string;
    description?: string | null;
    category?: string;
    frequency?: "daily" | "weekly" | "custom";
    target_per_period?: number;
    target_days?: number[];
    reminder_time?: string | null;
    reminder_enabled?: boolean;
    is_demo?: boolean;
  }
): Promise<Habit> {
  const row = await insertOne<Record<string, unknown>>("habits", userId, {
    name: input.name,
    description: input.description ?? null,
    category: input.category ?? "general",
    frequency: input.frequency ?? "daily",
    target_per_period: input.target_per_period ?? 1,
    target_days: input.target_days ?? [0, 1, 2, 3, 4, 5, 6],
    reminder_time: input.reminder_time ?? null,
    reminder_enabled: input.reminder_enabled ?? false,
    archived: false,
    sort_order: 0,
    is_demo: input.is_demo ?? false,
  });
  return mapHabit(row);
}

export async function updateHabit(
  userId: string,
  id: string,
  input: Partial<{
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
  }>
): Promise<Habit | null> {
  const row = await updateById<Record<string, unknown>>("habits", userId, id, input);
  return row ? mapHabit(row) : null;
}

export async function deleteHabit(userId: string, id: string): Promise<boolean> {
  return deleteById("habits", userId, id);
}

export async function toggleHabitCompletion(
  userId: string,
  input: {
    habit_id: string;
    completed_date: string;
    status: "completed" | "skipped" | "clear";
    notes?: string | null;
    is_demo?: boolean;
  }
) {
  if (input.status === "clear") {
    await deleteWhere("habit_completions", userId, {
      habit_id: input.habit_id,
      completed_date: input.completed_date,
    });
    return { cleared: true };
  }

  const row = await upsertOne<Record<string, unknown>>(
    "habit_completions",
    userId,
    {
      habit_id: input.habit_id,
      completed_date: input.completed_date,
      completed_count: input.status === "completed" ? 1 : 0,
      status: input.status,
      notes: input.notes ?? null,
      is_demo: input.is_demo ?? false,
    },
    ["habit_id", "completed_date"]
  );
  return { cleared: false, completion: mapCompletion(row) };
}
