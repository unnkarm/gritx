import { addDaysToDateKey } from "@/lib/utils/dates";
import type { AllTrackingData } from "@/lib/analytics/engine";
import type {
  BayesianPosteriorResult,
  NOf1TrialRecord,
  TrialCheckinRecord,
  TrialOutcomeMetric,
  TrialVerdict,
} from "@/types/grit";

export interface TrialProtocolTemplate {
  key: string;
  title: string;
  hypothesis: string;
  interventionLabel: string;
  outcomeMetric: TrialOutcomeMetric;
  outcomeUnit: string;
  higherIsBetter: boolean;
  lagDays: number;
  targetDays: number;
  priorMean: number;
  priorSd: number;
  minSamples: number;
  confounderTags: string[];
  evidenceNote: string;
}

export const TRIAL_PROTOCOL_LIBRARY: readonly TrialProtocolTemplate[] = [
  {
    key: "caffeine_cutoff_2pm",
    title: "No Caffeine After 2 PM",
    hypothesis:
      "Cutting tea/coffee after 2 PM improves perceived sleep quality by reducing evening adenosine blockade.",
    interventionLabel: "Zero caffeine after 14:00",
    outcomeMetric: "sleep_quality",
    outcomeUnit: "pts",
    higherIsBetter: true,
    lagDays: 0,
    targetDays: 14,
    priorMean: 0.4,
    priorSd: 0.8,
    minSamples: 6,
    confounderTags: ["late_dinner", "high_stress", "travel", "screen_late"],
    evidenceNote: "Conservative prior (+0.4 ± 0.8 pts on 1–10 sleep quality scale).",
  },
  {
    key: "caffeine_cutoff_latency",
    title: "Afternoon Caffeine Cutoff (Sleep Latency)",
    hypothesis: "Avoiding caffeine in the late afternoon shortens time taken to fall asleep.",
    interventionLabel: "Zero caffeine after 14:00",
    outcomeMetric: "sleep_latency_minutes",
    outcomeUnit: "min",
    higherIsBetter: false,
    lagDays: 0,
    targetDays: 14,
    priorMean: -10,
    priorSd: 14,
    minSamples: 6,
    confounderTags: ["late_dinner", "high_stress", "nap", "screen_late"],
    evidenceNote: "Conservative prior (−10 ± 14 min to fall asleep; lower is better).",
  },
  {
    key: "late_meal_cutoff_3h",
    title: "3-Hour Pre-Sleep Meal Cutoff",
    hypothesis:
      "Finishing dinner at least 3 hours before bed improves overnight HRV and next-day freshness.",
    interventionLabel: "Finished dinner 3h+ before bed",
    outcomeMetric: "morning_freshness",
    outcomeUnit: "pts",
    higherIsBetter: true,
    lagDays: 0,
    targetDays: 14,
    priorMean: 0.35,
    priorSd: 0.8,
    minSamples: 6,
    confounderTags: ["alcohol", "heavy_meal", "high_stress", "travel"],
    evidenceNote: "Conservative prior (+0.35 ± 0.8 pts on morning freshness).",
  },
  {
    key: "morning_sunlight_15m",
    title: "15-Min Morning Sunlight",
    hypothesis:
      "Getting outdoor daylight within 45 minutes of waking lifts daytime energy and circadian alignment.",
    interventionLabel: "15+ min daylight before 9 AM",
    outcomeMetric: "energy_level",
    outcomeUnit: "pts",
    higherIsBetter: true,
    lagDays: 0,
    targetDays: 14,
    priorMean: 0.35,
    priorSd: 0.75,
    minSamples: 6,
    confounderTags: ["poor_sleep", "high_stress", "illness", "skipped_workout"],
    evidenceNote: "Conservative prior (+0.35 ± 0.75 pts on daytime energy).",
  },
  {
    key: "zone2_cardio_30m",
    title: "30-Min Zone 2 Walk / Cardio",
    hypothesis:
      "30 minutes of easy aerobic movement lowers perceived stress and improves recovery metrics.",
    interventionLabel: "30+ min easy cardio / brisk walk",
    outcomeMetric: "stress_level",
    outcomeUnit: "pts",
    higherIsBetter: false,
    lagDays: 0,
    targetDays: 14,
    priorMean: -0.45,
    priorSd: 0.85,
    minSamples: 6,
    confounderTags: ["deadline", "travel", "poor_sleep", "family_event"],
    evidenceNote: "Conservative prior (−0.45 ± 0.85 pts on stress; lower is better).",
  },
  {
    key: "consistent_sleep_window",
    title: "Consistent Bedtime Window (±30 min)",
    hypothesis:
      "Holding bedtime within ±30 minutes increases total sleep duration and overnight HRV.",
    interventionLabel: "In bed within ±30 min target",
    outcomeMetric: "sleep_duration_minutes",
    outcomeUnit: "min",
    higherIsBetter: true,
    lagDays: 0,
    targetDays: 14,
    priorMean: 18,
    priorSd: 28,
    minSamples: 6,
    confounderTags: ["late_dinner", "screen_late", "caffeine_late", "travel"],
    evidenceNote: "Conservative prior (+18 ± 28 min total sleep duration).",
  },
];

export const COMMON_CONFOUNDER_TAGS = [
  "high_stress",
  "late_dinner",
  "caffeine_late",
  "travel",
  "screen_late",
  "alcohol",
  "poor_sleep",
  "illness",
] as const;

export function getProtocolTemplate(key: string): TrialProtocolTemplate | undefined {
  return TRIAL_PROTOCOL_LIBRARY.find((p) => p.key === key);
}

/**
 * Error function approximation (Abramowitz & Stegun 7.1.26, max error < 1.5e-7).
 */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-absX * absX);
  return sign * y;
}

/** Standard normal CDF Phi(z). */
export function normalCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function sampleMean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function sampleVariance(values: number[]): number {
  if (values.length < 2) return 0;
  const m = sampleMean(values);
  return values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1);
}

function round(val: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

/**
 * Conjugate Beta-Binomial update helper for binary outcome trials
 * (e.g., whether a night had zero awakenings).
 */
export function computeBetaPosterior(params: {
  priorAlpha: number;
  priorBeta: number;
  successes: number;
  trials: number;
}) {
  const alpha = params.priorAlpha + Math.max(0, params.successes);
  const beta = params.priorBeta + Math.max(0, params.trials - params.successes);
  const mean = alpha / (alpha + beta);
  const variance = (alpha * beta) / ((alpha + beta) ** 2 * (alpha + beta + 1));
  return {
    alpha: round(alpha, 2),
    beta: round(beta, 2),
    mean: round(mean, 4),
    sd: round(Math.sqrt(variance), 4),
  };
}

/**
 * Build daily scalar map for a given TrialOutcomeMetric from normalized Vault tracking data.
 */
export function buildDailyOutcomeMap(
  data: AllTrackingData,
  metric: TrialOutcomeMetric
): Map<string, number> {
  const buckets = new Map<string, number[]>();
  const push = (date: string, val: number | null | undefined) => {
    if (val === null || val === undefined || !Number.isFinite(val)) return;
    const arr = buckets.get(date) ?? [];
    arr.push(val);
    buckets.set(date, arr);
  };

  switch (metric) {
    case "sleep_quality":
      for (const s of data.sleep) push(s.record_date, s.sleep_quality);
      break;
    case "sleep_latency_minutes":
      for (const s of data.sleep) push(s.record_date, s.sleep_latency_minutes);
      break;
    case "sleep_duration_minutes":
      for (const s of data.sleep) push(s.record_date, s.duration_minutes);
      break;
    case "morning_freshness":
      for (const s of data.sleep) push(s.record_date, s.morning_freshness);
      break;
    case "energy_level":
      for (const e of data.energy) push(e.log_date, e.level);
      break;
    case "stress_level":
      for (const s of data.stress) push(s.log_date, s.level);
      break;
    case "mood_intensity":
      for (const m of data.moods) push(m.log_date, m.intensity);
      break;
    case "readiness":
      for (const r of data.recovery) push(r.log_date, r.readiness);
      break;
    case "hrv":
      for (const b of data.bodyMetrics) {
        if (b.metric_type === "hrv") push(b.metric_date, b.value);
      }
      break;
    case "resting_heart_rate":
      for (const b of data.bodyMetrics) {
        if (b.metric_type === "resting_heart_rate") push(b.metric_date, b.value);
      }
      break;
  }

  const out = new Map<string, number>();
  for (const [date, values] of buckets.entries()) {
    out.set(date, sampleMean(values));
  }
  return out;
}

/**
 * Deterministic conjugate Normal-Normal Bayesian update for an N-of-1 trial.
 * NEVER relies on an LLM to calculate statistics.
 */
export function computeBayesianTrialResult(params: {
  trial: Pick<
    NOf1TrialRecord,
    | "outcome_metric"
    | "higher_is_better"
    | "lag_days"
    | "start_date"
    | "prior_mean"
    | "prior_sd"
    | "min_samples"
  >;
  checkins: TrialCheckinRecord[];
  outcomeByDate: Map<string, number>;
}): BayesianPosteriorResult {
  const { trial, checkins, outcomeByDate } = params;
  const priorMean = Number(trial.prior_mean) || 0;
  const priorSd = Math.max(0.05, Number(trial.prior_sd) || 1);
  const lagDays = Math.max(0, Math.min(3, Number(trial.lag_days) || 0));
  const minSamples = Math.max(4, Number(trial.min_samples) || 6);

  const onValues: number[] = [];
  const offValues: number[] = [];
  const dailyPoints: BayesianPosteriorResult["dailyPoints"] = [];
  const confounderCounts = new Map<string, { onCount: number; offCount: number }>();

  const sortedCheckins = [...checkins].sort((a, b) =>
    a.checkin_date.localeCompare(b.checkin_date)
  );

  for (const c of sortedCheckins) {
    const outcomeDate = addDaysToDateKey(c.checkin_date, lagDays);
    const val = outcomeByDate.get(outcomeDate);
    if (val === undefined || !Number.isFinite(val)) continue;

    dailyPoints.push({
      date: c.checkin_date,
      outcomeDate,
      adhered: c.adhered,
      value: round(val, 2),
      confounders: c.confounders ?? [],
    });

    if (c.adhered) onValues.push(val);
    else offValues.push(val);

    for (const tag of c.confounders ?? []) {
      const entry = confounderCounts.get(tag) ?? { onCount: 0, offCount: 0 };
      if (c.adhered) entry.onCount += 1;
      else entry.offCount += 1;
      confounderCounts.set(tag, entry);
    }
  }

  let comparisonMode: BayesianPosteriorResult["comparisonMode"] = "on_vs_off";
  let effectiveOffValues = offValues;

  // Fallback to pre-trial baseline observations when user has only logged ON days
  if (offValues.length < 2 && onValues.length >= 2) {
    const baselineStart = addDaysToDateKey(trial.start_date, -30);
    const baselineVals: number[] = [];
    for (const [date, val] of outcomeByDate.entries()) {
      if (date >= baselineStart && date < trial.start_date && Number.isFinite(val)) {
        baselineVals.push(val);
      }
    }
    if (baselineVals.length >= 2) {
      effectiveOffValues = baselineVals;
      comparisonMode = "on_vs_baseline";
    }
  }

  const confounderSummary = Array.from(confounderCounts.entries())
    .map(([tag, counts]) => ({ tag, onCount: counts.onCount, offCount: counts.offCount }))
    .sort((a, b) => b.onCount + b.offCount - (a.onCount + a.offCount));

  const onN = onValues.length;
  const offN = effectiveOffValues.length;
  const totalPairedSamples = onN + offN;

  // Insufficient evidence: return prior directly with collecting verdict
  if (onN < 2 || offN < 2) {
    const ciLow = round(priorMean - 1.64485 * priorSd, 2);
    const ciHigh = round(priorMean + 1.64485 * priorSd, 2);
    const pPositive = 1 - normalCdf((0 - priorMean) / priorSd);
    const probabilityHelps = trial.higher_is_better ? pPositive : 1 - pPositive;
    return {
      comparisonMode: "insufficient",
      priorMean: round(priorMean, 3),
      priorSd: round(priorSd, 3),
      observedMeanOn: onN > 0 ? round(sampleMean(onValues), 2) : null,
      observedMeanOff: offN > 0 ? round(sampleMean(effectiveOffValues), 2) : null,
      observedDelta: null,
      observedSe: null,
      onSamples: onN,
      offSamples: offN,
      totalPairedSamples,
      posteriorMean: round(priorMean, 2),
      posteriorSd: round(priorSd, 2),
      credibleInterval90: [ciLow, ciHigh],
      probabilityHelps: round(probabilityHelps, 3),
      probabilityHurts: round(1 - probabilityHelps, 3),
      verdict: "collecting",
      confounderSummary,
      dailyPoints,
    };
  }

  const meanOn = sampleMean(onValues);
  const meanOff = sampleMean(effectiveOffValues);
  const delta = meanOn - meanOff;

  // Welch-style sampling variance with a small non-zero floor tied to prior scale
  const varOn = sampleVariance(onValues);
  const varOff = sampleVariance(effectiveOffValues);
  const varianceFloor = Math.max(0.04, (priorSd * 0.25) ** 2);
  const seSquared = Math.max(varianceFloor, varOn / onN + varOff / offN);
  const se = Math.sqrt(seSquared);

  // Exact Normal-Normal conjugate update
  const priorPrec = 1 / (priorSd * priorSd);
  const likePrec = 1 / seSquared;
  const postPrec = priorPrec + likePrec;
  const postMean = (priorPrec * priorMean + likePrec * delta) / postPrec;
  const postSd = Math.sqrt(1 / postPrec);

  const z90 = 1.6448536;
  const ciLow = postMean - z90 * postSd;
  const ciHigh = postMean + z90 * postSd;

  const probAboveZero = 1 - normalCdf((0 - postMean) / postSd);
  const probabilityHelps = trial.higher_is_better ? probAboveZero : 1 - probAboveZero;
  const probabilityHurts = 1 - probabilityHelps;

  let verdict: TrialVerdict;
  if (totalPairedSamples < minSamples) {
    verdict = "collecting";
  } else if (probabilityHelps >= 0.85) {
    verdict = "verified_helps";
  } else if (probabilityHurts >= 0.85) {
    verdict = "hurts";
  } else {
    verdict = "no_clear_effect";
  }

  return {
    comparisonMode,
    priorMean: round(priorMean, 3),
    priorSd: round(priorSd, 3),
    observedMeanOn: round(meanOn, 2),
    observedMeanOff: round(meanOff, 2),
    observedDelta: round(delta, 2),
    observedSe: round(se, 2),
    onSamples: onN,
    offSamples: offN,
    totalPairedSamples,
    posteriorMean: round(postMean, 2),
    posteriorSd: round(postSd, 2),
    credibleInterval90: [round(ciLow, 2), round(ciHigh, 2)],
    probabilityHelps: round(probabilityHelps, 3),
    probabilityHurts: round(probabilityHurts, 3),
    verdict,
    confounderSummary,
    dailyPoints,
  };
}

export function formatVerdictLabel(verdict: TrialVerdict): string {
  switch (verdict) {
    case "verified_helps":
      return "Verified Helps";
    case "hurts":
      return "Hurts";
    case "no_clear_effect":
      return "No Clear Effect";
    default:
      return "Collecting Data";
  }
}

export function buildDeterministicVerdictSummary(
  trial: Pick<
    NOf1TrialRecord,
    "title" | "outcome_metric" | "outcome_unit" | "higher_is_better"
  >,
  posterior: BayesianPosteriorResult
): string {
  if (posterior.verdict === "collecting") {
    return `${trial.title}: collecting paired observations (${posterior.onSamples} ON, ${posterior.offSamples} ${posterior.comparisonMode === "on_vs_baseline" ? "baseline" : "OFF"}). Keep logging to reach a statistical verdict.`;
  }

  const metricLabel = trial.outcome_metric.replace(/_/g, " ");
  const sign = posterior.posteriorMean >= 0 ? "+" : "";
  const pct = Math.round(posterior.probabilityHelps * 100);
  const verdictText =
    posterior.verdict === "verified_helps"
      ? "verified positive impact"
      : posterior.verdict === "hurts"
      ? "likely negative impact"
      : "no clear effect yet (within daily noise)";
  const modeLabel =
    posterior.comparisonMode === "on_vs_baseline" ? "ON vs pre-trial baseline" : "ON vs OFF days";

  return `${trial.title} shows ${verdictText} on ${metricLabel}: posterior ${sign}${posterior.posteriorMean} ${trial.outcome_unit} (90% CI [${posterior.credibleInterval90[0]}, ${posterior.credibleInterval90[1]}]), P(helps) = ${pct}% across n=${posterior.totalPairedSamples} (${modeLabel}). Observational N-of-1 evidence, not medical advice.`;
}
