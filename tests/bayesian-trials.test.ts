import { describe, expect, it } from "vitest";
import {
  computeBayesianTrialResult,
  computeBetaPosterior,
  normalCdf,
} from "../src/lib/analytics/bayesian-trials";
import type { TrialCheckinRecord } from "../src/types/grit";

function mkCheckin(date: string, adhered: boolean, confounders: string[] = []): TrialCheckinRecord {
  return {
    id: `c-${date}`,
    user_id: "u1",
    trial_id: "t1",
    checkin_date: date,
    adhered,
    confounders,
    notes: null,
    source: "manual",
    is_demo: false,
    created_at: "",
    updated_at: "",
  };
}

describe("Bayesian N-of-1 trial engine", () => {
  it("computes accurate standard normal CDF quantiles", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 4);
    expect(normalCdf(1.64485)).toBeCloseTo(0.95, 3);
    expect(normalCdf(-1.64485)).toBeCloseTo(0.05, 3);
  });

  it("stays in collecting mode when insufficient paired samples exist", () => {
    const outcomes = new Map<string, number>([
      ["2026-12-01", 8],
      ["2026-12-02", 6],
    ]);
    const res = computeBayesianTrialResult({
      trial: {
        outcome_metric: "sleep_quality",
        higher_is_better: true,
        lag_days: 0,
        start_date: "2026-12-01",
        prior_mean: 0.4,
        prior_sd: 0.8,
        min_samples: 6,
      },
      checkins: [mkCheckin("2026-12-01", true), mkCheckin("2026-12-02", false)],
      outcomeByDate: outcomes,
    });
    expect(res.verdict).toBe("collecting");
    expect(res.comparisonMode).toBe("insufficient");
  });

  it("verifies a strong positive intervention (higher is better)", () => {
    const outcomes = new Map<string, number>([
      ["2026-12-01", 8.5],
      ["2026-12-02", 8.0],
      ["2026-12-03", 8.8],
      ["2026-12-04", 8.2],
      ["2026-12-05", 5.8],
      ["2026-12-06", 6.0],
      ["2026-12-07", 5.5],
      ["2026-12-08", 6.1],
    ]);
    const checkins = [
      mkCheckin("2026-12-01", true),
      mkCheckin("2026-12-02", true),
      mkCheckin("2026-12-03", true, ["high_stress"]),
      mkCheckin("2026-12-04", true),
      mkCheckin("2026-12-05", false, ["late_dinner"]),
      mkCheckin("2026-12-06", false),
      mkCheckin("2026-12-07", false),
      mkCheckin("2026-12-08", false),
    ];

    const res = computeBayesianTrialResult({
      trial: {
        outcome_metric: "sleep_quality",
        higher_is_better: true,
        lag_days: 0,
        start_date: "2026-12-01",
        prior_mean: 0.4,
        prior_sd: 0.8,
        min_samples: 6,
      },
      checkins,
      outcomeByDate: outcomes,
    });

    expect(res.verdict).toBe("verified_helps");
    expect(res.comparisonMode).toBe("on_vs_off");
    expect(res.posteriorMean).toBeGreaterThan(1.5);
    expect(res.probabilityHelps).toBeGreaterThan(0.95);
    expect(res.credibleInterval90[0]).toBeGreaterThan(0);
    expect(res.confounderSummary).toHaveLength(2);
  });

  it("handles lower-is-better metrics (sleep latency) and lag offset", () => {
    const outcomes = new Map<string, number>([
      ["2026-12-02", 14],
      ["2026-12-03", 12],
      ["2026-12-04", 15],
      ["2026-12-05", 38],
      ["2026-12-06", 42],
      ["2026-12-07", 36],
    ]);
    const checkins = [
      mkCheckin("2026-12-01", true),
      mkCheckin("2026-12-02", true),
      mkCheckin("2026-12-03", true),
      mkCheckin("2026-12-04", false),
      mkCheckin("2026-12-05", false),
      mkCheckin("2026-12-06", false),
    ];

    const res = computeBayesianTrialResult({
      trial: {
        outcome_metric: "sleep_latency_minutes",
        higher_is_better: false,
        lag_days: 1,
        start_date: "2026-12-01",
        prior_mean: -10,
        prior_sd: 14,
        min_samples: 6,
      },
      checkins,
      outcomeByDate: outcomes,
    });

    expect(res.posteriorMean).toBeLessThan(-15);
    expect(res.probabilityHelps).toBeGreaterThan(0.95);
    expect(res.verdict).toBe("verified_helps");
  });

  it("falls back cleanly to pre-trial baseline when only ON days are logged", () => {
    const outcomes = new Map<string, number>([
      ["2026-11-25", 5.5],
      ["2026-11-26", 5.8],
      ["2026-11-27", 5.6],
      ["2026-12-01", 8.0],
      ["2026-12-02", 8.2],
      ["2026-12-03", 7.9],
    ]);
    const checkins = [
      mkCheckin("2026-12-01", true),
      mkCheckin("2026-12-02", true),
      mkCheckin("2026-12-03", true),
    ];

    const res = computeBayesianTrialResult({
      trial: {
        outcome_metric: "energy_level",
        higher_is_better: true,
        lag_days: 0,
        start_date: "2026-12-01",
        prior_mean: 0.35,
        prior_sd: 0.75,
        min_samples: 6,
      },
      checkins,
      outcomeByDate: outcomes,
    });

    expect(res.comparisonMode).toBe("on_vs_baseline");
    expect(res.onSamples).toBe(3);
    expect(res.offSamples).toBe(3);
    expect(res.verdict).toBe("verified_helps");
  });

  it("returns no_clear_effect when groups overlap tightly", () => {
    const outcomes = new Map<string, number>([
      ["2026-12-01", 7.0],
      ["2026-12-02", 6.5],
      ["2026-12-03", 7.2],
      ["2026-12-04", 6.8],
      ["2026-12-05", 6.9],
      ["2026-12-06", 7.1],
      ["2026-12-07", 6.6],
      ["2026-12-08", 7.0],
    ]);
    const checkins = [
      mkCheckin("2026-12-01", true),
      mkCheckin("2026-12-02", true),
      mkCheckin("2026-12-03", true),
      mkCheckin("2026-12-04", true),
      mkCheckin("2026-12-05", false),
      mkCheckin("2026-12-06", false),
      mkCheckin("2026-12-07", false),
      mkCheckin("2026-12-08", false),
    ];

    const res = computeBayesianTrialResult({
      trial: {
        outcome_metric: "sleep_quality",
        higher_is_better: true,
        lag_days: 0,
        start_date: "2026-12-01",
        prior_mean: 0,
        prior_sd: 0.8,
        min_samples: 6,
      },
      checkins,
      outcomeByDate: outcomes,
    });

    expect(res.verdict).toBe("no_clear_effect");
  });

  it("computes Beta-Binomial posterior accurately", () => {
    const b = computeBetaPosterior({ priorAlpha: 2, priorBeta: 2, successes: 8, trials: 10 });
    expect(b.alpha).toBe(10);
    expect(b.beta).toBe(4);
    expect(b.mean).toBeCloseTo(10 / 14, 3);
  });
});
