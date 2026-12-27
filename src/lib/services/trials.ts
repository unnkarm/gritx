import {
  deleteById,
  findById,
  findMany,
  insertOne,
  toNum,
  updateById,
  upsertOne,
} from "@/lib/db/repo";
import { addDaysToDateKey, getDateKeyInTimezone } from "@/lib/utils/dates";
import { loadAllTrackingData } from "./insights";
import { getUserSettings } from "./settings";
import {
  buildDailyOutcomeMap,
  buildDeterministicVerdictSummary,
  computeBayesianTrialResult,
} from "@/lib/analytics/bayesian-trials";
import type {
  BayesianPosteriorResult,
  NOf1TrialRecord,
  NOf1TrialWithStats,
  TrialCheckinRecord,
  TrialOutcomeMetric,
  TrialStatus,
  TrialVerdict,
} from "@/types/grit";

export function mapTrial(row: Record<string, unknown>): NOf1TrialRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    protocol_key: String(row.protocol_key),
    title: String(row.title),
    hypothesis: String(row.hypothesis),
    intervention_label: String(row.intervention_label),
    outcome_metric: row.outcome_metric as TrialOutcomeMetric,
    outcome_unit: String(row.outcome_unit ?? "pts"),
    higher_is_better: Boolean(row.higher_is_better ?? true),
    lag_days: toNum(row.lag_days, 0),
    status: (row.status as TrialStatus) ?? "active",
    start_date: String(row.start_date),
    end_date: row.end_date ? String(row.end_date) : null,
    target_days: toNum(row.target_days, 14),
    prior_mean: toNum(row.prior_mean, 0),
    prior_sd: Math.max(0.05, toNum(row.prior_sd, 1)),
    min_samples: toNum(row.min_samples, 6),
    confounder_tags: Array.isArray(row.confounder_tags)
      ? row.confounder_tags.map(String)
      : [],
    native_language_code: String(row.native_language_code ?? "en-IN"),
    verdict: (row.verdict as TrialVerdict) ?? "collecting",
    verdict_summary_en: row.verdict_summary_en ? String(row.verdict_summary_en) : null,
    verdict_summary_native: row.verdict_summary_native
      ? String(row.verdict_summary_native)
      : null,
    posterior_json:
      row.posterior_json && typeof row.posterior_json === "object"
        ? (row.posterior_json as BayesianPosteriorResult)
        : ({} as Record<string, never>),
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function mapCheckin(row: Record<string, unknown>): TrialCheckinRecord {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    trial_id: String(row.trial_id),
    checkin_date: String(row.checkin_date),
    adhered: Boolean(row.adhered),
    confounders: Array.isArray(row.confounders) ? row.confounders.map(String) : [],
    notes: row.notes ? String(row.notes) : null,
    source: (row.source as TrialCheckinRecord["source"]) ?? "manual",
    is_demo: Boolean(row.is_demo ?? false),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listTrialsWithStats(userId: string): Promise<NOf1TrialWithStats[]> {
  const settings = await getUserSettings(userId);
  const tz = settings.preferences.timezone || "UTC";
  const todayKey = getDateKeyInTimezone(new Date(), tz);

  const [trialRows, checkinRows] = await Promise.all([
    findMany<Record<string, unknown>>("n_of_1_trials", userId, {
      orderBy: [{ column: "updated_at", ascending: false }],
    }),
    findMany<Record<string, unknown>>("trial_checkins", userId, {
      orderBy: [{ column: "checkin_date", ascending: false }],
    }),
  ]);

  if (trialRows.length === 0) return [];

  const trials = trialRows.map(mapTrial);
  const checkinsByTrial = new Map<string, TrialCheckinRecord[]>();
  for (const r of checkinRows) {
    const c = mapCheckin(r);
    const list = checkinsByTrial.get(c.trial_id) ?? [];
    list.push(c);
    checkinsByTrial.set(c.trial_id, list);
  }

  // Load tracking data wide enough for baseline windows of every trial
  const earliestStart = trials.reduce(
    (min, t) => (t.start_date < min ? t.start_date : min),
    todayKey
  );
  const loadStart = addDaysToDateKey(earliestStart, -30);
  const loadEnd = addDaysToDateKey(todayKey, 3);
  const allData = await loadAllTrackingData(userId, loadStart, loadEnd);

  const outcomeCache = new Map<TrialOutcomeMetric, Map<string, number>>();
  const getOutcomeMap = (metric: TrialOutcomeMetric) => {
    let m = outcomeCache.get(metric);
    if (!m) {
      m = buildDailyOutcomeMap(allData, metric);
      outcomeCache.set(metric, m);
    }
    return m;
  };

  return trials.map((trial) => {
    const checkins = checkinsByTrial.get(trial.id) ?? [];
    const posterior = computeBayesianTrialResult({
      trial,
      checkins,
      outcomeByDate: getOutcomeMap(trial.outcome_metric),
    });
    return {
      ...trial,
      verdict: posterior.verdict,
      checkins,
      posterior,
    };
  });
}

export async function createTrial(
  userId: string,
  input: {
    protocol_key: string;
    title: string;
    hypothesis: string;
    intervention_label: string;
    outcome_metric: TrialOutcomeMetric;
    outcome_unit: string;
    higher_is_better: boolean;
    lag_days: number;
    start_date: string;
    target_days: number;
    prior_mean: number;
    prior_sd: number;
    min_samples: number;
    confounder_tags: string[];
    native_language_code: string;
  }
): Promise<NOf1TrialRecord> {
  const row = await insertOne<Record<string, unknown>>("n_of_1_trials", userId, {
    ...input,
    status: "active",
    verdict: "collecting",
    posterior_json: {},
    is_demo: false,
  });
  return mapTrial(row);
}

export async function upsertTrialCheckin(
  userId: string,
  trialId: string,
  input: {
    checkin_date: string;
    adhered: boolean;
    confounders: string[];
    notes?: string | null;
    source?: "manual" | "voice" | "imported";
  }
): Promise<TrialCheckinRecord | null> {
  const trial = await findById<Record<string, unknown>>("n_of_1_trials", userId, trialId);
  if (!trial) return null;

  const row = await upsertOne<Record<string, unknown>>(
    "trial_checkins",
    userId,
    {
      trial_id: trialId,
      checkin_date: input.checkin_date,
      adhered: input.adhered,
      confounders: input.confounders,
      notes: input.notes ?? null,
      source: input.source ?? "manual",
      is_demo: false,
    },
    ["trial_id", "checkin_date"]
  );
  return mapCheckin(row);
}

export async function completeTrialAndPersistVerdict(
  userId: string,
  trialId: string,
  options: {
    summaryEn?: string | null;
    summaryNative?: string | null;
    languageCode?: string | null;
    endDate?: string | null;
  } = {}
): Promise<NOf1TrialWithStats | null> {
  const all = await listTrialsWithStats(userId);
  const found = all.find((t) => t.id === trialId);
  if (!found) return null;

  const settings = await getUserSettings(userId);
  const tz = settings.preferences.timezone || "UTC";
  const endDate = options.endDate || getDateKeyInTimezone(new Date(), tz);
  const summaryEn =
    options.summaryEn?.trim() || buildDeterministicVerdictSummary(found, found.posterior);

  const updated = await updateById<Record<string, unknown>>("n_of_1_trials", userId, trialId, {
    status: "completed",
    end_date: endDate,
    verdict: found.posterior.verdict,
    posterior_json: found.posterior,
    verdict_summary_en: summaryEn,
    verdict_summary_native: options.summaryNative ?? found.verdict_summary_native,
    native_language_code: options.languageCode ?? found.native_language_code,
  });

  if (!updated) return null;
  return {
    ...mapTrial(updated),
    checkins: found.checkins,
    posterior: found.posterior,
  };
}

export async function updateTrialVerdictTranslation(
  userId: string,
  trialId: string,
  params: { languageCode: string; summaryNative: string; summaryEn?: string }
): Promise<NOf1TrialRecord | null> {
  const patch: Record<string, unknown> = {
    native_language_code: params.languageCode,
    verdict_summary_native: params.summaryNative,
  };
  if (params.summaryEn) patch.verdict_summary_en = params.summaryEn;
  const updated = await updateById<Record<string, unknown>>("n_of_1_trials", userId, trialId, patch);
  return updated ? mapTrial(updated) : null;
}

export async function deleteTrial(userId: string, trialId: string): Promise<boolean> {
  return deleteById("n_of_1_trials", userId, trialId);
}
