import { withAuth, jsonOk } from "@/lib/utils/api";
import { getInsightsOverview } from "@/lib/services/insights";
import { listTrialsWithStats } from "@/lib/services/trials";
import { TRIAL_PROTOCOL_LIBRARY } from "@/lib/analytics/bayesian-trials";
import { isSarvamConfigured, proposeTrialWithSarvam } from "@/lib/ai/sarvam";

export async function POST() {
  return withAuth(async (user) => {
    const [insights, existingTrials] = await Promise.all([
      getInsightsOverview(user.id, 30),
      listTrialsWithStats(user.id),
    ]);
    const existingKeys = existingTrials.map((t) => t.protocol_key);

    if (isSarvamConfigured()) {
      try {
        const snapshotSummary = {
          sleep: insights.currentWeekSnapshot.sleep,
          nutrition: insights.currentWeekSnapshot.nutrition,
          activity: insights.currentWeekSnapshot.activity,
          mind: {
            avgMoodIntensity: insights.currentWeekSnapshot.mind.avgMoodIntensity,
            avgEnergy: insights.currentWeekSnapshot.mind.avgEnergy,
            avgStress: insights.currentWeekSnapshot.mind.avgStress,
          },
          correlations: insights.insights.slice(0, 5).map((c) => ({
            title: c.title,
            r: c.r,
            n: c.sampleSize,
          })),
        };
        const { proposal, modelUsed } = await proposeTrialWithSarvam({
          snapshotSummary,
          availableProtocols: TRIAL_PROTOCOL_LIBRARY.map((p) => ({ ...p })),
          existingProtocolKeys: existingKeys,
        });
        return jsonOk({ proposal, modelUsed, aiGenerated: true });
      } catch {
        // Fall through to deterministic recommendation
      }
    }

    const next =
      TRIAL_PROTOCOL_LIBRARY.find((p) => !existingKeys.includes(p.key)) ??
      TRIAL_PROTOCOL_LIBRARY[0];

    return jsonOk({
      proposal: {
        protocol_key: next.key,
        title: next.title,
        hypothesis: next.hypothesis,
        intervention_label: next.interventionLabel,
        outcome_metric: next.outcomeMetric,
        outcome_unit: next.outcomeUnit,
        higher_is_better: next.higherIsBetter,
        lag_days: next.lagDays,
        target_days: next.targetDays,
        prior_mean: next.priorMean,
        prior_sd: next.priorSd,
        min_samples: next.minSamples,
        confounder_tags: next.confounderTags,
        rationale: next.evidenceNote,
      },
      modelUsed: "deterministic-library",
      aiGenerated: false,
    });
  });
}
