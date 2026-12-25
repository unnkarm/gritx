import { deleteById, findMany, insertOne, toNum, toNullableNum, updateById } from "@/lib/db/repo";
import type { ActivityIntensity, ActivityRecord, ActivityType } from "@/types/grit";

function mapActivity(row: Record<string, unknown>): ActivityRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    activity_date: String(row.activity_date),
    start_time: String(row.start_time),
    activity_type: row.activity_type as ActivityType,
    title: row.title ? String(row.title) : null,
    duration_minutes: toNum(row.duration_minutes),
    distance_km: toNullableNum(row.distance_km),
    steps: toNullableNum(row.steps),
    calories_burned: toNullableNum(row.calories_burned),
    intensity: (row.intensity as ActivityIntensity) ?? "moderate",
    source: (row.source as ActivityRecord["source"]) ?? "manual",
    external_id: row.external_id ? String(row.external_id) : null,
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listActivities(
  userId: string,
  opts: { startDate?: string; endDate?: string; limit?: number } = {}
): Promise<ActivityRecord[]> {
  const rows = await findMany<Record<string, unknown>>("activity_records", userId, {
    gte: opts.startDate ? { activity_date: opts.startDate } : undefined,
    lte: opts.endDate ? { activity_date: opts.endDate } : undefined,
    orderBy: [
      { column: "activity_date", ascending: false },
      { column: "start_time", ascending: false },
    ],
    limit: opts.limit,
  });
  return rows.map(mapActivity);
}

export async function createActivity(
  userId: string,
  input: {
    activity_date: string;
    start_time?: string;
    activity_type: ActivityType;
    title?: string | null;
    duration_minutes: number;
    distance_km?: number | null;
    steps?: number | null;
    calories_burned?: number | null;
    intensity?: ActivityIntensity;
    source?: ActivityRecord["source"];
    external_id?: string | null;
    notes?: string | null;
    is_demo?: boolean;
  }
): Promise<ActivityRecord> {
  const row = await insertOne<Record<string, unknown>>("activity_records", userId, {
    activity_date: input.activity_date,
    start_time: input.start_time ?? new Date().toISOString(),
    activity_type: input.activity_type,
    title: input.title ?? null,
    duration_minutes: input.duration_minutes,
    distance_km: input.distance_km ?? null,
    steps: input.steps ?? null,
    calories_burned: input.calories_burned ?? null,
    intensity: input.intensity ?? "moderate",
    source: input.source ?? "manual",
    external_id: input.external_id ?? null,
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapActivity(row);
}

export async function updateActivity(
  userId: string,
  id: string,
  input: Partial<{
    activity_date: string;
    start_time: string;
    activity_type: ActivityType;
    title: string | null;
    duration_minutes: number;
    distance_km: number | null;
    steps: number | null;
    calories_burned: number | null;
    intensity: ActivityIntensity;
    notes: string | null;
  }>
): Promise<ActivityRecord | null> {
  const row = await updateById<Record<string, unknown>>("activity_records", userId, id, input);
  return row ? mapActivity(row) : null;
}

export async function deleteActivity(userId: string, id: string): Promise<boolean> {
  return deleteById("activity_records", userId, id);
}
