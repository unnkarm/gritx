import {
  deleteById,
  findMany,
  insertOne,
  toNullableNum,
  toNum,
} from "@/lib/db/repo";
import { addDaysToDateKey } from "@/lib/utils/dates";
import type {
  BiomarkerCategory,
  BiomarkerRecord,
  BiomarkerSource,
  VaultImportResult,
} from "@/types/grit";

function computeFlag(
  value: number,
  refLow: number | null | undefined,
  refHigh: number | null | undefined
): "low" | "normal" | "high" | null {
  if (refLow !== null && refLow !== undefined && value < refLow) return "low";
  if (refHigh !== null && refHigh !== undefined && value > refHigh) return "high";
  if (refLow !== null && refLow !== undefined) return "normal";
  if (refHigh !== null && refHigh !== undefined) return "normal";
  return null;
}

export function mapBiomarker(row: Record<string, unknown>): BiomarkerRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    measured_date: String(row.measured_date),
    marker_name: String(row.marker_name),
    category: (row.category as BiomarkerCategory) ?? "general",
    value: toNum(row.value),
    unit: String(row.unit ?? ""),
    ref_low: toNullableNum(row.ref_low),
    ref_high: toNullableNum(row.ref_high),
    flag: (row.flag as BiomarkerRecord["flag"]) ?? null,
    lab_name: row.lab_name ? String(row.lab_name) : null,
    source: (row.source as BiomarkerSource) ?? "manual",
    notes: row.notes ? String(row.notes) : null,
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listBiomarkers(userId: string, limit = 100): Promise<BiomarkerRecord[]> {
  const rows = await findMany<Record<string, unknown>>("biomarkers", userId, {
    orderBy: [{ column: "measured_date", ascending: false }],
    limit,
  });
  return rows.map(mapBiomarker);
}

export async function createBiomarker(
  userId: string,
  input: {
    measured_date: string;
    marker_name: string;
    category?: BiomarkerCategory;
    value: number;
    unit?: string;
    ref_low?: number | null;
    ref_high?: number | null;
    lab_name?: string | null;
    source?: BiomarkerSource;
    notes?: string | null;
    is_demo?: boolean;
  }
): Promise<BiomarkerRecord> {
  const flag = computeFlag(input.value, input.ref_low, input.ref_high);
  const row = await insertOne<Record<string, unknown>>("biomarkers", userId, {
    measured_date: input.measured_date,
    marker_name: input.marker_name,
    category: input.category ?? "general",
    value: input.value,
    unit: input.unit ?? "",
    ref_low: input.ref_low ?? null,
    ref_high: input.ref_high ?? null,
    flag,
    lab_name: input.lab_name ?? null,
    source: input.source ?? "manual",
    notes: input.notes ?? null,
    is_demo: input.is_demo ?? false,
  });
  return mapBiomarker(row);
}

export async function deleteBiomarker(userId: string, id: string): Promise<boolean> {
  return deleteById("biomarkers", userId, id);
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export function parseCsvRecords(content: string): Array<Record<string, string>> {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[\s-]+/g, "_"));
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    return obj;
  });
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const raw = obj[key];
    if (raw === undefined || raw === null || raw === "") continue;
    const n = Number(raw);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function pickDateKey(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const raw = obj[key];
    if (typeof raw !== "string") continue;
    const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
  }
  return null;
}

function normalizeBiomarkerCategory(raw: unknown): BiomarkerCategory {
  const s = String(raw ?? "").toLowerCase();
  const valid: BiomarkerCategory[] = [
    "metabolic",
    "cardiac",
    "lipid",
    "hormone",
    "vitamin",
    "inflammation",
    "blood",
    "renal",
    "liver",
    "general",
  ];
  return (valid.find((v) => v === s) ?? "general") as BiomarkerCategory;
}

/**
 * Hardware-agnostic wearable & lab importer supporting Apple Health, Garmin, Oura, WHOOP,
 * Health Connect, GRIT Open JSON, and Lab Biomarkers (CSV or JSON).
 */
export async function importVaultPayload(
  userId: string,
  params: {
    source:
      | "apple_health"
      | "garmin"
      | "oura"
      | "whoop"
      | "health_connect"
      | "grit_open_json"
      | "lab_biomarkers";
    format: "csv" | "json";
    content: string;
  }
): Promise<VaultImportResult> {

  const trimmed = params.content.trim();
  if (!trimmed) {
    return {
      source: params.source,
      sleepImported: 0,
      activitiesImported: 0,
      bodyMetricsImported: 0,
      biomarkersImported: 0,
      skipped: 0,
      warnings: ["Empty import content."],
    };
  }

  let rows: Array<Record<string, unknown>> = [];
  const warnings: string[] = [];

  if (params.format === "csv") {
    rows = parseCsvRecords(trimmed);
  } else {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      rows = parsed.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      // Handle GRIT Open JSON export bundle directly
      if (Array.isArray(obj.biomarkers)) {
        let biomarkersImported = 0;
        for (const item of obj.biomarkers) {
          if (!item || typeof item !== "object") continue;
          const b = item as Record<string, unknown>;
          const date = pickDateKey(b, ["measured_date", "date"]);
          const val = pickNumber(b, ["value"]);
          const name = String(b.marker_name ?? b.name ?? "").trim();
          if (!date || val === null || !name) continue;
          await createBiomarker(userId, {
            measured_date: date,
            marker_name: name,
            category: normalizeBiomarkerCategory(b.category),
            value: val,
            unit: String(b.unit ?? ""),
            ref_low: pickNumber(b, ["ref_low"]),
            ref_high: pickNumber(b, ["ref_high"]),
            lab_name: b.lab_name ? String(b.lab_name) : null,
            source: "json_import",
          });
          biomarkersImported += 1;
        }
        return {
          source: params.source,
          sleepImported: 0,
          activitiesImported: 0,
          bodyMetricsImported: 0,
          biomarkersImported,
          skipped: 0,
          warnings: biomarkersImported > 0 ? [] : ["No biomarker rows found in JSON bundle."],
        };
      }
      const list = (obj.records ?? obj.data ?? obj.rows ?? obj.biomarkers) as unknown;
      if (Array.isArray(list)) {
        rows = list.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
      } else {
        rows = [obj];
      }
    }
  }

  let sleepImported = 0;
  let activitiesImported = 0;
  let bodyMetricsImported = 0;
  let biomarkersImported = 0;
  let skipped = 0;

  const limitedRows = rows.slice(0, 500);
  if (rows.length > 500) {
    warnings.push("Import capped at 500 rows per upload.");
  }

  for (const row of limitedRows) {
    // Normalize lowercase keys
    const norm: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      norm[k.toLowerCase().replace(/[\s-]+/g, "_")] = v;
    }

    if (params.source === "lab_biomarkers") {
      const measuredDate = pickDateKey(norm, ["measured_date", "date", "collected_at"]);
      const markerName = String(norm.marker_name ?? norm.marker ?? norm.name ?? "").trim();
      const val = pickNumber(norm, ["value", "result"]);
      if (!measuredDate || !markerName || val === null) {
        skipped += 1;
        continue;
      }
      await createBiomarker(userId, {
        measured_date: measuredDate,
        marker_name: markerName,
        category: normalizeBiomarkerCategory(norm.category),
        value: val,
        unit: String(norm.unit ?? ""),
        ref_low: pickNumber(norm, ["ref_low", "min", "reference_low"]),
        ref_high: pickNumber(norm, ["ref_high", "max", "reference_high"]),
        lab_name: norm.lab_name ? String(norm.lab_name) : null,
        source: params.format === "csv" ? "csv_import" : "json_import",
      });
      biomarkersImported += 1;
      continue;
    }

    const dateKey = pickDateKey(norm, [
      "date",
      "record_date",
      "day",
      "summary_date",
      "calendar_date",
      "activity_date",
    ]);
    if (!dateKey) {
      skipped += 1;
      continue;
    }

    let matchedAny = false;
    const sleepMinutes =
      pickNumber(norm, ["sleep_minutes", "duration_minutes", "total_sleep_duration_min"]) ??
      (() => {
        const hrs = pickNumber(norm, ["sleep_hours", "total_sleep_hours", "hours_slept"]);
        return hrs !== null ? Math.round(hrs * 60) : null;
      })();

    if (sleepMinutes !== null && sleepMinutes >= 30 && sleepMinutes <= 1440) {
      const qualityRaw = pickNumber(norm, ["sleep_quality", "sleep_score", "quality"]);
      const quality =
        qualityRaw !== null
          ? Math.max(1, Math.min(10, qualityRaw > 10 ? Math.round(qualityRaw / 10) : Math.round(qualityRaw)))
          : null;
      const latency = pickNumber(norm, ["sleep_latency_minutes", "latency_min", "latency"]);
      const bedtime = new Date(`${addDaysToDateKey(dateKey, -1)}T23:00:00.000Z`);
      const wakeTime = new Date(bedtime.getTime() + Math.round(sleepMinutes) * 60_000);
      await insertOne("sleep_records", userId, {
        record_date: dateKey,
        bedtime: bedtime.toISOString(),
        wake_time: wakeTime.toISOString(),
        duration_minutes: Math.round(sleepMinutes),
        sleep_latency_minutes: latency !== null ? Math.max(0, Math.round(latency)) : null,
        awakenings_count: Math.max(0, Math.round(pickNumber(norm, ["awakenings", "awakenings_count"]) ?? 0)),
        sleep_quality: quality,
        morning_freshness: quality,
        disturbances: [],
        notes: `Imported from ${params.source}`,
        source: "imported",
        is_demo: false,
      });
      sleepImported += 1;
      matchedAny = true;
    }

    const hrv = pickNumber(norm, ["hrv", "hrv_ms", "hrv_rmssd", "avg_hrv"]);
    if (hrv !== null && hrv > 0 && hrv < 300) {
      await insertOne("body_metrics", userId, {
        metric_date: dateKey,
        recorded_at: new Date(`${dateKey}T07:00:00.000Z`).toISOString(),
        metric_type: "hrv",
        value: hrv,
        unit: "ms",
        source: "imported",
        notes: `Imported from ${params.source}`,
        is_demo: false,
      });
      bodyMetricsImported += 1;
      matchedAny = true;
    }

    const rhr = pickNumber(norm, ["rhr", "resting_heart_rate", "resting_hr"]);
    if (rhr !== null && rhr > 25 && rhr < 220) {
      await insertOne("body_metrics", userId, {
        metric_date: dateKey,
        recorded_at: new Date(`${dateKey}T07:00:00.000Z`).toISOString(),
        metric_type: "resting_heart_rate",
        value: rhr,
        unit: "bpm",
        source: "imported",
        notes: `Imported from ${params.source}`,
        is_demo: false,
      });
      bodyMetricsImported += 1;
      matchedAny = true;
    }

    const weightKg = pickNumber(norm, ["weight_kg", "weight"]);
    if (weightKg !== null && weightKg > 20 && weightKg < 400) {
      await insertOne("body_metrics", userId, {
        metric_date: dateKey,
        recorded_at: new Date(`${dateKey}T07:00:00.000Z`).toISOString(),
        metric_type: "weight",
        value: weightKg,
        unit: "kg",
        source: "imported",
        notes: `Imported from ${params.source}`,
        is_demo: false,
      });
      bodyMetricsImported += 1;
      matchedAny = true;
    }

    const steps = pickNumber(norm, ["steps", "total_steps", "step_count"]);
    const durationMin = pickNumber(norm, ["workout_minutes", "exercise_minutes", "active_minutes"]);
    if ((steps !== null && steps > 0) || (durationMin !== null && durationMin > 0)) {
      await insertOne("activity_records", userId, {
        activity_date: dateKey,
        start_time: new Date(`${dateKey}T08:00:00.000Z`).toISOString(),
        activity_type: "walking",
        title: `Imported daily movement (${params.source.replace(/_/g, " ")})`,
        duration_minutes: durationMin !== null ? Math.max(0, Math.round(durationMin)) : 0,
        steps: steps !== null ? Math.max(0, Math.round(steps)) : null,
        intensity: "moderate",
        source:
          params.source === "apple_health" || params.source === "health_connect"
            ? params.source
            : "manual",
        notes: `Imported from ${params.source}`,
        is_demo: false,
      });
      activitiesImported += 1;
      matchedAny = true;
    }

    if (!matchedAny) skipped += 1;
  }

  return {
    source: params.source,
    sleepImported,
    activitiesImported,
    bodyMetricsImported,
    biomarkersImported,
    skipped,
    warnings,
  };
}
