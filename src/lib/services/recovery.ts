import { deleteById, findMany, insertOne, toNum, toNullableNum, updateById } from "@/lib/db/repo";
import type { BodyMetric, BodyMetricType, RecoveryLog } from "@/types/grit";

function mapBodyMetric(row: Record<string, unknown>): BodyMetric {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    metric_date: String(row.metric_date),
    recorded_at: String(row.recorded_at),
    metric_type: row.metric_type as BodyMetricType,
    value: toNum(row.value),
    secondary_value: toNullableNum(row.secondary_value),
    unit: String(row.unit),
    source: (row.source as BodyMetric["source"]) ?? "manual",
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapRecovery(row: Record<string, unknown>): RecoveryLog {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    log_date: String(row.log_date),
    recorded_at: String(row.recorded_at),
    perceived_recovery: toNullableNum(row.perceived_recovery),
    muscle_soreness: toNullableNum(row.muscle_soreness),
    fatigue: toNullableNum(row.fatigue),
    readiness: toNullableNum(row.readiness),
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listRecoveryData(
  userId: string,
  opts: { startDate?: string; endDate?: string } = {}
) {
  const [metricRows, recoveryRows] = await Promise.all([
    findMany<Record<string, unknown>>("body_metrics", userId, {
      gte: opts.startDate ? { metric_date: opts.startDate } : undefined,
      lte: opts.endDate ? { metric_date: opts.endDate } : undefined,
      orderBy: [
        { column: "metric_date", ascending: false },
        { column: "recorded_at", ascending: false },
      ],
    }),
    findMany<Record<string, unknown>>("recovery_logs", userId, {
      gte: opts.startDate ? { log_date: opts.startDate } : undefined,
      lte: opts.endDate ? { log_date: opts.endDate } : undefined,
      orderBy: [
        { column: "log_date", ascending: false },
        { column: "recorded_at", ascending: false },
      ],
    }),
  ]);

  return {
    bodyMetrics: metricRows.map(mapBodyMetric),
    recoveryLogs: recoveryRows.map(mapRecovery),
  };
}

export async function createBodyMetric(
  userId: string,
  input: {
    metric_date: string;
    recorded_at?: string;
    metric_type: BodyMetricType;
    value: number;
    secondary_value?: number | null;
    unit: string;
    source?: "manual" | "imported";
    notes?: string | null;
    is_demo?: boolean;
  }
) {
  const row = await insertOne<Record<string, unknown>>("body_metrics", userId, {
    metric_date: input.metric_date,
    recorded_at: input.recorded_at ?? new Date().toISOString(),
    metric_type: input.metric_type,
    value: input.value,
    secondary_value: input.secondary_value ?? null,
    unit: input.unit,
    source: input.source ?? "manual",
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapBodyMetric(row);
}

export async function createRecoveryLog(
  userId: string,
  input: {
    log_date: string;
    recorded_at?: string;
    perceived_recovery?: number | null;
    muscle_soreness?: number | null;
    fatigue?: number | null;
    readiness?: number | null;
    notes?: string | null;
    is_demo?: boolean;
  }
) {
  const row = await insertOne<Record<string, unknown>>("recovery_logs", userId, {
    log_date: input.log_date,
    recorded_at: input.recorded_at ?? new Date().toISOString(),
    perceived_recovery: input.perceived_recovery ?? null,
    muscle_soreness: input.muscle_soreness ?? null,
    fatigue: input.fatigue ?? null,
    readiness: input.readiness ?? null,
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapRecovery(row);
}

export async function updateRecoveryLog(
  userId: string,
  id: string,
  input: Partial<{
    perceived_recovery: number | null;
    muscle_soreness: number | null;
    fatigue: number | null;
    readiness: number | null;
    notes: string | null;
  }>
) {
  const row = await updateById<Record<string, unknown>>("recovery_logs", userId, id, input);
  return row ? mapRecovery(row) : null;
}

export async function deleteBodyMetric(userId: string, id: string) {
  return deleteById("body_metrics", userId, id);
}

export async function deleteRecoveryLog(userId: string, id: string) {
  return deleteById("recovery_logs", userId, id);
}
