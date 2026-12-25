import { deleteById, findById, findMany, insertOne, toNum, toNullableNum, updateById } from "@/lib/db/repo";
import { calculateSleepDurationMinutes } from "@/lib/utils/dates";
import type { SleepRecord } from "@/types/grit";

function mapSleep(row: Record<string, unknown>): SleepRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    record_date: String(row.record_date),
    bedtime: String(row.bedtime),
    wake_time: String(row.wake_time),
    duration_minutes: toNum(row.duration_minutes),
    sleep_latency_minutes: toNullableNum(row.sleep_latency_minutes),
    awakenings_count: toNum(row.awakenings_count),
    sleep_quality: toNullableNum(row.sleep_quality),
    morning_freshness: toNullableNum(row.morning_freshness),
    disturbances: Array.isArray(row.disturbances) ? row.disturbances.map(String) : [],
    notes: row.notes ? String(row.notes) : null,
    source: (row.source as SleepRecord["source"]) ?? "manual",
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listSleepRecords(
  userId: string,
  opts: { startDate?: string; endDate?: string; limit?: number } = {}
): Promise<SleepRecord[]> {
  const rows = await findMany<Record<string, unknown>>("sleep_records", userId, {
    gte: opts.startDate ? { record_date: opts.startDate } : undefined,
    lte: opts.endDate ? { record_date: opts.endDate } : undefined,
    orderBy: [
      { column: "record_date", ascending: false },
      { column: "wake_time", ascending: false },
    ],
    limit: opts.limit,
  });
  return rows.map(mapSleep);
}

export async function createSleepRecord(
  userId: string,
  input: {
    record_date: string;
    bedtime: string;
    wake_time: string;
    sleep_latency_minutes?: number | null;
    awakenings_count?: number;
    sleep_quality?: number | null;
    morning_freshness?: number | null;
    disturbances?: string[];
    notes?: string | null;
    source?: "manual" | "ai_nl" | "imported";
    is_demo?: boolean;
  }
): Promise<SleepRecord> {
  const duration = calculateSleepDurationMinutes(input.bedtime, input.wake_time);
  if (duration <= 0) {
    throw new Error("Wake-up time must be after bedtime.");
  }
  const row = await insertOne<Record<string, unknown>>("sleep_records", userId, {
    record_date: input.record_date,
    bedtime: input.bedtime,
    wake_time: input.wake_time,
    duration_minutes: duration,
    sleep_latency_minutes: input.sleep_latency_minutes ?? null,
    awakenings_count: input.awakenings_count ?? 0,
    sleep_quality: input.sleep_quality ?? null,
    morning_freshness: input.morning_freshness ?? null,
    disturbances: input.disturbances ?? [],
    notes: input.notes ?? null,
    source: input.source ?? "manual",
    is_demo: input.is_demo ?? false,
  });
  return mapSleep(row);
}

export async function updateSleepRecord(
  userId: string,
  id: string,
  input: Partial<{
    record_date: string;
    bedtime: string;
    wake_time: string;
    sleep_latency_minutes: number | null;
    awakenings_count: number;
    sleep_quality: number | null;
    morning_freshness: number | null;
    disturbances: string[];
    notes: string | null;
  }>
): Promise<SleepRecord | null> {
  const existing = await findById<Record<string, unknown>>("sleep_records", userId, id);
  if (!existing) return null;

  const bedtime = input.bedtime ?? String(existing.bedtime);
  const wake_time = input.wake_time ?? String(existing.wake_time);
  const duration_minutes = calculateSleepDurationMinutes(bedtime, wake_time);
  if (duration_minutes <= 0) {
    throw new Error("Wake-up time must be after bedtime.");
  }

  const row = await updateById<Record<string, unknown>>("sleep_records", userId, id, {
    ...input,
    duration_minutes,
  });
  return row ? mapSleep(row) : null;
}

export async function deleteSleepRecord(userId: string, id: string): Promise<boolean> {
  return deleteById("sleep_records", userId, id);
}
